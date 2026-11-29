import { editionOneDraft, editionOneVariants, isEditionOneDraftAligned, isEditionOneStructure } from "./edition-one";
import { isDemo, localDemo, onlinePreview } from "./environment";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { database, flag, isLive, transaction } from "./db";
import { digest, lookupKey, normalizeEmail } from "./crypto";
import { audit } from "./ledger";
import { campaignConfig, type Campaign } from "./rules";
import { orderIdPattern } from "./shopify";
import { aggregateTicketMode } from "./aggregate-tickets";
import { participantIds, registryIntegrity } from "./registry";
import { closeInRome, fromRomeInput } from "./timing";
import { megaDuration, prizeProgress, publicPrizeLevel } from "./mega";

async function alignEditionOnePreview() {
  const dedicatedPreview = onlinePreview() &&
    process.env.VERCEL_GIT_COMMIT_REF === "feature/kilomystery-rewards" &&
    new URL(process.env.REWARDS_PREVIEW_DATABASE_URL || "about:blank").pathname === "/rewards_preview";
  if (!isDemo() || process.env.REWARDS_ENABLED !== "false" || (!dedicatedPreview && !localDemo())) return;

  await transaction(async db => {
    const { rows: [campaign] } = await db.query<Campaign>(`SELECT * FROM rewards_campaigns c
      WHERE edition=1 AND state='draft' AND authorized_at IS NULL AND grams=0 AND frozen_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM rewards_orders WHERE campaign_id=c.id)
        AND NOT EXISTS (SELECT 1 FROM rewards_tickets WHERE campaign_id=c.id)
      FOR UPDATE`);
    if (!campaign || isEditionOneDraftAligned(campaign.config)) return;
    const config = editionOneDraft(campaign.config);
    const endsAt = campaign.opens_at ? closeInRome(campaign.opens_at, megaDuration) : null;
    await db.query("UPDATE rewards_campaigns SET config=$2,ends_at=$3,updated_at=now() WHERE id=$1", [campaign.id, config, endsAt]);
    await audit(db, campaign.id, "save", "rewards-admin", {
      edition: 1, ruleVersion: config.rules.version, reason: "phase-12-draft-configuration",
    });
  });
}

export class AdminError extends Error {}

const uuid = z.string().uuid();
const date = z.string().datetime({ offset: true }).transform(value => new Date(value));
const code = z.string().regex(/^KM-[0-9A-F]{32}$/);
export const adminCommand = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save"), id: uuid.optional(), edition: z.number().int().min(1).max(999999),
    config: campaignConfig, opensAt: date.nullable(), endsAt: date.nullable() }),
  z.object({ action: z.literal("duplicate"), id: uuid, edition: z.number().int().min(1).max(999999) }),
  z.object({ action: z.literal("authorize"), id: uuid, reference: z.string().trim().min(10).max(300), confirmed: z.literal(true) }),
  z.object({ action: z.literal("archive"), id: uuid }),
  z.object({ action: z.literal("freeze"), id: uuid, reference: z.string().trim().min(10).max(300) }),
  z.object({ action: z.literal("reconcile"), id: uuid, orderId: z.string().regex(orderIdPattern), reason: z.string().trim().min(10).max(500) }),
  z.object({ action: z.literal("result"), id: uuid, code, role: z.enum(["winner", "reserve", "withdrawn"]),
    reference: z.string().trim().min(10).max(300), acceptedAt: date.nullable(), deliveredAt: date.nullable(),
    publicName: z.string().trim().max(120).nullable() }),
]);

const deny = (message: string): never => { throw new AdminError(message); };

export async function runCommand(command: z.infer<typeof adminCommand>) {
  return transaction(async db => {
    const id = command.id ?? randomUUID();
    const { rows: [campaign] } = await db.query<Campaign>("SELECT * FROM rewards_campaigns WHERE id=$1 FOR UPDATE", [id]);
    if (command.action !== "save" && !campaign) deny("Campagna non trovata.");
    switch (command.action) {
      case "save": {
        if (campaign && campaign.state !== "draft") deny("La configurazione è bloccata dopo l’autorizzazione.");
        const levels = command.config.prizeLevels;
        if (levels && !isEditionOneStructure(command.config)) deny("La configurazione richiede tre livelli e un vincitore.");
        const applyEditionOne = command.edition === 1 && Boolean(campaign?.config.prizeLevels || levels);
        if (applyEditionOne && (command.config.ticketMode !== aggregateTicketMode ||
            command.config.refundMode !== "refunded_quantity")) deny("La formula ticket dell’edizione #001 è fissa.");
        if (campaign?.config.prizeLevels && !levels) deny("Mantieni i tre livelli per questa edizione Mega Rewards.");
        const configured = levels ? { ...command.config, durationDays: megaDuration, overflow: "include" as const,
          prizeGuarantee: "guaranteed" as const, goalGrams: levels.at(-1)!.grams, prize: levels[0].prize,
          winners: levels[0].winners, images: levels[0].image ? [levels[0].image] : [],
          thresholds: levels.slice(1).map(level => level.grams) } : command.config;
        const config = applyEditionOne ? { ...configured, variants: editionOneVariants(configured.variants) } : configured;
        const before = campaign?.config;
        if (before?.rules.sha256 && before.ticketMode !== config.ticketMode &&
            (before.ticketMode === aggregateTicketMode || config.ticketMode === aggregateTicketMode) &&
            (before.rules.sha256 === config.rules.sha256 || before.rules.version === config.rules.version)) {
          deny("Per cambiare la formula sostituisci il PDF e assegna una nuova versione al regolamento.");
        }
        let endsAt = command.endsAt;
        if (config.durationDays) {
          try { endsAt = command.opensAt ? closeInRome(command.opensAt, config.durationDays) : null; }
          catch (error) { deny(error instanceof RangeError ? error.message : "Data di chiusura non valida."); }
        }
        if (command.opensAt && endsAt && command.opensAt >= endsAt) deny("La chiusura deve seguire l’apertura.");
        await db.query(`INSERT INTO rewards_campaigns (id,edition,config,opens_at,ends_at) VALUES ($1,$2,$3,$4,$5)
          ON CONFLICT (id) DO UPDATE SET edition=excluded.edition,config=excluded.config,opens_at=excluded.opens_at,
          ends_at=excluded.ends_at,updated_at=now()`, [id, command.edition, config, command.opensAt, endsAt]);
        await audit(db, id, "save", "rewards-admin", {
          edition: command.edition, opensAt: command.opensAt, endsAt, previousOpensAt: campaign?.opens_at, previousEndsAt: campaign?.ends_at,
          changedFields: Object.keys(config).filter(key => JSON.stringify(before?.[key as keyof typeof config]) !== JSON.stringify(config[key as keyof typeof config])),
          ticketMode: config.ticketMode, ruleVersion: config.rules.version, ruleDate: config.rules.date, ruleSha256: config.rules.sha256,
        });
        return id;
      }
      case "duplicate": {
        const newId = randomUUID();
        const config = { ...campaign.config, prizeGuarantee: undefined, compliance: undefined, rules: { version: "", url: "", sha256: "" } };
        await db.query("INSERT INTO rewards_campaigns (id,edition,config) VALUES ($1,$2,$3)", [newId, command.edition, config]);
        await audit(db, newId, "duplicate", "rewards-admin", { from: id });
        return newId;
      }
      case "authorize": {
        if (!isLive() || !flag("PUBLISH") || !flag("TICKETS") || !flag("SHOPIFY_READ_EMAIL")) deny("Abilita pubblicazione, ticket e lettura autorizzata dell’email Shopify nel deployment.");
        const c = campaign.config;
        const levels = c.prizeLevels;
        if (campaign.state !== "draft" || !campaign.opens_at || campaign.opens_at <= new Date() || !campaign.ends_at) deny("Imposta una data futura di apertura e una data massima di chiusura.");
        if (levels && !flag("MEGA_LEGAL_APPROVED")) deny("La validazione legale e gli adempimenti Mega Rewards devono essere confermati prima di autorizzare.");
        if (levels) {
          const terms = c.compliance;
          if (!c.rules.date || !terms?.filingReference || !terms.filingDate || !terms.guaranteeReference ||
              !terms.reviewReference || !terms.hostingReference || !terms.fiscalReference) deny("Servono la data del PDF e i riferimenti di protocollo, cauzione, verifica tecnica, localizzazione e flusso dei documenti fiscali.");
          const filing = fromRomeInput(`${terms!.filingDate}T00:00`);
          const rulesDate = fromRomeInput(`${c.rules.date}T00:00`);
          if (rulesDate > filing || filing > new Date() || closeInRome(filing, 15) > campaign.opens_at!)
            deny("Verifica l’ordine delle date. Devono trascorrere almeno 15 giorni di calendario tra la comunicazione e l’apertura.");
        }
        if (levels && (c.durationDays !== megaDuration || +closeInRome(campaign.opens_at!, megaDuration) !== +campaign.ends_at! ||
          levels.some(level => !level.image || !level.valueCents || level.costCents === null))) {
          deny("Completa dati, valori, costi e immagini per tutti i livelli e verifica la finestra esatta di 30 giorni.");
        }
        if (!c.ticketMode || !c.overflow || !c.reviewHours || !c.rules.url || !c.rules.version || !c.rules.sha256 ||
            !Object.keys(c.variants).length || !c.description || (!levels && (!c.images.length || !c.prizeValueCents))) {
          deny("Completa dati del premio, immagini, varianti, regolamento e condizioni prima di autorizzare.");
        }
        if (!flag("SHOPIFY_VARIANT_IDS") && Object.values(c.variants).some(variant => !variant.sku)) deny("Indica uno SKU Shopify verificato per ogni variante.");
        const match = /^\/api\/rewards\/assets\/([\w.-]+)$/.exec(c.rules.url);
        if (!match) deny("Carica il PDF approvato dalla dashboard.");
        const images = [...new Set((levels ? levels.map(level => level.image) : c.images)
          .map(image => /^\/api\/rewards\/assets\/([a-f0-9]{64}\.(?:jpg|png|webp))$/.exec(image)?.[1]))];
        if (images.some(image => !image)) deny("Carica immagini del premio dalla dashboard.");
        const imageRows = await db.query("SELECT name FROM rewards_assets WHERE name=ANY($1::text[]) AND type LIKE 'image/%'", [images]);
        if (imageRows.rowCount !== images.length) deny("Una o più immagini del premio sono mancanti.");
        const { rowCount } = await db.query("SELECT 1 FROM rewards_assets WHERE name=$1 AND type='application/pdf' AND sha256=$2", [match![1], c.rules.sha256]);
        if (!rowCount) deny("L’impronta del PDF approvato non corrisponde.");
        if (!c.prizeGuarantee) deny("Conferma nel regolamento la gestione del premio se l’obiettivo non viene raggiunto.");
        await db.query("UPDATE rewards_campaigns SET state='scheduled',authorized_at=now(),authorization_ref=$2,updated_at=now() WHERE id=$1", [id, command.reference]);
        break;
      }
      case "archive":
        if (campaign.state !== "awarded") deny("Archiviazione disponibile dopo l’assegnazione.");
        await db.query("UPDATE rewards_campaigns SET state='archived',updated_at=now() WHERE id=$1", [id]);
        break;
      case "reconcile":
        if (!isLive()) deny("Sincronizzazione Shopify disattivata in questo ambiente.");
        await db.query("INSERT INTO rewards_events (id,topic,shopify_id) VALUES ($1,'manual_reconciliation',$2)", [`manual:${randomUUID()}`, command.orderId]);
        await audit(db, id, "shopify_reconcile_requested", "rewards-admin", { orderId: command.orderId, reason: command.reason });
        break;
      case "freeze": {
        if (campaign.state !== "verification" || !campaign.admission_closed_at || !campaign.config.reviewHours) deny("La campagna deve essere in verifica.");
        const reviewEnd = new Date(campaign.admission_closed_at!.getTime() + campaign.config.reviewHours! * 3600000);
        if (reviewEnd > new Date()) deny("Il periodo di verifica non è terminato.");
        // Non aspettare un worker che possa essere già in attesa del lock campagna.
        const { rows: [sync] } = await db.query("SELECT watermark,last_error,window_end FROM rewards_sync FOR UPDATE NOWAIT");
        const { rows: [queue] } = await db.query("SELECT EXISTS(SELECT 1 FROM rewards_events WHERE processed_at IS NULL) AS pending");
        if (!sync.watermark || sync.watermark < reviewEnd || sync.last_error || sync.window_end || queue.pending) deny("Completa la riconciliazione e svuota la coda Shopify.");
        const { rowCount: openReturns } = await db.query("SELECT 1 FROM rewards_orders WHERE campaign_id=$1 AND grams>0 AND return_pending LIMIT 1", [id]);
        if (openReturns) deny("Risolvi gli ordini con resi in corso su Shopify e riconciliali prima di congelare.");
        let evidence = null;
        if (campaign.config.prizeLevels) {
          const integrity = await registryIntegrity(db, id);
          if (!integrity.consistent) deny("I totali di campagna, ordini, movimenti e ticket non coincidono.");
          const { ids, participants, unidentifiedOrders } = await participantIds(db, id);
          if (unidentifiedOrders) deny("Risolvi gli ordini idonei privi di un’identità verificabile.");
          evidence = { integrity, participants, watermark: sync.watermark, participantByOrder: Object.fromEntries(ids) };
        }
        await db.query("UPDATE rewards_tickets SET status='valid' WHERE campaign_id=$1 AND status='provisional'", [id]);
        const finalPrize = campaign.config.prizeLevels ? publicPrizeLevel(prizeProgress(campaign.config.prizeLevels, campaign.grams).current) : null;
        const bodyQuery = await db.query(`SELECT jsonb_build_object(
          'schema',CASE WHEN $3::jsonb IS NOT NULL THEN 3 WHEN $2::jsonb IS NULL THEN 1 ELSE 2 END,
          'reconciliation',$3::jsonb,
          'sourceEnvironment',(SELECT environment FROM rewards_environment WHERE singleton),
          'campaign',jsonb_build_object('id',c.id,'edition',c.edition,'grams',c.grams,'rules',c.config->'rules','ticketMode',c.config->>'ticketMode')
            || CASE WHEN $2::jsonb IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('finalPrize',$2::jsonb) END,
          'tickets',coalesce((SELECT jsonb_agg(jsonb_build_object('code',t.code,'orderId',t.shopify_id,
            'status',t.status,'assignedAt',t.assigned_at,'ruleVersion',t.rule_version) ORDER BY t.code)
            FROM rewards_tickets t WHERE t.campaign_id=c.id),'[]'::jsonb))::text AS body
          FROM rewards_campaigns c WHERE id=$1`, [id, finalPrize, evidence]);
        const body: string = bodyQuery.rows[0].body;
        await db.query("INSERT INTO rewards_snapshots (campaign_id,body,sha256) VALUES ($1,$2,$3)", [id, body, digest(body)]);
        await db.query("UPDATE rewards_campaigns SET state='closed',frozen_at=now(),updated_at=now() WHERE id=$1", [id]);
        break;
      }
      case "result": {
        if (!["closed", "awarded"].includes(campaign.state)) deny("Serve uno snapshot congelato.");
        if (command.deliveredAt && (!command.acceptedAt || command.deliveredAt < command.acceptedAt)) deny("Registra l’accettazione prima della consegna.");
        if (command.publicName && command.role !== "winner") deny("La pubblicazione è disponibile solo per i vincitori.");
        const { rows: [ticket] } = await db.query("SELECT status FROM rewards_tickets WHERE campaign_id=$1 AND code=$2", [id, command.code]);
        if (!ticket || !["valid", "winning"].includes(ticket.status)) deny("Il codice non è valido per questa edizione.");
        const { rows: [result] } = await db.query("SELECT role,official_ref,delivered_at FROM rewards_results WHERE campaign_id=$1 AND code=$2", [id, command.code]);
        if (command.role === "withdrawn") {
          if (result?.role !== "winner" || result.delivered_at || command.acceptedAt || command.deliveredAt) deny("Registra una rinuncia per un vincitore a cui il premio non è stato consegnato.");
          await db.query(`UPDATE rewards_results SET role='withdrawn',public_name=NULL,official_ref=$3
            WHERE campaign_id=$1 AND code=$2`, [id, command.code, command.reference]);
          await db.query("UPDATE rewards_tickets SET status='valid' WHERE campaign_id=$1 AND code=$2", [id, command.code]);
          await db.query("UPDATE rewards_campaigns SET state='closed',awarded_at=NULL,updated_at=now() WHERE id=$1", [id]);
          break;
        }
        if (result && result.role !== command.role && !(result.role === "reserve" && command.role === "winner")) deny("Il ruolo ufficiale è già registrato.");
        const { rows: [stats] } = await db.query("SELECT count(*)::int AS winners FROM rewards_results WHERE campaign_id=$1 AND role='winner' AND code<>$2", [id, command.code]);
        let winners = campaign.config.winners;
        if (campaign.config.prizeLevels) {
          const { rows: [snapshot] } = await db.query(`SELECT body::jsonb AS body FROM rewards_snapshots WHERE campaign_id=$1`, [id]);
          winners = snapshot?.body.campaign.finalPrize?.winners;
          if (!winners) deny("Il montepremi finale non è stato congelato.");
          const identities: Record<string, string | null> = snapshot.body.reconciliation?.participantByOrder ??
            Object.fromEntries((await participantIds(db, id)).ids);
          const { rows: [candidate] } = await db.query("SELECT shopify_id FROM rewards_tickets WHERE campaign_id=$1 AND code=$2", [id, command.code]);
          const participant = identities[candidate.shopify_id];
          if (!participant) deny("Identità del partecipante non verificabile.");
          const { rows: prior } = await db.query(`SELECT t.shopify_id FROM rewards_results r
            JOIN rewards_tickets t USING (campaign_id,code)
            WHERE r.campaign_id=$1 AND r.code<>$2 AND r.role IN ('winner','reserve')`, [id, command.code]);
          if (prior.some(row => identities[row.shopify_id] === participant)) deny("Questa persona è già registrata come vincitore o riserva.");
        }
        if (command.role === "reserve" && (command.acceptedAt || command.deliveredAt)) deny("Registra accettazione e consegna dopo la promozione a vincitore.");
        if (command.role === "winner" && stats.winners >= winners) deny("Il numero di vincitori autorizzato è già raggiunto.");
        await db.query(`INSERT INTO rewards_results (campaign_id,code,role,official_ref,accepted_at,delivered_at,public_name)
          VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (campaign_id,code) DO UPDATE SET
          role=excluded.role,official_ref=excluded.official_ref,accepted_at=excluded.accepted_at,delivered_at=excluded.delivered_at,public_name=excluded.public_name`,
        [id, command.code, command.role, command.reference, command.acceptedAt, command.deliveredAt, command.publicName]);
        if (command.role === "winner") {
          await db.query("UPDATE rewards_tickets SET status='winning' WHERE campaign_id=$1 AND code=$2", [id, command.code]);
          if (stats.winners + 1 === winners) {
            await db.query("UPDATE rewards_campaigns SET state='awarded',awarded_at=coalesce(awarded_at,now()),updated_at=now() WHERE id=$1", [id]);
          }
        }
        break;
      }
    }
    const detail = "reference" in command ? { reference: command.reference, ...(command.action === "result" ? { code: command.code, role: command.role, prior: campaign.state, acceptedAt: command.acceptedAt, deliveredAt: command.deliveredAt, publicationAuthorized: !!command.publicName } : {}) } :
      command.action === "reconcile" ? { orderId: command.orderId, reason: command.reason } : {};
    await audit(db, id, command.action, "rewards-admin", detail);
    return id;
  });
}

export async function adminOverview(id: string | null, search: string) {
  await alignEditionOnePreview();
  const db = database();
  const { rows: campaigns } = await db.query<Campaign>("SELECT * FROM rewards_campaigns ORDER BY edition DESC");
  const selected = campaigns.find(c => c.id === id) ?? campaigns.find(c => ["active","scheduled","goal_reached","verification"].includes(c.state)) ?? campaigns[0];
  if (!selected) return { campaigns, selected: null };
  const args = [selected.id];
  const term = search.trim().slice(0, 180);
  const emailKey = term.includes("@") ? lookupKey(normalizeEmail(term)) : "";
  const reads = await Promise.all([
    db.query<{ orders: number; gross: number; net: number; today: number; week: number; valid: number; provisional: number; revoked: number }>(`SELECT count(*) FILTER(WHERE o.grams>0)::int AS orders,

      coalesce(sum(o.gross_cents),0)::float8 AS gross,coalesce(sum(o.net_cents),0)::float8 AS net,
      coalesce(sum(o.grams) FILTER(WHERE (o.paid_at AT TIME ZONE 'Europe/Rome')::date=(now() AT TIME ZONE 'Europe/Rome')::date),0)::float8 AS today,
      coalesce(sum(o.grams) FILTER(WHERE o.paid_at>=now()-interval '7 days'),0)::float8 AS week,
      (SELECT count(*)::int FROM rewards_tickets WHERE campaign_id=$1 AND status IN ('valid','winning')) AS valid,
      (SELECT count(*)::int FROM rewards_tickets WHERE campaign_id=$1 AND status='provisional') AS provisional,
      (SELECT count(*)::int FROM rewards_tickets WHERE campaign_id=$1 AND status='revoked') AS revoked
      FROM rewards_orders o WHERE o.campaign_id=$1`, args),
    db.query(`WITH daily AS (SELECT (at AT TIME ZONE 'Europe/Rome')::date AS day,sum(grams_delta) AS grams FROM rewards_movements
      WHERE campaign_id=$1 GROUP BY 1) SELECT day::text,grams::float8,sum(grams) OVER (ORDER BY day)::float8 AS cumulative
      FROM daily ORDER BY day`, args),
    db.query(`SELECT watermark,last_success_at,last_attempt_at,last_error,
      (SELECT count(*)::int FROM rewards_events WHERE processed_at IS NULL) AS pending,
      (SELECT count(*)::int FROM rewards_events WHERE last_error IS NOT NULL) AS errors,
      (SELECT count(*)::int FROM rewards_outbox WHERE last_error IS NOT NULL) AS email_errors,
      (SELECT count(*)::int FROM rewards_outbox WHERE payload->>'sandboxCaptured'='true') AS sandbox_email_captures FROM rewards_sync`),
    db.query<{ order_name: string; shopify_id: string; grams: number; paid_at: Date; return_pending: boolean; code: string | null; status: string; rule_version: string | null }>(`SELECT o.order_name,o.shopify_id,o.grams,o.paid_at,o.return_pending,t.code,t.status,t.rule_version FROM rewards_orders o
      LEFT JOIN rewards_tickets t USING (campaign_id,shopify_id) WHERE o.campaign_id=$1
      AND ($2='' OR lower(o.order_name)=lower($2) OR lower(o.order_name)=lower('#'||$2) OR o.email_key=$3 OR t.code=upper($2))
      ORDER BY o.paid_at DESC,t.code LIMIT 100`, [...args, term, emailKey]),
    db.query("SELECT at,action,actor,detail FROM rewards_audit WHERE campaign_id=$1 ORDER BY id DESC LIMIT 100", args),
    db.query(`SELECT e.id,e.topic,e.received_at,e.processed_at,e.attempts,e.last_error,e.shopify_id FROM rewards_events e
      WHERE EXISTS (SELECT 1 FROM rewards_orders o WHERE o.campaign_id=$1 AND o.shopify_id=e.shopify_id
        AND ($2='' OR lower(o.order_name)=lower($2) OR lower(o.order_name)=lower('#'||$2) OR o.email_key=$3 OR
          EXISTS(SELECT 1 FROM rewards_tickets t WHERE t.campaign_id=o.campaign_id AND t.shopify_id=o.shopify_id AND t.code=upper($2))))
      OR ($2<>'' AND e.shopify_id=$2)
      ORDER BY e.received_at DESC LIMIT 50`, [...args, term, emailKey]),
    db.query("SELECT code,role,official_ref,accepted_at,delivered_at,public_name FROM rewards_results WHERE campaign_id=$1 ORDER BY role,code", args),
    db.query("SELECT sha256,created_at FROM rewards_snapshots WHERE campaign_id=$1", args),
    participantIds(db, selected.id),
  ]);
  return { campaigns, selected, stats: { ...reads[0].rows[0], participants: reads[8].participants, unidentifiedOrders: reads[8].unidentifiedOrders }, daily: reads[1].rows, sync: reads[2].rows[0],
    orders: reads[3].rows.map(row => ({ ...row, participantId: reads[8].ids.get(row.shopify_id) ?? null })), audit: reads[4].rows, events: reads[5].rows, results: reads[6].rows, snapshot: reads[7].rows[0] };
}

export type AdminOverview = Awaited<ReturnType<typeof adminOverview>>;
