const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { Module } = require('node:module');
const ts = require('typescript');

const filename = require.resolve('../app/config/mesagne.ts');
const eventModule = new Module(filename, module);
eventModule._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { mesagne, mesagneCampaign, mesagneDay, mesagneTime, mesagneDirections, mesagneRemaining } = eventModule.exports;

test('Mesagne opens at 10:30 in Europe/Rome and shows running status at the opening instant', () => {
  const opening = Date.parse('2026-12-12T09:30:00Z');
  assert.equal(Date.parse(mesagne.startsAt), opening);
  assert.equal(mesagne.timeZone, 'Europe/Rome');
  assert.equal(mesagneDay, 'sabato 12 dicembre 2026');
  assert.equal(mesagneTime, '10:30');
  assert.deepEqual(mesagneRemaining(opening - 90061000), { active: false, days: 1, hours: 1, minutes: 1, seconds: 1 });
  assert.equal(mesagneRemaining(opening - 1).seconds, 1);
  assert.equal(mesagneRemaining(opening).active, true);
  assert.equal(mesagneRemaining(opening + 60000).active, true);
});

test('Campaign links keep attribution and directions use the confirmed venue address', () => {
  const query = new URLSearchParams('utm_source=ig&utm_campaign=mesagne+opening&utm_id=42&fbclid=example&test_session=discard');
  assert.equal(mesagneCampaign(query).toString(), 'utm_source=ig&utm_campaign=mesagne+opening&utm_id=42&fbclid=example');
  const directions = new URL(mesagneDirections);
  assert.equal(directions.pathname, '/maps/dir/');
  assert.equal(directions.searchParams.get('api'), '1');
  assert.equal(directions.searchParams.get('destination'), 'Via Tito Speri 4, Mesagne (BR), Italia');
  assert.equal(mesagne.raffle.confirmed, false);
  assert.equal(mesagne.raffle.approvedRulesUrl, null);
});

test('A directions click requires consent and sends a custom Meta event, never Purchase', () => {
  const calls = [];
  const window = { __kmConsentChoice: 'reject' };
  const features = {
    '@/app/lib/ga': { gaEvent: (...args) => calls.push(['ga', ...args]) },
    '@/app/lib/attribution': { getAttributionParams: () => ({ utm_campaign: 'mesagne' }) },
    '@/app/lib/tracking/loaders': { queueMetaEvent: (...args) => calls.push(['meta', ...args]) },
    '@/app/config/tracking': { TRACKING_IDS: { META: 'test-pixel' } },
  };
  const tracking = ts.transpileModule(fs.readFileSync(require.resolve('../app/lib/tracking/index.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  new Function('require', 'exports', 'window', tracking)(name => features[name], exports, window);

  exports.trackMesagneDirections('mobile');
  assert.deepEqual(calls, []);
  window.__kmConsentChoice = 'accept';
  exports.trackMesagneDirections('mobile');
  assert.deepEqual(calls, [
    ['ga', 'event_directions_click', { event_name: 'mesagne', placement: 'mobile' }],
    ['meta', 'EventDirectionsClick', { utm_campaign: 'mesagne', event_name: 'mesagne', placement: 'mobile' }, false],
  ]);
});
