export const flag = (name: string) => process.env[`REWARDS_${name}`] === "true";
export const onlinePreview = () => process.env.VERCEL_ENV === "preview";
export const localDemo = () => flag("LOCAL_DEMO") && !process.env.VERCEL && !process.env.VERCEL_ENV;
export const rewardsEnvironment = () => process.env.VERCEL_ENV === "production" ? "production" : onlinePreview() ? "preview" : "local";
export const isDemo = () => (onlinePreview() || localDemo()) && flag("DEMO");

export function isSandbox() {
  const domain = process.env.REWARDS_PREVIEW_SHOP_DOMAIN;
  return onlinePreview() && flag("SHOPIFY_NONPRODUCTION") &&
    !!domain && /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain) &&
    domain !== "kilomystery.myshopify.com" && domain === process.env.SHOPIFY_STORE_DOMAIN &&
    domain === `${process.env.SHOPIFY_SHOP}.myshopify.com`;
}

export function sandboxRun() {
  if (!isSandbox() || !flag("SANDBOX_RUN") || flag("DEMO") || process.env.REWARDS_ENABLED !== "false" ||
      process.env.VERCEL_GIT_COMMIT_REF !== "feature/kilomystery-rewards") return false;
  try {
    return new URL(process.env.REWARDS_PREVIEW_DATABASE_URL || "").pathname === "/rewards_shopify_sandbox";
  } catch { return false; }
}

export function isLive() {
  if (onlinePreview()) return sandboxRun();
  if (!flag("ENABLED") || flag("DEMO")) return false;
  if (process.env.VERCEL_ENV === "production") return flag("PRODUCTION_APPROVED");
  return !process.env.VERCEL && !process.env.VERCEL_ENV && flag("SHOPIFY_NONPRODUCTION");
}

export const rewardsResendKey = () => process.env.REWARDS_RESEND_API_KEY || (!onlinePreview() ? process.env.RESEND_API_KEY : undefined);
export const sandboxRecipientAllowed = (email: string) => !onlinePreview() ||
  (process.env.REWARDS_PREVIEW_EMAIL_ALLOWLIST || "").toLowerCase().split(",").some(entry => entry.trim() === email.trim().toLowerCase());
export const sandboxMeta = () => sandboxRun() && flag("PREVIEW_META_TEST") && !!process.env.META_TEST_EVENT_CODE &&
  !!process.env.NEXT_PUBLIC_META_PIXEL_ID && process.env.NEXT_PUBLIC_META_PIXEL_ID === process.env.META_PIXEL_ID;
