const assert = require("node:assert/strict");
const { generateKeyPairSync, sign } = require("node:crypto");
const { test } = require("node:test");

test("Registro, firme, presa in carico unica e schermata oscurata su dati sintetici", async () => {
  const { approve, importSnapshot, json, maskedReceipt, sampleDistinct, sha256 } = await import("../infra/rewards/draw/core.mjs");
  const { supervise, recoverReceipt } = await import("../infra/rewards/draw/operation.mjs");
  const { presentation } = await import("../infra/rewards/draw/presentation.mjs");
  const campaign = { id:"00000000-0000-0000-0000-000000000011", edition:99001, grams:12000000,
    rules:{version:"fixture-v1",date:"2026-11-28",sha256:"a".repeat(64)},finalPrize:{prize:"Yamaha TMAX · esempio",winners:1} };
  const participantByOrder=Object.fromEntries(Array.from({length:7},(_,i)=>[`gid://shopify/Order/${i+1}`,sha256("p"+i)]));
  const orders=Object.keys(participantByOrder);
  const tickets=[...orders,orders[0],orders[0]].map((orderId,i)=>({orderId,
    code:"KM-"+i.toString(16).toUpperCase().padStart(32,"0"),ruleVersion:campaign.rules.version,status:i===8?"revoked":"valid"}));
  const snapshot={schema:3,sourceEnvironment:"production",campaign,tickets,reconciliation:{participants:7,participantByOrder,
    watermark:"2026-11-28T12:00:00Z",integrity:{consistent:true,ticketCount:8,movementTickets:8,openReturns:0,mismatchedOrders:0,
      campaignGrams:campaign.grams,orderGrams:campaign.grams,movementGrams:campaign.grams}}};
  const bytes=json(snapshot);
  const checksum=sha256(bytes);
  assert.throws(()=>importSnapshot(bytes,"0".repeat(64),8),/Impronta/);
  assert.throws(()=>importSnapshot(bytes,checksum,7),/Numero/);
  const duplicate=json({...snapshot,tickets:[...tickets,tickets[0]]});
  assert.throws(()=>importSnapshot(duplicate,sha256(duplicate),8),/duplicato/);
  const registered=importSnapshot(bytes,checksum,8);
  const now=new Date("2026-11-28T12:00:00Z");
  const permit=json({schema:1,mode:"supervised",campaignId:campaign.id,edition:campaign.edition,registryId:"synthetic-test",
    snapshotSha256:checksum,participantCount:7,ticketCount:8,bucket:"fixture-bucket",bucketOwner:"012345678901",reserves:5,
    applicationSha256:"b".repeat(64),rulesSha256:campaign.rules.sha256,bucketPolicySha256:"c".repeat(64),
    locationEvidence:"Runner sintetico di test",reference:"Verbale dimostrativo",
    expiresAt:"2026-11-28T16:00:00Z",retainUntil:"2027-11-28T12:00:00Z"});
  const keys={}, proof={};
  for(const role of ["expert","supervisor"]){
    const pair=generateKeyPairSync("ed25519");
    keys[role]=pair.publicKey.export({type:"spki",format:"pem"});
    proof[role]=sign(null,permit,pair.privateKey).toString("base64");
  }
  assert.throws(()=>approve(permit,{},keys,now),/Firma/);
  assert.throws(()=>approve(permit,proof,{...keys,supervisor:keys.expert},now),/distinte/);
  assert.throws(()=>approve(permit,proof,keys,new Date("2026-11-29T12:00:00Z")),/scaduto/);
  const approved=approve(permit,proof,keys,now);
  const fixture={approved,registration:registered,mandateBytes:permit,proof};
  const log=new Map();
  const archive={
    append(type,bytes){if(log.has(type))throw Error("already claimed");const version="fixture-"+type;log.set(type,{bytes,version});return version;},
    read(type){return log.get(type);},
  };
  let entropyCalls=0;
  const deterministic=(...args)=>sampleDistinct(...args,max=>{assert.ok(max>0);entropyCalls++;return 0;});
  assert.throws(()=>supervise({...fixture,registration:{...registered,sourceEnvironment:"preview"}},archive,deterministic),/mandato/);
  const result=supervise(fixture,archive,deterministic);
  assert.equal(entropyCalls,6);
  assert.equal(result.receipt.results[0].poolSize,8);
  assert.equal(result.receipt.results[1].poolSize,6);
  assert.equal(new Set(result.receipt.results.map(x=>x.participant)).size,6);
  assert.throws(()=>supervise(fixture,archive,deterministic),/already claimed/);
  assert.equal(entropyCalls,6);
  assert.deepEqual(recoverReceipt(archive,permit).bytes,result.bytes);
  assert.throws(()=>recoverReceipt(archive,Buffer.from("other")),/corrispondente/);
  const safe=maskedReceipt(result.receipt);
  assert.equal(safe.results.length,1);
  assert.match(safe.results[0].code,/KM-••••-\d{4}/);
  const html=presentation(safe);
  assert.ok(!html.includes(tickets[0].code) && !html.includes(participantByOrder[orders[0]]));
  assert.match(html,/Schermo intero/);
  assert.match(presentation({...safe,prize:"<bad>"}),/&lt;bad&gt;/);
  const crash=new Map();
  const broken={append(type,value){
    if(crash.has(type)) throw new Error("already claimed");
    if(type==="result") throw new Error("receipt storage unavailable");
    crash.set(type,value);return type;
  }};
  assert.throws(()=>supervise(fixture,broken,deterministic),/unavailable/);
  const priorCalls=entropyCalls;
  assert.throws(()=>supervise(fixture,broken,deterministic),/already claimed/);
  assert.equal(entropyCalls,priorCalls);
});
