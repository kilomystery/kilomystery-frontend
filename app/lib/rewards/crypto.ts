import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = () => randomBytes(24).toString("base64url");
export const ticketCode = () => "KM-" + randomBytes(16).toString("hex").toUpperCase();

export function safeEqual(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function validHmac(body: Buffer, signature: string | null, secret?: string) {
  return !!secret && !!signature && safeEqual(createHmac("sha256", secret).update(body).digest("base64"), signature);
}

function secretKey(domain: string) {
  const secret = process.env.REWARDS_DATA_KEY;
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) throw new Error("Rewards data key missing");
  return createHmac("sha256", Buffer.from(secret, "hex")).update(domain).digest();
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const lookupKey = (value: string) => createHmac("sha256", secretKey("lookup")).update(value).digest("hex");

export function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secretKey("encryption"), iv);
  const body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function decrypt(value: string) {
  const body = Buffer.from(value, "base64url");
  const cipher = createDecipheriv("aes-256-gcm", secretKey("encryption"), body.subarray(0, 12));
  cipher.setAuthTag(body.subarray(12, 28));
  return Buffer.concat([cipher.update(body.subarray(28)), cipher.final()]).toString("utf8");
}
