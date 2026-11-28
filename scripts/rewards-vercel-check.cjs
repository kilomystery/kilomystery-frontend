const environment = process.env.VERCEL_ENV;
const branch = process.env.VERCEL_GIT_COMMIT_REF;
if (branch === "feature/kilomystery-rewards" && environment === "production") {
  console.error("Il branch KiloMystery Rewards è riservato al deployment Preview.");
  process.exitCode = 1;
}
if (branch === "feature/kilomystery-rewards" && environment === "preview" &&
    !/^[a-f0-9]{64}$/i.test(process.env.REWARDS_PREVIEW_ACCESS_SECRET || "")) {
  console.error("Configura REWARDS_PREVIEW_ACCESS_SECRET nello scope Preview del branch, dopo Deployment Protection.");
  process.exitCode = 1;
}
