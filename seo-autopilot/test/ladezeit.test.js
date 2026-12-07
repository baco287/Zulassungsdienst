'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { auswerten, median, zusammenfassen } = require('../lib/ladezeit');
const regel = require('../lib/rules/ladezeit');
const cfg = require('../config');
const { pruefen, VOLL, TAEGLICH } = require('../bin/autopilot');
const suggest = require('../lib/suggest');
const centerData = require('../lib/center-data');

// Ausschnitt einer Lighthouse-JSON-Ausgabe (nur die gelesenen Felder)
const lhr = (o = {}) => ({
  categories: { performance: { score: o.perf ?? 0.97 }, accessibility: { score: o.a11y ?? 1 }, seo: { score: o.seo ?? 1 }, 'best-practices': { score: 1 } },
  audits: {
    'largest-contentful-paint': { numericValue: o.lcp ?? 2300 }, 'cumulative-layout-shift': { numericValue: o.cls ?? 0 },
    'total-blocking-time': { numericValue: o.tbt ?? 120 }, 'first-contentful-paint': { numericValue: 1100 },
  },
  ...(o.fehler ? { runtimeError: { code: o.fehler } } : {}),
});
const JETZT = '2026-12-07T10:00:00Z';
const seite = (pfad, o = {}) => zusammenfassen(pfad, [auswerten(lhr(o)), auswerten(lhr(o)), auswerten(lhr(o))]);
const messung = (seiten, o = {}) => ({ gemessenAm: o.am || '2026-12-07T08:00:00Z', base: o.base || cfg.base, strategie: 'mobil', seiten });
const ctx = (ladezeit) => ({ cfg, ladezeit, jetzt: JETZT });

test('Lighthouse-Ergebnis: Bewertungen in Punkten, Zeiten in ms, Fehlercode', () => {
  const m = auswerten(lhr());
  assert.deepStrictEqual([m.performance, m.barrierefreiheit, m.seo, m.bestPractices], [97, 100, 100, 100]);
  assert.deepStrictEqual([m.lcpMs, m.cls, m.tbtMs, m.fcpMs, m.fehler], [2300, 0, 120, 1100, null]);
  assert.strictEqual(auswerten(lhr({ fehler: 'NO_FCP' })).fehler, 'NO_FCP');
  assert.strictEqual(auswerten({}).performance, null);
});

test('Median über die Messungen; fehlgeschlagene Messungen zählen nicht', () => {
  assert.strictEqual(median([3, 1, 2]), 2); assert.strictEqual(median([4, 1, 2, 3]), 2.5); assert.strictEqual(median([null]), null);
  const e = zusammenfassen('/', [auswerten(lhr({ lcp: 2000 })), auswerten(lhr({ lcp: 9000 })), auswerten(lhr({ lcp: 2200 })), { fehler: 'exit 1' }]);
  assert.strictEqual(e.laeufe, 3); assert.strictEqual(e.fehlgeschlagen, 1); assert.strictEqual(e.lcpMs, 2200); // Ausreißer 9 s fällt nicht ins Gewicht
});

test('Gute Messung: keine Befunde, Regeln gelten als geprüft', () => {
  const c = ctx(messung([seite('/'), seite('/auftrag/', { perf: 1, lcp: 1000 })]));
  assert.deepStrictEqual(regel.run(c), []);
  assert.deepStrictEqual(regel.geprueft(c), regel.rules);
});

test('Grenzwerte: LCP/CLS nach Google, Schweregrad steigt bei „schlecht“', () => {
  const by = r => Object.fromEntries(regel.run(ctx(messung([seite('/x/', r)]))).map(f => [f.rule, f]));
  assert.strictEqual(by({ lcp: 2600 })['ladezeit-lcp'].severity, 'mittel');
  assert.strictEqual(by({ lcp: 4100 })['ladezeit-lcp'].severity, 'hoch');
  assert.strictEqual(by({ lcp: 2500 })['ladezeit-lcp'], undefined); // genau 2,5 s ist noch gut
  assert.strictEqual(by({ cls: 0.15 })['ladezeit-cls'].severity, 'mittel');
  assert.strictEqual(by({ cls: 0.3 })['ladezeit-cls'].severity, 'hoch');
  assert.strictEqual(by({ tbt: 300 })['ladezeit-tbt'].severity, 'niedrig');
  assert.strictEqual(by({ tbt: 700 })['ladezeit-tbt'].severity, 'mittel');
  assert.strictEqual(by({ perf: 0.85 })['ladezeit-leistung'].severity, 'niedrig');
  assert.strictEqual(by({ perf: 0.4 })['ladezeit-leistung'].severity, 'hoch');
  assert.strictEqual(by({ a11y: 0.85 })['ladezeit-barrierefreiheit'].severity, 'mittel');
  assert.strictEqual(by({ seo: 0.8 })['ladezeit-seo'].severity, 'mittel');
  const f = by({ lcp: 3000 })['ladezeit-lcp'];
  assert.strictEqual(f.url, cfg.base.replace(/\/+$/, '') + '/x/'); assert.match(f.title, /3,0 s/); assert.match(f.detail, /Median aus 3 Messungen/);
});

test('Ohne frische, vollständige Messung prüft das Modul nichts und schließt keine Punkte', () => {
  assert.deepStrictEqual(regel.geprueft(ctx(null)), []);
  assert.deepStrictEqual(regel.run(ctx(null)), []);
  const alt = messung([seite('/', { lcp: 5000 })], { am: '2026-12-01T08:00:00Z' }); // älter als 3 Tage
  assert.deepStrictEqual(regel.run(ctx(alt)), []); assert.deepStrictEqual(regel.geprueft(ctx(alt)), []);
  const fremd = messung([seite('/', { lcp: 5000 })], { base: 'https://example.org' });
  assert.deepStrictEqual(regel.geprueft(ctx(fremd)), []);
  const teil = messung([seite('/'), zusammenfassen('/auftrag/', [{ fehler: 'exit 1' }])]);
  assert.deepStrictEqual(regel.geprueft(ctx(teil)), [], 'eine nicht messbare Seite: nichts gilt als behoben');
  assert.deepStrictEqual(regel.run(ctx(teil)), []);
});

test('Einbindung: nur im Wochen-/Monatslauf, nur live prüfbar, eigene Gruppe im SEO Center', () => {
  assert.ok(VOLL.includes('ladezeit')); assert.ok(!TAEGLICH.includes('ladezeit'));
  const lauf = pruefen(['ladezeit'], ctx(messung([seite('/', { lcp: 3000 })])));
  assert.deepStrictEqual(lauf.defekt, []); assert.strictEqual(lauf.findings.length, 1); assert.ok(lauf.scope.includes('ladezeit-lcp'));
  const ohne = pruefen(['ladezeit'], ctx(null));
  assert.ok(!ohne.scope.includes('ladezeit-lcp'), 'ohne Messung keine Regel im Prüfumfang');
  for (const r of regel.rules) { assert.ok(suggest.NUR_LIVE.includes(r), r); assert.strictEqual(suggest.sourceFor('/', r).live, true, r); }
  const g = centerData.loadRuleGroups(require('path').join(__dirname, '..', 'lib', 'rules'));
  assert.deepStrictEqual(g.ruleGroups.ladezeit, regel.rules);
});
