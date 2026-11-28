import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { approve, importSnapshot, json, maskedReceipt, sha256 } from "./core.mjs";
import { italianArchive } from "./archive.mjs";
import { recoverReceipt, supervise } from "./operation.mjs";
import { demoPresentation, presentation } from "./presentation.mjs";

const files = ["archive.mjs", "core.mjs", "draw.mjs", "operation.mjs", "presentation.mjs"];
const fingerprint = () => sha256(json(Object.fromEntries(files.map(name => [name, sha256(readFileSync(new URL(name, import.meta.url)))]))));
function authority() {
  const root = "/etc/kilomystery-draw";
  return { expert: readFileSync(join(root, "expert.pub.pem")),
    supervisor: readFileSync(join(root, "supervisor.pub.pem")),
    config: JSON.parse(readFileSync(join(root, "registry.json"), "utf8")) };
}
function exportResult(directory, output) {
  mkdirSync(directory, { mode: 0o700 });
  const write = (filename, content) => writeFileSync(join(directory, filename), content, { flag: "wx", mode: 0o600 });
  write("verbale-riservato.json", output.bytes);
  write("integrita.json", json({ sha256: sha256(output.bytes), version: output.version }));
  const csv = ["ruolo,posizione,codice,partecipante,ampiezza_pool",
    ...output.receipt.results.map(row => [row.role,row.rank,row.code,row.participant,row.poolSize].join(","))].join("\r\n");
  write("tabulato-esiti-riservato.csv", csv + "\r\n");
  const masked = maskedReceipt(output.receipt);
  write("esiti-oscurati.json", json(masked));
  write("diretta.html", presentation(masked));
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === "hash" && args.length === 0) {
    console.log(fingerprint());
  } else if (command === "demo" && args.length === 1) {
    writeFileSync(args[0], presentation(demoPresentation), { flag: "wx", mode: 0o600 });
  } else if (command === "verify" && args.length === 3) {
    const snapshot = importSnapshot(readFileSync(args[0]), args[1], /^\d+$/.test(args[2]) ? Number(args[2]) : NaN);
    console.log(JSON.stringify({ edition: snapshot.campaign.edition, ticketCount: snapshot.eligible.length, participantCount: snapshot.participants }));
  } else if ((command === "supervised" && args.length === 4) || (command === "recover" && args.length === 3)) {
    const [mandatePath, proofsPath, output] = command === "supervised" ? args.slice(1) : args;
    const keys = authority();
    const mandateBytes = readFileSync(mandatePath);
    const proof = JSON.parse(readFileSync(proofsPath, "utf8"));
    const approved = approve(mandateBytes, proof, keys, command === "recover" ? new Date(0) : new Date());
    const { payload } = approved;
    if (payload.registryId !== keys.config.registryId || payload.bucket !== keys.config.bucket ||
        payload.bucketOwner !== keys.config.bucketOwner || payload.locationEvidence !== keys.config.locationEvidence ||
        payload.bucketPolicySha256 !== keys.config.bucketPolicySha256) throw new Error("Archivio diverso dall’archivio ufficiale assegnato al runner.");
    if (command === "supervised" && (keys.config.supervisionEnabled !== true || payload.applicationSha256 !== fingerprint()))
      throw new Error("Runner disabilitato o versione applicativa diversa da quella approvata.");
    const archive = italianArchive(payload);
    const registration = command === "supervised" ? importSnapshot(readFileSync(args[0]), payload.snapshotSha256, payload.ticketCount) : null;
    const result = registration ? supervise({ approved, mandateBytes, proof, registration }, archive) : recoverReceipt(archive, mandateBytes);
    exportResult(output, result);
    if (registration) writeFileSync(join(output, "tabulato-ammessi-riservato.csv"),
      ["codice,partecipante", ...registration.eligible.map(row => `${row.code},${row.participant}`)].join("\r\n") + "\r\n",
      { flag: "wx", mode: 0o600 });
    console.log("Esito archiviato. Pubblicare soltanto gli artefatti oscurati dopo la verifica del supervisore.");
  } else {
    throw new Error("Uso: hash | demo <file.html> | verify <registro.json> <sha256> <ticket> | supervised <registro.json> <mandato.json> <firme.json> <nuova-cartella> | recover <mandato.json> <firme.json> <nuova-cartella>");
  }
} catch (error) {
  // JSON errors and filesystem failures must not echo raw documents, identifiers or paths.
  console.error(error.code || error.name !== "Error" ? "Operazione non riuscita. Controllare file e formato." : error.message);
  process.exitCode = 1;
}
