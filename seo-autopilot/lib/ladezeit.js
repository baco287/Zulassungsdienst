'use strict';
// ─── Ladezeit-Messung mit Lighthouse (wöchentlich) ───────────────────────────
// Misst ausgewählte Live-Seiten so, wie es PageSpeed Insights tut: Lighthouse mit Mobil-Emulation (gedrosseltes
// Netz und gedrosselte CPU). PageSpeed Insights selbst braucht für regelmäßige Abfragen einen eigenen API-Schlüssel
// (Google-Cloud-Projekt); Lighthouse ist dieselbe Messsoftware und läuft ohne Konto.
// - Jede Seite wird `laeufe`-mal gemessen; gespeichert wird je Kennzahl der Median (eine einzelne Messung schwankt).
// - Ergebnis: data/ladezeit.json – liest das Regelmodul lib/rules/ladezeit.js im Wochen- und Monatslauf.
// - Liest nur von der Live-Seite, ändert nichts. Im Log stehen nur Pfade und Zahlen.
const { spawnSync } = require('child_process');

/** Kennzahlen aus einem Lighthouse-Ergebnis (JSON-Ausgabe der CLI). Fehlende Werte bleiben null. */
function auswerten(lhr) {
  const kat = (lhr && lhr.categories) || {}; const au = (lhr && lhr.audits) || {};
  const score = k => (kat[k] && typeof kat[k].score === 'number' ? Math.round(kat[k].score * 100) : null);
  const wert = k => (au[k] && typeof au[k].numericValue === 'number' ? au[k].numericValue : null);
  return {
    performance: score('performance'), barrierefreiheit: score('accessibility'), seo: score('seo'), bestPractices: score('best-practices'),
    lcpMs: wert('largest-contentful-paint'), cls: wert('cumulative-layout-shift'), tbtMs: wert('total-blocking-time'), fcpMs: wert('first-contentful-paint'),
    fehler: lhr && lhr.runtimeError && lhr.runtimeError.code ? String(lhr.runtimeError.code) : null,
  };
}

function median(werte) {
  const w = werte.filter(x => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
  if (!w.length) return null;
  const m = Math.floor(w.length / 2);
  return w.length % 2 ? w[m] : (w[m - 1] + w[m]) / 2;
}

/** Mehrere Messungen einer Seite zu einem Eintrag zusammenfassen (Median je Kennzahl). */
function zusammenfassen(pfad, messungen) {
  const ok = messungen.filter(m => m && !m.fehler && m.performance !== null);
  const out = { pfad, laeufe: ok.length, fehlgeschlagen: messungen.length - ok.length };
  for (const k of ['performance', 'barrierefreiheit', 'seo', 'bestPractices', 'lcpMs', 'cls', 'tbtMs', 'fcpMs']) out[k] = median(ok.map(m => m[k]));
  return out;
}

/** Aufruf der Lighthouse-CLI. LIGHTHOUSE_BIN zeigt auf eine lokale Installation, sonst `npx` mit fester Version. */
function befehl(cfg) {
  const bin = process.env.LIGHTHOUSE_BIN;
  return bin ? { cmd: bin, vorne: [] } : { cmd: 'npx', vorne: ['--yes', cfg.ladezeit.lighthouse] };
}

function einmalMessen(url, cfg) {
  const { cmd, vorne } = befehl(cfg);
  const args = [...vorne, url, '--quiet', '--output=json', '--output-path=stdout',
    '--only-categories=performance,accessibility,seo,best-practices', '--chrome-flags=--headless=new --no-sandbox --disable-gpu'];
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: cfg.ladezeit.timeoutMs });
  if (r.error) return { fehler: r.error.code || r.error.name };
  if (r.status !== 0) return { fehler: 'exit ' + r.status };
  try { return auswerten(JSON.parse(r.stdout)); } catch (_) { return { fehler: 'ausgabe-unlesbar' }; }
}

/** Alle konfigurierten Seiten messen. `log` bekommt nur Pfade und Zahlen. */
function messen(cfg, log = () => {}) {
  const base = String(cfg.base).replace(/\/+$/, '');
  const { seiten, laeufe } = cfg.ladezeit;
  const ergebnis = { gemessenAm: new Date().toISOString(), base, werkzeug: process.env.LIGHTHOUSE_BIN ? 'lighthouse (lokal)' : cfg.ladezeit.lighthouse, strategie: 'mobil', seiten: [] };
  for (const pfad of seiten) {
    const messungen = [];
    for (let i = 0; i < laeufe; i++) messungen.push(einmalMessen(base + pfad, cfg));
    const e = zusammenfassen(pfad, messungen);
    ergebnis.seiten.push(e);
    log(`Ladezeit ${pfad}: ${e.laeufe}/${laeufe} Messungen · Leistung ${e.performance ?? '–'} · LCP ${e.lcpMs === null ? '–' : (e.lcpMs / 1000).toFixed(1) + ' s'} · CLS ${e.cls === null ? '–' : e.cls.toFixed(2)}`);
  }
  return ergebnis;
}

module.exports = { auswerten, median, zusammenfassen, messen };
