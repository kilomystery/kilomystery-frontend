import { createHash, createPublicKey, randomInt, timingSafeEqual, verify } from "node:crypto";

export const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const hash = /^[a-f0-9]{64}$/;
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const ticketCode = /^KM-[0-9A-F]{32}$/;
const count = x => Number.isSafeInteger(x) && x >= 0;
const requireThat = (condition, message) => { if (!condition) throw new Error(message); };
export const json = value => Buffer.from(JSON.stringify(value, null, 2) + "\n");

export function importSnapshot(bytes, expectedHash, expectedCount) {
  requireThat(typeof expectedHash === "string" && hash.test(expectedHash), "Impronta attesa non valida.");
  requireThat(timingSafeEqual(Buffer.from(sha256(bytes), "hex"), Buffer.from(expectedHash, "hex")), "Impronta del registro differente.");
  const snapshot = JSON.parse(bytes.toString("utf8"));
  const c = snapshot.campaign, r = snapshot.reconciliation;
  requireThat(snapshot.schema === 3 && uuid.test(c?.id) && Number.isSafeInteger(c.edition) && c.edition > 0 &&
    count(c.grams) && typeof c.finalPrize?.prize === "string" && c.finalPrize.prize.trim() && c.finalPrize.prize.length <= 180 &&
    Number.isSafeInteger(c.finalPrize.winners) && c.finalPrize.winners > 0 && c.finalPrize.winners <= 50 &&
    typeof c.rules?.version === "string" && c.rules.version.trim() && /^\d{4}-\d{2}-\d{2}$/.test(c.rules.date) && hash.test(c.rules.sha256),
  "Registro privo di montepremi finale o di regolamento versionato.");
  requireThat(r?.integrity?.consistent === true && r.integrity.campaignGrams === c.grams && r.integrity.orderGrams === c.grams &&
    r.integrity.movementGrams === c.grams && count(r.integrity.ticketCount) && r.integrity.movementTickets === r.integrity.ticketCount &&
    r.integrity.mismatchedOrders === 0 && r.integrity.openReturns === 0 && r.participantByOrder &&
    Number.isFinite(Date.parse(r.watermark)) && Array.isArray(snapshot.tickets), "Registro privo delle evidenze di riconciliazione.");
  const codes = new Set();
  const eligible = [];
  for (const ticket of snapshot.tickets) {
    requireThat(typeof ticket.code === "string" && ticketCode.test(ticket.code) && !codes.has(ticket.code) &&
      ["valid", "revoked"].includes(ticket.status) && ticket.ruleVersion === c.rules.version &&
      /^gid:\/\/shopify\/Order\/[1-9]\d{0,19}$/.test(ticket.orderId), "Ticket duplicato o incompatibile con il registro.");
    codes.add(ticket.code);
    if (ticket.status === "revoked") continue;
    const participant = r.participantByOrder[ticket.orderId];
    requireThat(typeof participant === "string" && hash.test(participant), "Partecipazione priva di pseudonimo verificato.");
    eligible.push({ code: ticket.code, participant });
  }
  const participants = new Set(eligible.map(t => t.participant)).size;
  requireThat(count(expectedCount) && eligible.length === expectedCount && eligible.length === r.integrity.ticketCount &&
    participants === r.participants, "Numero dei ticket validi o dei partecipanti differente.");
  return { campaign: c, eligible, participants, sourceEnvironment: snapshot.sourceEnvironment };
}

export function approve(bytes, proof, keys, now = new Date()) {
  const payload = JSON.parse(bytes.toString("utf8"));
  requireThat(payload.schema === 1 && payload.mode === "supervised" && uuid.test(payload.campaignId) &&
    Number.isSafeInteger(payload.edition) && payload.edition > 0 && /^[a-z0-9][a-z0-9-]{2,59}$/.test(payload.registryId) &&
    hash.test(payload.snapshotSha256) && count(payload.ticketCount) && count(payload.participantCount) &&
    hash.test(payload.applicationSha256) && hash.test(payload.rulesSha256) && hash.test(payload.bucketPolicySha256) &&
    /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(payload.bucket) && /^\d{12}$/.test(payload.bucketOwner) &&
    Number.isInteger(payload.reserves) && payload.reserves >= 0 && payload.reserves <= 50 &&
    typeof payload.reference === "string" && payload.reference.trim().length >= 10 && payload.reference.length <= 300 &&
    typeof payload.locationEvidence === "string" && payload.locationEvidence.trim().length >= 10 && payload.locationEvidence.length <= 300 &&
    Number.isFinite(Date.parse(payload.expiresAt)) && now < new Date(payload.expiresAt) &&
    Number.isFinite(Date.parse(payload.retainUntil)) && new Date(payload.expiresAt) < new Date(payload.retainUntil),
  "Mandato incompleto, scaduto o incompatibile.");
  const publicKeys = [createPublicKey(keys.expert), createPublicKey(keys.supervisor)];
  const fingerprints = publicKeys.map(key => sha256(key.export({ type: "spki", format: "der" })));
  requireThat(fingerprints[0] !== fingerprints[1], "Le due approvazioni devono avere chiavi distinte.");
  for (const [index, role] of ["expert", "supervisor"].entries()) {
    const signature = Buffer.from(proof[role] ?? "", "base64");
    requireThat(publicKeys[index].asymmetricKeyType === "ed25519" && signature.length === 64 &&
      verify(null, bytes, publicKeys[index], signature), "Firma di approvazione mancante o non valida.");
  }
  return { payload, fingerprints };
}

export function sampleDistinct(eligible, winners, reserves, pick = randomInt) {
  requireThat(new Set(eligible.map(t => t.participant)).size >= winners + reserves, "Partecipanti distinti insufficienti per i posti approvati.");
  let remaining = eligible;
  const results = [];
  for (let position = 0; position < winners + reserves; position++) {
    const poolSize = remaining.length;
    const ticket = remaining[pick(poolSize)];
    results.push({ role: position < winners ? "winner" : "reserve",
      rank: position < winners ? position + 1 : position - winners + 1, ...ticket, poolSize });
    remaining = remaining.filter(candidate => candidate.participant !== ticket.participant);
  }
  return results;
}

export function maskedReceipt(receipt) {
  return { edition: receipt.edition, grams: receipt.grams, prize: receipt.prize, participants: receipt.participants,
    tickets: receipt.ticketCount, winners: receipt.winners, status: "Estrazione registrata · assegnazione da verbalizzare",
    results: receipt.results.filter(row => row.role === "winner").map(row => ({ rank: row.rank, code: `KM-••••-${row.code.slice(-4)}` })) };
}
