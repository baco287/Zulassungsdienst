'use strict';
// ─── Ladezeit und Seitenqualität (wöchentlich, aus data/ladezeit.json) ───────
// Bewertet die Lighthouse-Messung (lib/ladezeit.js, Befehl `autopilot.js ladezeit`) nach den Grenzwerten, die
// Google für „gut“ ansetzt: LCP ≤ 2,5 s, CLS ≤ 0,1; dazu die Blockierzeit (TBT) als Laborwert für die Reaktionszeit
// sowie die Lighthouse-Bewertungen für Leistung, Barrierefreiheit und SEO.
// Ohne frische Messung (fehlt, älter als cfg.ladezeit.maxAlterTage, andere Domain) prüft das Modul nichts – offene
// Punkte bleiben dann unverändert, statt fälschlich als behoben zu gelten (siehe geprueft()).
const gruppe = 'Ladezeit';
const RULES = ['ladezeit-lcp', 'ladezeit-cls', 'ladezeit-tbt', 'ladezeit-leistung', 'ladezeit-barrierefreiheit', 'ladezeit-seo'];
const labels = {
  'ladezeit-lcp': 'Hauptinhalt lädt langsam (LCP)', 'ladezeit-cls': 'Layout springt beim Laden (CLS)', 'ladezeit-tbt': 'Seite reagiert verzögert (TBT)',
  'ladezeit-leistung': 'Niedrige Leistungsbewertung', 'ladezeit-barrierefreiheit': 'Mängel bei der Barrierefreiheit', 'ladezeit-seo': 'Lighthouse-SEO-Prüfung nicht bestanden',
};
const F = (rule, severity, o) => ({ rule, severity, approval: 'auto', ...o });
const sek = ms => (ms / 1000).toFixed(1).replace('.', ',') + ' s';

/** Messung, wenn sie frisch ist und zur geprüften Domain gehört – sonst null. */
function frisch(ctx) {
  const d = ctx && ctx.ladezeit; const cfg = ctx && ctx.cfg;
  if (!d || !Array.isArray(d.seiten) || !cfg || !cfg.ladezeit) return null;
  const t = Date.parse(d.gemessenAm || ''); const jetzt = ctx.jetzt ? Date.parse(ctx.jetzt) : Date.now();
  if (!Number.isFinite(t) || jetzt - t > cfg.ladezeit.maxAlterTage * 86400e3) return null;
  if (String(d.base || '').replace(/\/+$/, '') !== String(cfg.base).replace(/\/+$/, '')) return null;
  return d;
}

function run(ctx) {
  const d = frisch(ctx); if (!d) return [];
  const g = ctx.cfg.ladezeit.grenzen; const base = String(ctx.cfg.base).replace(/\/+$/, ''); const out = [];
  for (const s of d.seiten) {
    if (!s || !s.laeufe) continue; // keine gültige Messung: nichts behaupten
    const url = base + s.pfad; const wo = `${s.pfad} (Mobil, Median aus ${s.laeufe} Messungen)`;
    if (s.lcpMs !== null && s.lcpMs > g.lcpMs) out.push(F('ladezeit-lcp', s.lcpMs > g.lcpMsSchlecht ? 'hoch' : 'mittel', { url, key: 'lcp', title: `Hauptinhalt lädt langsam: ${sek(s.lcpMs)} auf ${s.pfad}`,
      detail: `Largest Contentful Paint ${sek(s.lcpMs)} – Google wertet bis ${sek(g.lcpMs)} als gut. ${wo}`,
      suggestion: 'Größtes Element oben auf der Seite (Bild, Überschrift) früher laden: Bild verkleinern/vorladen, blockierende Skripte und Schriften reduzieren.' }));
    if (s.cls !== null && s.cls > g.cls) out.push(F('ladezeit-cls', s.cls > g.clsSchlecht ? 'hoch' : 'mittel', { url, key: 'cls', title: `Layout springt beim Laden (CLS ${s.cls.toFixed(2).replace('.', ',')}) auf ${s.pfad}`,
      detail: `Cumulative Layout Shift ${s.cls.toFixed(3).replace('.', ',')} – Google wertet bis ${String(g.cls).replace('.', ',')} als gut. ${wo}`,
      suggestion: 'Feste Breite/Höhe für Bilder und eingebettete Elemente setzen; nachgeladene Banner nicht über den Inhalt schieben.' }));
    if (s.tbtMs !== null && s.tbtMs > g.tbtMs) out.push(F('ladezeit-tbt', s.tbtMs > g.tbtMsSchlecht ? 'mittel' : 'niedrig', { url, key: 'tbt', title: `Seite reagiert verzögert (Blockierzeit ${Math.round(s.tbtMs)} ms) auf ${s.pfad}`,
      detail: `Total Blocking Time ${Math.round(s.tbtMs)} ms (gut: bis ${g.tbtMs} ms). Laborwert für die Reaktionszeit auf Eingaben. ${wo}`,
      suggestion: 'JavaScript auf dieser Seite reduzieren oder später laden (große Komponenten erst bei Bedarf).' }));
    if (s.performance !== null && s.performance < g.leistung) out.push(F('ladezeit-leistung', s.performance < g.leistungSchlecht ? 'hoch' : 'niedrig', { url, key: 'leistung', title: `Leistungsbewertung ${s.performance}/100 auf ${s.pfad}`,
      detail: `Lighthouse-Leistung ${s.performance} von 100 (Ziel: mindestens ${g.leistung}). ${wo}`,
      suggestion: 'Seite in PageSpeed Insights oder Chrome (Lighthouse) öffnen und die größten Einsparungen umsetzen.' }));
    if (s.barrierefreiheit !== null && s.barrierefreiheit < g.barrierefreiheit) out.push(F('ladezeit-barrierefreiheit', 'mittel', { url, key: 'a11y', title: `Barrierefreiheit ${s.barrierefreiheit}/100 auf ${s.pfad}`,
      detail: `Lighthouse-Barrierefreiheit ${s.barrierefreiheit} von 100 (Ziel: mindestens ${g.barrierefreiheit}). ${wo}`,
      suggestion: 'Kontraste, Beschriftungen von Schaltflächen und Formularfeldern sowie Alternativtexte prüfen (Lighthouse zeigt die einzelnen Stellen).' }));
    if (s.seo !== null && s.seo < g.seo) out.push(F('ladezeit-seo', 'mittel', { url, key: 'seo', title: `Lighthouse-SEO ${s.seo}/100 auf ${s.pfad}`,
      detail: `Lighthouse-SEO ${s.seo} von 100 (Ziel: ${g.seo}). ${wo}`,
      suggestion: 'Die nicht bestandenen SEO-Prüfungen in Lighthouse ansehen (z. B. Linktexte, Tippflächen, Meta-Angaben).' }));
  }
  return out;
}

/**
 * Nur mit frischer, vollständiger Messung gelten die Regeln als geprüft. Ist eine Seite gar nicht messbar gewesen,
 * schließt dieser Lauf keine offenen Ladezeit-Punkte (sonst gälte ein Punkt dieser Seite fälschlich als behoben).
 */
function geprueft(ctx) { const d = frisch(ctx); return d && d.seiten.length && d.seiten.every(s => s && s.laeufe > 0) ? RULES : []; }

module.exports = { run, rules: RULES, labels, gruppe, geprueft, frisch };
