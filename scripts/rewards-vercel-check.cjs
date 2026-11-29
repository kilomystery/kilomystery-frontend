const environment = process.env.VERCEL_ENV;
const branch = process.env.VERCEL_GIT_COMMIT_REF;
if (branch === "feature/kilomystery-rewards" && environment === "production") {
  console.error("Il branch KiloMystery Rewards è riservato al deployment Preview.");
  process.exitCode = 1;
}

if (branch === "feature/kilomystery-rewards" && environment === "preview" && process.env.REWARDS_ENABLED !== "false") {
  console.error("Imposta REWARDS_ENABLED=false nello scope Preview del branch Rewards.");
  process.exitCode = 1;
}
