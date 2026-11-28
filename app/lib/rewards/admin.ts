import { randomUUID } from "node:crypto";
import { z } from "zod";
import { database, flag, isLive, transaction } from "./db";
import { digest, lookupKey, normalizeEmail } from "./crypto";
import { audit } from "./ledger";
import { campaignConfig, type Campaign } from "./rules";
import { orderIdPattern } from "./shopify";
import { closeInRome } from "./timing";
import { megaDuration, prizeProgress, publicPrizeLevel } from "./mega";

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
        const config = levels ? { ...command.config, durationDays: megaDuration, overflow: "include" as const,
          prizeGuarantee: "guaranteed" as const, goalGrams: levels.at(-1)!.grams, prize: levels[0].prize,
          winners: levels[0].winners, images: levels[0].image ? [levels[0].image] : [],
          thresholds: levels.slice(1).map(level => level.grams) } : command.config;
        let endsAt = command.endsAt;
        if (config.durationDays) {
          try { endsAt = command.opensAt ? closeInRome(command.opensAt, config.durationDays) : null; }
          catch (error) { deny(error instanceof RangeError ? error.message : "Data di chiusura non valida."); }
        }
        if (command.opensAt && endsAt && command.opensAt >= endsAt) deny("La chiusura deve seguire l’apertura.");
        await db.query(`INSERT INTO rewards_campaigns (id,edition,config,opens_at,ends_at) VALUES ($1,$2,$3,$4,$5)
          ON CONFLICT (id) DO UPDATE SET edition=excluded.edition,config=excluded.config,opens_at=excluded.opens_at,
          ends_at=excluded.ends_at,updated_at=now()`, [id, command.edition, config, command.opensAt, endsAt]);
        break;
      }
      case "duplicate": {
        const newId = randomUUID();
        const config = { ...campaign.config, prizeGuarantee: undefined, rules: { version: "", url: "", sha256: "" } };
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
        const { rows: [sync] } = await db.query("SELECT watermark,last_error FROM rewards_sync FOR UPDATE NOWAIT");
        const { rows: [queue] } = await db.query("SELECT EXISTS(SELECT 1 FROM rewards_events WHERE processed_at IS NULL) AS pending");
        if (!sync.watermark || sync.watermark < reviewEnd || sync.last_error || queue.pending) deny("Completa la riconciliazione e svuota la coda Shopify.");
        const { rowCount: openReturns } = await db.query("SELECT 1 FROM rewards_orders WHERE campaign_id=$1 AND grams>0 AND return_pending LIMIT 1", [id]);
        if (openReturns) deny("Risolvi gli ordini con resi in corso su Shopify e riconciliali prima di congelare.");
        await db.query("UPDATE rewards_tickets SET status='valid' WHERE campaign_id=$1 AND status='provisional'", [id]);
        const finalPrize = campaign.config.prizeLevels ? publicPrizeLevel(prizeProgress(campaign.config.prizeLevels, campaign.grams).current) : null;
        const bodyQuery = await db.query(`SELECT jsonb_build_object(
          'schema',CASE WHEN $2::jsonb IS NULL THEN 1 ELSE 2 END,
          'campaign',jsonb_build_object('id',c.id,'edition',c.edition,'grams',c.grams,'rules',c.config->'rules')
            || CASE WHEN $2::jsonb IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('finalPrize',$2::jsonb) END,
          'tickets',coalesce((SELECT jsonb_agg(jsonb_build_object('code',t.code,'orderId',t.shopify_id,
            'status',t.status,'assignedAt',t.assigned_at,'ruleVersion',t.rule_version) ORDER BY t.code)
            FROM rewards_tickets t WHERE t.campaign_id=c.id),'[]'::jsonb))::text AS body
          FROM rewards_campaigns c WHERE id=$1`, [id, finalPrize]);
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
        if (campaign.config.prizeLevels && command.role === "winner") {
          const { rows: [snapshot] } = await db.query(`SELECT (body::jsonb #>> '{campaign,finalPrize,winners}')::int AS winners
            FROM rewards_snapshots WHERE campaign_id=$1`, [id]);
          if (!snapshot?.winners) deny("Il montepremi finale non è stato congelato.");
          winners = snapshot.winners;
          const { rowCount: duplicate } = await db.query(`SELECT 1 FROM rewards_tickets candidate
            JOIN rewards_orders source USING(campaign_id,shopify_id)
            JOIN rewards_results r ON r.campaign_id=source.campaign_id AND r.role='winner' AND r.code<>candidate.code
            JOIN rewards_tickets winning ON winning.campaign_id=r.campaign_id AND winning.code=r.code
            JOIN rewards_orders winner ON winner.campaign_id=winning.campaign_id AND winner.shopify_id=winning.shopify_id
            WHERE candidate.campaign_id=$1 AND candidate.code=$2 AND (winner.shopify_id=source.shopify_id OR
              winner.customer_id=source.customer_id OR winner.email_key=source.email_key) LIMIT 1`, [id, command.code]);
          if (duplicate) deny("Questa persona risulta già vincitrice per l’edizione.");
        }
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
  const db = database();
  const { rows: campaigns } = await db.query<Campaign>("SELECT * FROM rewards_campaigns ORDER BY edition DESC");
  const selected = campaigns.find(c => c.id === id) ?? campaigns.find(c => ["active","scheduled","goal_reached","verification"].includes(c.state)) ?? campaigns[0];
  if (!selected) return { campaigns, selected: null };
  const args = [selected.id];
  const term = search.trim().slice(0, 180);
  const emailKey = term.includes("@") ? lookupKey(normalizeEmail(term)) : "";
  const reads = await Promise.all([
    db.query(`SELECT count(*) FILTER(WHERE o.grams>0)::int AS orders,
      count(DISTINCT coalesce(o.customer_id,o.email_key,o.shopify_id)) FILTER(WHERE o.grams>0)::int AS participants,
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
      (SELECT count(*)::int FROM rewards_outbox WHERE last_error IS NOT NULL) AS email_errors FROM rewards_sync`),
    db.query(`SELECT o.order_name,o.shopify_id,o.grams,o.paid_at,o.return_pending,t.code,t.status FROM rewards_orders o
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
  ]);
  return { campaigns, selected, stats: reads[0].rows[0], daily: reads[1].rows, sync: reads[2].rows[0],
    orders: reads[3].rows, audit: reads[4].rows, events: reads[5].rows, results: reads[6].rows, snapshot: reads[7].rows[0] };
}

export type AdminOverview = Awaited<ReturnType<typeof adminOverview>>;
