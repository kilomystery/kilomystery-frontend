import { createHash } from "node:crypto";
import { z } from "zod";
import { requireRewardsAdmin } from "@/app/lib/rewards/admin-session";
import { AdminError, adminCommand, adminOverview, runCommand } from "@/app/lib/rewards/admin";
import { catalogVariants } from "@/app/lib/rewards/shopify";
import { participantIds, reconciliationReport } from "@/app/lib/rewards/registry";
import { database, flag, noStore, transaction } from "@/app/lib/rewards/db";

export const dynamic = "force-dynamic";

const csvResponse = (filename: string, headers: string[], rows: unknown[][], digest?: string) => new Response(
  [headers, ...rows].map(row => row.map(csvField).join(",")).join("\r\n"), {
    headers: { ...noStore, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}"`,
      ...(digest ? { "X-Rewards-SHA256": digest } : {}) },
  });

async function authorize() {
  if (!flag("ADMIN")) return new Response(null, { status: 404, headers: noStore });
  return requireRewardsAdmin();
}

const csvField = (value: unknown) => {
  const text = value == null ? "" : String(value);
  return '"' + (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text) ? "'" : "") + text.replace(/"/g, '""') + '"';
};

export async function GET(request: Request) {
  const denied = await authorize();
  if (denied) return denied;
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (id && !z.string().uuid().safeParse(id).success) return Response.json({ error: "Edizione non valida." }, { status: 400, headers: noStore });
  const format = url.searchParams.get("export");
  try {
    if (url.searchParams.has("catalog")) {
      const term = (url.searchParams.get("catalog") || "").trim().slice(0, 80);
      return Response.json(await catalogVariants(term), { headers: noStore });
    }
    if (!format) return Response.json(await adminOverview(id, ""), { headers: noStore });
    if (!id || !["snapshot", "valid", "registry", "csv", "orders", "reconciliation"].includes(format)) return new Response(null, { status: 400, headers: noStore });
    const db = database();
    const { rows: [edition] } = await db.query(`SELECT config->'rules' AS rules FROM rewards_campaigns WHERE id=$1`, [id]);
    if (!edition) return new Response(null, { status: 404, headers: noStore });
    if (format === "reconciliation") {
      const report = await transaction(client => reconciliationReport(client, id), { readOnlySnapshot: true });
      return Response.json(report, { headers: { ...noStore, "Content-Disposition": 'attachment; filename="rewards-riconciliazione.json"' } });
    }
    if (format === "orders") {
      const { rows, ids, rules } = await transaction(async client => {
        const { rows } = await client.query(`SELECT o.shopify_id,o.order_name,o.paid_at::text,o.shopify_updated_at::text,o.grams,
        o.gross_cents,o.net_cents,o.revision,o.return_pending,
        count(*) FILTER (WHERE t.status IN ('valid','winning','provisional'))::int AS tickets
        FROM rewards_orders o LEFT JOIN rewards_tickets t USING (campaign_id,shopify_id)
        WHERE o.campaign_id=$1 AND o.grams>0 GROUP BY o.campaign_id,o.shopify_id ORDER BY o.paid_at,o.shopify_id`, [id]);
        const { ids } = await participantIds(client, id);
        const { rows: [campaign] } = await client.query(`SELECT config->'rules' AS rules FROM rewards_campaigns WHERE id=$1`, [id]);
        return { rows, ids, rules: campaign.rules };
      }, { readOnlySnapshot: true });
      return csvResponse("rewards-ordini-aderenti.csv", ["orderId","orderName","participantId","paidAt","shopifyUpdatedAt",
        "grams","grossCents","netCents","revision","returnPending","tickets","ruleVersion","ruleDate","ruleSha256"],
      rows.map(row => [row.shopify_id,row.order_name,ids.get(row.shopify_id),row.paid_at,row.shopify_updated_at,
        row.grams,row.gross_cents,row.net_cents,row.revision,row.return_pending,row.tickets,rules.version,rules.date,rules.sha256]));
    }
    if (format === "registry") {
      const { rows: [row] } = await db.query(`SELECT jsonb_build_object('campaign',to_jsonb(c),
        'tickets',(SELECT jsonb_agg(to_jsonb(t) ORDER BY t.code) FROM rewards_tickets t WHERE campaign_id=c.id),
        'orders',(SELECT jsonb_agg(to_jsonb(o)-'email_cipher'-'email_key'-'customer_id' ORDER BY shopify_id) FROM rewards_orders o WHERE campaign_id=c.id),
        'events',(SELECT jsonb_agg(to_jsonb(e) ORDER BY e.received_at,e.id) FROM rewards_events e WHERE EXISTS(SELECT 1 FROM rewards_orders o WHERE o.campaign_id=c.id AND o.shopify_id=e.shopify_id)),
        'movements',(SELECT jsonb_agg(to_jsonb(m) ORDER BY id) FROM rewards_movements m WHERE campaign_id=c.id),
        'audit',(SELECT jsonb_agg(to_jsonb(a) ORDER BY id) FROM rewards_audit a WHERE campaign_id=c.id),
        'results',(SELECT jsonb_agg(to_jsonb(r) ORDER BY code) FROM rewards_results r WHERE campaign_id=c.id)) AS registry
        FROM rewards_campaigns c WHERE id=$1`, [id]);
      if (!row) return new Response(null, { status: 404, headers: noStore });
      return Response.json(row.registry, { headers: { ...noStore, "Content-Disposition": 'attachment; filename="rewards-registro.json"' } });
    }
    if (format === "csv") {
      const { rows } = await db.query(`SELECT o.order_name,t.code,t.status,t.rule_version,t.assigned_at::text
        FROM rewards_tickets t JOIN rewards_orders o USING(campaign_id,shopify_id)
        WHERE t.campaign_id=$1 ORDER BY t.code`, [id]);
      const keys = ["order_name","code","status","rule_version","assigned_at"];
      return csvResponse("rewards-partecipazioni.csv", [...keys,"rule_date","rule_sha256"],
        rows.map(row => [...keys.map(key => row[key]), edition.rules.date, edition.rules.sha256]));
    }
    const { rows: [snapshot] } = await db.query("SELECT body,sha256 FROM rewards_snapshots WHERE campaign_id=$1", [id]);
    if (!snapshot) return new Response(null, { status: 404, headers: noStore });
    if (format === "snapshot") return new Response(snapshot.body, { headers: { ...noStore, "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="rewards-snapshot.json"', "X-Rewards-SHA256": snapshot.sha256 } });
    const frozen = JSON.parse(snapshot.body);
    const records: Record<string, unknown>[] = frozen.tickets;
    const keys = ["code","orderId","status","assignedAt","ruleVersion"];
    const rules = frozen.campaign.rules;
    return csvResponse("rewards-ticket-validi.csv", [...keys,"ruleDate","ruleSha256","participantId"],
      records.filter(ticket => ticket.status === "valid").map(ticket => [...keys.map(key => ticket[key]),
        rules.date, rules.sha256, frozen.reconciliation?.participantByOrder?.[String(ticket.orderId)]]), snapshot.sha256);
  } catch {
    return Response.json({ error: "Archivio Rewards temporaneamente non disponibile." }, { status: 503, headers: noStore });
  }
}

export async function POST(request: Request) {
  const denied = await authorize();
  if (denied) return denied;
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      if (Number(request.headers.get("content-length")) > 4_100_000) return new Response(null, { status: 413, headers: noStore });
      const file = (await request.formData()).get("asset");
      if (typeof file === "string" || !file || file.size > 4_000_000 || !file.size) throw new AdminError("File mancante o oltre 4 MB.");
      const data = Buffer.from(await file.arrayBuffer());
      const types: Record<string, [string, boolean]> = {
        "application/pdf": ["pdf", data.subarray(0, 5).toString() === "%PDF-"],
        "image/png": ["png", data.subarray(0, 8).toString("hex") === "89504e470d0a1a0a"],
        "image/jpeg": ["jpg", data.subarray(0, 3).toString("hex") === "ffd8ff"],
        "image/webp": ["webp", data.subarray(0, 4).toString() === "RIFF" && data.subarray(8, 12).toString() === "WEBP"],
      };
      const type = types[file.type];
      if (!type?.[1]) throw new AdminError("Carica PDF, PNG, JPG o WebP.");
      const sha256 = createHash("sha256").update(data).digest("hex");
      const name = `${sha256}.${type[0]}`;
      await database().query("INSERT INTO rewards_assets VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING", [name,file.type,sha256,data]);
      return Response.json({ url: `/api/rewards/assets/${name}`, sha256, type: file.type }, { headers: noStore });
    }
    const input = await request.json();
    if (input?.action === "search" && z.string().uuid().safeParse(input.id).success && typeof input.search === "string") {
      return Response.json(await adminOverview(input.id, input.search), { headers: noStore });
    }
    const parsed = adminCommand.safeParse(input);
    if (!parsed.success) return Response.json({ error: "Controlla i dati inseriti.", fields: parsed.error.flatten().fieldErrors }, { status: 400, headers: noStore });
    return Response.json({ id: await runCommand(parsed.data) }, { headers: noStore });
  } catch (error) {
    if (error instanceof AdminError) return Response.json({ error: error.message }, { status: 409, headers: noStore });
    if ((error as { code?: string }).code === "23505") return Response.json({ error: "Numero edizione già in uso o campagna in corso." }, { status: 409, headers: noStore });
    return Response.json({ error: "Operazione Rewards temporaneamente non disponibile." }, { status: 503, headers: noStore });
  }
}
