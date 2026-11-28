import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function italianArchive(mandate) {
  const common = ["--bucket", mandate.bucket, "--expected-bucket-owner", mandate.bucketOwner];
  function api(operation, args) {
    try {
      return JSON.parse(execFileSync("aws", ["s3api", operation, "--region", "eu-south-1", "--output", "json",
        "--no-cli-pager", "--no-cli-auto-prompt", ...common, ...args], {
        env: { ...process.env, AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "true", AWS_PAGER: "" },
        stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", timeout: 15_000,
      }) || "{}");
    } catch {
      throw new Error(`Archivio Italia: ${operation} non confermata. Verificare l’oggetto prima di qualsiasi altra operazione.`);
    }
  }
  const region = api("get-bucket-location", []);
  const lock = api("get-object-lock-configuration", []);
  const versioning = api("get-bucket-versioning", []);
  const { Policy: policy } = api("get-bucket-policy", []);
  if (region.LocationConstraint !== "eu-south-1" || lock.ObjectLockConfiguration?.ObjectLockEnabled !== "Enabled" ||
      versioning.Status !== "Enabled") throw new Error("Richiesto archivio S3 Milano con versioni e Object Lock.");
  if (typeof policy !== "string" || createHash("sha256").update(policy).digest("hex") !== mandate.bucketPolicySha256)
    throw new Error("Policy dell’archivio diversa da quella approvata.");
  const key = part => `rewards-draw/v1/${mandate.registryId}/edition-${mandate.edition}/${part}.json`;
  function withFile(work) {
    const tmp = mkdtempSync(join(tmpdir(), "km-draw-"));
    try { return work(join(tmp, "object.json")); }
    finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  return {
    append(part, bytes) {
      return withFile(path => {
        writeFileSync(path, bytes, { mode: 0o600 });
        const saved = api("put-object", ["--key", key(part), "--body", path, "--content-type", "application/json",
          "--if-none-match", "*", "--checksum-algorithm", "SHA256", "--object-lock-mode", "COMPLIANCE",
          "--object-lock-retain-until-date", new Date(mandate.retainUntil).toISOString()]);
        if (!saved.VersionId) throw new Error("Archivio Italia senza identificativo di versione.");
        const readBack = api("get-object-retention", ["--key", key(part), "--version-id", saved.VersionId]);
        if (readBack.Retention?.Mode !== "COMPLIANCE" ||
            !(new Date(readBack.Retention.RetainUntilDate) >= new Date(mandate.retainUntil))) {
          throw new Error("Conservazione immutabile non confermata.");
        }
        return saved.VersionId;
      });
    },
    read(part) {
      return withFile(path => {
        const metadata = api("get-object", ["--key", key(part), "--checksum-mode", "ENABLED", path]);
        const bytes = readFileSync(path);
        if (metadata.ChecksumSHA256 !== createHash("sha256").update(bytes).digest("base64"))
          throw new Error("Checksum dell’archivio non verificata.");
        return { bytes, version: metadata.VersionId };
      });
    },
  };
}
