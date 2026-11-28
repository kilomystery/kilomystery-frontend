import { json, sampleDistinct, sha256 } from "./core.mjs";

export function supervise({ approved, registration, mandateBytes, proof }, archive, select = sampleDistinct) {
  const { payload, fingerprints } = approved;
  const { campaign, eligible, participants, sourceEnvironment } = registration;
  if (sourceEnvironment !== "production" || payload.campaignId !== campaign.id || payload.edition !== campaign.edition || payload.rulesSha256 !== campaign.rules.sha256 ||
      payload.participantCount !== participants || participants < campaign.finalPrize.winners + payload.reserves) {
    throw new Error("Registro e posti disponibili non corrispondono al mandato.");
  }
  const mandateSha256 = sha256(mandateBytes);
  const started = { kind: "draw-claimed", algorithm: "node-crypto-randomInt-distinct-v1", mandate: payload, fingerprints,
    signatures: proof, mandateSha256, at: new Date().toISOString() };
  const claim = json(started);
  // A conditional immutable claim must succeed before the first use of entropy.
  const claimVersion = archive.append("claim", claim);
  const results = select(eligible, campaign.finalPrize.winners, payload.reserves);
  const receipt = { schema: 1, kind: "draw-recorded", algorithm: started.algorithm, campaignId: campaign.id,
    reference: payload.reference, edition: campaign.edition, grams: campaign.grams, prize: campaign.finalPrize.prize,
    ruleVersion: campaign.rules.version, rulesSha256: payload.rulesSha256, snapshotSha256: payload.snapshotSha256,
    applicationSha256: payload.applicationSha256, mandateSha256, claimVersion, claimSha256: sha256(claim),
    participants, ticketCount: eligible.length, winners: campaign.finalPrize.winners, reserves: payload.reserves,
    at: new Date().toISOString(), results };
  const bytes = json(receipt);
  const version = archive.append("result", bytes);
  return { receipt, bytes, version };
}

export function recoverReceipt(archive, mandateBytes) {
  const claim = archive.read("claim");
  const result = archive.read("result");
  const receipt = JSON.parse(result.bytes.toString("utf8"));
  if (receipt.claimVersion !== claim.version || receipt.claimSha256 !== sha256(claim.bytes) ||
    receipt.mandateSha256 !== sha256(mandateBytes) || !result.version) {
    throw new Error("Verbale archiviato non corrispondente al mandato e alla presa in carico.");
  }
  return { receipt, ...result };
}
