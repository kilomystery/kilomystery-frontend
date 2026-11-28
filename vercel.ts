const rewardsBranch = process.env.VERCEL_GIT_COMMIT_REF === "feature/kilomystery-rewards";
const schedulePreview = rewardsBranch && process.env.VERCEL_ENV === "preview" && process.env.REWARDS_PREVIEW_SCHEDULE === "true";

// Keep project settings for every other branch. Declare the job only on the opted-in preview.
export const config = {
  ...(rewardsBranch ? { buildCommand: "node scripts/rewards-vercel-check.cjs && npm run build" } : {}),
  ...(schedulePreview ? {
    schedules: {
      "rewards-reconciliation-preview": {
        schedule: process.env.REWARDS_PREVIEW_SCHEDULE_INTERVAL === "minute" ? "* * * * *" : "*/15 * * * *",
        timezone: "UTC",
        path: "/api/rewards/cron",
        requestMethod: "GET",
      },
    },
  } : {}),
};
