const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { Client } = require("pg");
const ts = require("typescript");

const name = "rewards_shopify_sandbox";
const edition = 900001;
const refuse = message => { throw new Error(message); };

async function run() {
  const action = process.argv[2];
  if (!["check", "initialize"].includes(action)) refuse("Usa check o initialize.");
  const domain = process.env.REWARDS_PREVIEW_SHOP_DOMAIN;
  const direct = new URL(process.env.REWARDS_MIGRATION_URL || "");
  if (process.env.REWARDS_ENABLED !== "false" || process.env.REWARDS_DB_ENV !== "preview" || !domain ||
      !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain) || domain === "kilomystery.myshopify.com" ||
      process.env.REWARDS_DB_SHOP !== domain || process.env.SHOPIFY_STORE_DOMAIN !== domain ||
      process.env.SHOPIFY_SHOP + ".myshopify.com" !== domain || direct.pathname !== "/" + name ||
      direct.hostname.includes("-pooler.") || direct.searchParams.get("sslmode") !== "verify-full") refuse("Identità sandbox o connessione diretta non valida.");
  const token = process.env.REWARDS_SHOPIFY_ADMIN_TOKEN;
  const small = process.env.REWARDS_SANDBOX_VARIANT_1KG;
  const large = process.env.REWARDS_SANDBOX_VARIANT_5KG;
  if (!token || small === large || ![small, large].every(id => /^[1-9]\d{0,19}$/.test(id || ""))) refuse("Configura token dev e due ID variante distinti.");
  const response = await fetch("https://" + domain + "/admin/api/2026-07/graphql.json", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
    body: JSON.stringify({ query: `query($ids:[ID!]!) {
      shop { plan { partnerDevelopment } currencyCode }
      currentAppInstallation { accessScopes { handle } }
      nodes(ids:$ids){ ... on ProductVariant { sku } }
    }`, variables: { ids: [small,large].map(id => "gid://shopify/ProductVariant/" + id) } }),
  });
  const { data, errors } = await response.json();
  if (!response.ok || errors?.length || !data?.shop?.plan?.partnerDevelopment || data.shop.currencyCode !== "EUR" ||
      !data.currentAppInstallation?.accessScopes?.some(({handle}) => handle === "read_orders" || handle === "write_orders") ||
      data.nodes?.[0]?.sku !== "STD-1KG" || data.nodes?.[1]?.sku !== "STD-5KG")
    refuse("Verifica dev store, EUR, read_orders, read_products e SKU STD-1KG / STD-5KG.");
  const db = new Client({ connectionString: direct.href, connectionTimeoutMillis: 8000 });
  await db.connect();
  try {
    await db.query(action === "check" ? "BEGIN READ ONLY" : "BEGIN");
    const { rows: [identity] } = await db.query("SELECT environment,shop,current_database() AS name FROM rewards_environment WHERE singleton");
    if (identity?.environment !== "preview" || identity.shop !== domain || identity.name !== name) refuse("Database isolato non verificato.");
    if (action === "initialize") {
      await db.query("SELECT pg_advisory_xact_lock(73605291)");
      const { rows } = await db.query("SELECT * FROM rewards_campaigns ORDER BY edition FOR UPDATE");
      if (rows.length === 1 && rows[0].edition === edition && rows[0].config.rules.version === "sandbox-v1") {
        console.log("Edizione sandbox già inizializzata.");
        await db.query("ROLLBACK");
        return;
      }
      const seed = rows[0];
      if (rows.length !== 1 || seed.edition !== 1 || seed.state !== "draft" || seed.grams !== 0 || seed.authorized_at ||
          seed.config.title !== "KiloMystery Rewards" || (await db.query("SELECT 1 FROM rewards_orders LIMIT 1")).rowCount ||
          (await db.query("SELECT 1 FROM rewards_events LIMIT 1")).rowCount) refuse("Richiesto un database sandbox appena inizializzato.");
      const source = resolve(__dirname, "../app/lib/rewards/mega.ts");
      const compiled = ts.transpileModule(readFileSync(source, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
      const isolated = new module.constructor(source);
      isolated._compile(compiled, source);
      const levels = isolated.exports.defaultPrizeLevels;
      const id = randomUUID();
      await db.query(`UPDATE rewards_campaigns SET id=$1,edition=$2,state='active',opens_at=now(),
        ends_at=((now() AT TIME ZONE 'Europe/Rome')+interval '30 days') AT TIME ZONE 'Europe/Rome',
        authorized_at=now(),authorization_ref='Collaudo Shopify dev, nessuna assegnazione',config=$3 WHERE id=$4`,
      [id, edition, { ...seed.config, title: "Mega Rewards · Shopify sandbox", description: "Collaudo con ordini e ticket sintetici.",
        goalGrams: levels.at(-1).grams, prize: levels[0].prize, prizeLevels: levels, durationDays: 30, reviewHours: 1,
        images: [levels[0].image], thresholds: [], channels: ["web"], ticketMode: "combined_weight", overflow: "include",
        rules: { version: "sandbox-v1", url: "/it/rewards/regolamento", sha256: "" },
        variants: { [small]: { label:"Standard 1 kg · Test", sku:"STD-1KG", grams:1000, ticketKey:"1000" },
          [large]: { label:"Standard 5 kg · Test", sku:"STD-5KG", grams:5000, ticketKey:"5000" } },
      }, seed.id]);
      await db.query(`INSERT INTO rewards_audit(campaign_id,action,actor,detail) VALUES ($1,'sandbox_initialized','sandbox-operator','{}')`, [id]);
    }
    await db.query("COMMIT");
    console.log(action === "initialize" ? "Edizione 900001 inizializzata nel database sandbox." : "Shopify dev e database distinti verificati.");
  } finally { await db.end(); }
}
run().catch(error => {
  const message = /^(Usa|Identità|Configura|Verifica|Database|Richiesto)/.test(error.message) ? error.message : error.code || error.name;
  console.error("Sandbox Rewards", message);
  process.exitCode = 1;
});
