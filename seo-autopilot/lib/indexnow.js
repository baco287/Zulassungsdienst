'use strict';
// ─── IndexNow: neue und geänderte Seiten an Bing & Co. melden ────────────────
// IndexNow ist ein offenes Protokoll (indexnow.org), über das eine Website Suchmaschinen wie Bing, Yandex,
// Seznam und Naver mitteilt, welche Adressen neu oder geändert sind. Bing ist die Grundlage von Microsoft
// Copilot; Google nimmt nicht teil.
//
// AUS, solange kein Schlüssel hinterlegt ist (Umgebungsvariable INDEXNOW_KEY). Zum Einschalten gehören zwei
// Dinge (siehe docs/SEO-AUTOPILOT.md): die Schlüsseldatei public/<Schlüssel>.txt auf der Website und die
// Actions-Variable INDEXNOW_KEY. Der Schlüssel ist kein Geheimnis – er steht öffentlich im Web-Ordner und
// belegt nur, dass die Meldung von der Website selbst kommt.
//
// Gemeldet werden nur indexierbare Seiten (Status 200, kein noindex), die seit dem letzten Lauf neu sind oder
// sich inhaltlich geändert haben – nie die ganze Website. Ohne Vergleichsbasis wird nichts gemeldet.
const KEY_RE = /^[A-Za-z0-9-]{8,128}$/;
const MAX_URLS = 10000; // Grenze des Protokolls je Meldung

function eingeschaltet(cfg) {
  const k = cfg && cfg.indexnow && cfg.indexnow.key;
  return typeof k === 'string' && KEY_RE.test(k);
}

/** Neue und geänderte indexierbare Seiten dieses Laufs gegenüber der Vergleichsbasis. */
function auswahl(crawl, prev) {
  if (!prev || !prev.pages || !crawl || !crawl.pages) return [];
  const urls = [];
  for (const [url, r] of crawl.pages) {
    if (!r || r.status !== 200 || !r.indexable) continue;
    const vor = prev.pages[url];
    const neu = !vor || vor.status !== 200 || vor.indexable === false;
    if (neu || r.changed) urls.push(url);
  }
  return urls.sort();
}

/**
 * Meldung senden. Rückgabe { gesendet, status } bzw. { gesendet: 0, grund }. Wirft nie – ein Fehler hier
 * darf den Prüflauf nicht abbrechen.
 */
async function sende(urls, cfg, fetchImpl) {
  if (!eingeschaltet(cfg)) return { gesendet: 0, grund: 'aus' };
  if (!urls.length) return { gesendet: 0, grund: 'nichts geändert' };
  const holen = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!holen) return { gesendet: 0, grund: 'kein Netzabruf verfügbar' };
  let host;
  try { host = new URL(cfg.base).host; } catch (_) { return { gesendet: 0, grund: 'Basisadresse ungültig' }; }
  const liste = urls.filter(u => { try { return new URL(u).host === host; } catch (_) { return false; } }).slice(0, MAX_URLS);
  if (!liste.length) return { gesendet: 0, grund: 'nichts geändert' };
  const key = cfg.indexnow.key;
  const body = JSON.stringify({ host, key, keyLocation: `${cfg.base}/${key}.txt`, urlList: liste });
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await holen(cfg.indexnow.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body, signal: ctrl.signal });
    // 200 = angenommen, 202 = angenommen, Schlüsselprüfung steht noch aus
    return r.status === 200 || r.status === 202 ? { gesendet: liste.length, status: r.status } : { gesendet: 0, status: r.status, grund: `Antwort ${r.status}` };
  } catch (e) {
    return { gesendet: 0, grund: e && e.name === 'AbortError' ? 'Zeitüberschreitung' : 'nicht erreichbar' };
  } finally {
    clearTimeout(t); // sonst hält der Zeitgeber den Prozess nach einem Netzfehler 20 s offen
  }
}

module.exports = { eingeschaltet, auswahl, sende, KEY_RE, MAX_URLS };
