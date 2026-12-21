/*
  Regeln für Ratgeber-Artikel aus dem SEO Center (inhalte/ratgeber.json).

  Eine einzige Quelle für zwei Stellen:
  - das SEO Center prüft damit jeden Entwurf, bevor er zur Freigabe kommt,
  - die Website prüft damit beim Bauen noch einmal (lib/ratgeber.ts); ein Verstoß bricht den Build ab,
    dann geht nichts online.

  Reines JavaScript ohne Abhängigkeiten, damit Next.js (TypeScript) und das Center (Node) dieselbe Datei laden.
*/

export const GRENZEN = {
  slug: 80,
  titel: [20, 70],
  beschreibung: [110, 160],
  abschnitte: [3, 10],
  ueberschrift: [5, 90],
  fragen: [3, 8],
  suchwoerter: [1, 8],
  antwort: [80, 320],
};

/* Amtliche Quellen, auf die ein Artikel verweisen darf. Unterdomains sind erlaubt. */
export const QUELLEN_ERLAUBT = [
  "gesetze-im-internet.de",
  "kba.de",
  "bmv.de",
  "bund.de",
  "bundesregierung.de",
  "bundesfinanzministerium.de",
  "zoll.de",
  "europa.eu",
];

/* Was in keinem Text stehen darf. [Muster, Grund] */
export const VERBOTEN = [
  [/€|\bEuro\b|\bEUR\b/i, "Geldbetrag (Preise stehen nur in der Preisliste und erscheinen von selbst auf der Seite)"],
  [/\d\s?%|\bProzent\b/i, "Prozentangabe"],
  [/\bwir\s+sind\s+(?:die\s+|eine\s+|Ihre\s+)?(?:offizielle\s+|amtliche\s+|staatliche\s+)?(?:Behörde|Zulassungsstelle|Zulassungsbehörde|Amt)\b/i, "klingt, als wären wir eine Behörde"],
  [/\b(?:offizielle?|amtliche?|staatliche?)\s+(?:Zulassungsstelle|Zulassungsbehörde|Stelle|Behörde)\s+(?:sind|ist)\s+wir\b|\bunsere?\s+(?:Behörde|Zulassungsstelle|Zulassungsbehörde)\b/i, "klingt, als wären wir eine Behörde"],
  [/\bgarantiert\b|\bGarantie\b|\b100\s?prozentig\b/i, "Garantieversprechen"],
  [/\b(?:günstigste[nr]?|billigste[nr]?|schnellste[nr]?|beste[nr]?)\b|\bNr\.\s?1\b|\bTestsieger\b|\bmarktführend\w*/i, "Werbeaussage ohne Beleg"],
  [/\b\d[\d.]*\+?\s+(?:zufriedene|begeisterte)?\s*(?:Kunden|Kundinnen|Zulassungen|Aufträge|Bewertungen)\b/i, "Zahl über das Unternehmen ohne Beleg"],
  [/\bin\s+(?:nur\s+)?\d+\s+(?:Minuten|Sekunden)\b/i, "Zeitversprechen (steht nur auf den Leistungsseiten mit Bedingungen)"],
  [/DeutscheZulassung|deutschezulassung\.de/i, "früherer Markenname"],
  [/\bStudie\b|\bUmfrage\b|\blaut\s+(?:einer|aktuellen)\s+\w+/i, "Studie oder Umfrage ohne Quelle"],
  [/\{\{|\}\}|\$\{|\bundefined\b|\bNaN\b|\bTODO\b|\bLorem\b/i, "Platzhalter oder Entwurfsrest"],
  [/\bhttps?:\/\/|\bwww\./i, "Adresse im Fließtext (Quellen gehören in die Quellenliste)"],
];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const PFAD = /^\/(?:[a-z0-9-]+\/)*$/;

const text = (v) => typeof v === "string" && v.trim().length > 0;
const laenge = (v, [min, max]) => text(v) && v.trim().length >= min && v.trim().length <= max;

function quelleErlaubt(href) {
  try {
    const u = new URL(href);
    if (u.protocol !== "https:") return false;
    return QUELLEN_ERLAUBT.some((d) => u.hostname === d || u.hostname.endsWith("." + d));
  } catch {
    return false;
  }
}

/* Alle Texte eines Eintrags mit ihrer Stelle, damit Fehlermeldungen sagen, wo es hakt. */
export function texteVon(e) {
  const t = [];
  const add = (wo, v) => text(v) && t.push([wo, v]);
  add("Titel", e.title);
  add("Beschreibung", e.description);
  add("Kurze Antwort", e.antwort);
  (e.sections || []).forEach((s, i) => {
    add(`Abschnitt ${i + 1}, Überschrift`, s?.heading);
    (s?.paragraphs || []).forEach((p, j) => add(`Abschnitt ${i + 1}, Absatz ${j + 1}`, p));
    (s?.list || []).forEach((p, j) => add(`Abschnitt ${i + 1}, Punkt ${j + 1}`, p));
    (s?.links || []).forEach((l, j) => add(`Abschnitt ${i + 1}, Link ${j + 1}`, l?.label));
  });
  (e.faq || []).forEach((f, i) => {
    add(`Frage ${i + 1}`, f?.question);
    add(`Antwort ${i + 1}`, f?.answer);
  });
  return t;
}

/*
  Prüft einen Eintrag. Gibt eine Liste von Problemen zurück (leer = in Ordnung).
  bekannt = { leistungen: [slug], ratgeber: [slug], vergeben: [slug] }
    leistungen: Slugs aus lib/services.ts
    ratgeber:   alle Ratgeber-Slugs (fest und aus der JSON-Datei), für relatedGuides
    vergeben:   Slugs der festen Artikel in lib/ratgeber.ts; ein Entwurf darf keinen davon belegen
*/
export function pruefeRatgeber(e, bekannt = {}) {
  const p = [];
  const leistungen = new Set(bekannt.leistungen || []);
  const ratgeber = new Set(bekannt.ratgeber || []);
  const vergeben = new Set(bekannt.vergeben || []);
  if (!e || typeof e !== "object") return ["kein Eintrag"];

  if (!text(e.slug) || !SLUG.test(e.slug) || e.slug.length > GRENZEN.slug) p.push("Adresse (slug) ungültig");
  else if (vergeben.has(e.slug)) p.push(`Adresse /ratgeber/${e.slug}/ gibt es schon als festen Artikel`);
  if (!laenge(e.title, GRENZEN.titel)) p.push(`Titel muss ${GRENZEN.titel[0]} bis ${GRENZEN.titel[1]} Zeichen haben`);
  if (!laenge(e.description, GRENZEN.beschreibung)) p.push(`Beschreibung muss ${GRENZEN.beschreibung[0]} bis ${GRENZEN.beschreibung[1]} Zeichen haben`);
  if (e.antwort !== undefined && !laenge(e.antwort, GRENZEN.antwort)) p.push(`Kurze Antwort muss ${GRENZEN.antwort[0]} bis ${GRENZEN.antwort[1]} Zeichen haben`);
  if (!DATUM.test(e.datePublished || "")) p.push("Datum der Veröffentlichung fehlt");
  if (!DATUM.test(e.dateModified || "")) p.push("Datum der Änderung fehlt");
  else if (DATUM.test(e.datePublished || "") && e.dateModified < e.datePublished) p.push("Änderung liegt vor der Veröffentlichung");

  const abschnitte = Array.isArray(e.sections) ? e.sections : [];
  if (abschnitte.length < GRENZEN.abschnitte[0] || abschnitte.length > GRENZEN.abschnitte[1]) p.push(`${GRENZEN.abschnitte[0]} bis ${GRENZEN.abschnitte[1]} Abschnitte nötig`);
  abschnitte.forEach((s, i) => {
    if (!laenge(s?.heading, GRENZEN.ueberschrift)) p.push(`Abschnitt ${i + 1}: Überschrift fehlt oder zu lang`);
    if (!Array.isArray(s?.paragraphs) || !s.paragraphs.length || !s.paragraphs.every(text)) p.push(`Abschnitt ${i + 1}: Absätze fehlen`);
    if (s?.list !== undefined && (!Array.isArray(s.list) || !s.list.every(text))) p.push(`Abschnitt ${i + 1}: Aufzählung ungültig`);
    if (s?.links !== undefined && (!Array.isArray(s.links) || !s.links.every((l) => text(l?.label) && PFAD.test(l?.href || "")))) p.push(`Abschnitt ${i + 1}: Links nur auf eigene Seiten, mit / am Ende`);
    for (const k of Object.keys(s || {})) if (!["heading", "paragraphs", "list", "links"].includes(k)) p.push(`Abschnitt ${i + 1}: unbekanntes Feld „${k}“`);
  });

  const fragen = Array.isArray(e.faq) ? e.faq : [];
  if (fragen.length < GRENZEN.fragen[0] || fragen.length > GRENZEN.fragen[1]) p.push(`${GRENZEN.fragen[0]} bis ${GRENZEN.fragen[1]} Fragen nötig`);
  fragen.forEach((f, i) => {
    if (!text(f?.question) || !text(f?.answer)) p.push(`Frage ${i + 1}: Frage oder Antwort fehlt`);
  });

  const rs = Array.isArray(e.relatedServices) ? e.relatedServices : [];
  if (!rs.length) p.push("mindestens eine passende Leistung nötig");
  for (const s of rs) if (!leistungen.has(s)) p.push(`Leistung „${s}“ gibt es nicht`);
  const rg = Array.isArray(e.relatedGuides) ? e.relatedGuides : [];
  for (const g of rg) if (g === e.slug || !ratgeber.has(g)) p.push(`Artikel „${g}“ gibt es nicht`);
  const kw = Array.isArray(e.keywords) ? e.keywords : [];
  if (kw.length < GRENZEN.suchwoerter[0] || kw.length > GRENZEN.suchwoerter[1] || !kw.every(text)) p.push(`${GRENZEN.suchwoerter[0]} bis ${GRENZEN.suchwoerter[1]} Suchwörter nötig`);
  if (e.sources !== undefined) {
    if (!Array.isArray(e.sources)) p.push("Quellen ungültig");
    else for (const q of e.sources) if (!text(q?.label) || !quelleErlaubt(q?.href)) p.push(`Quelle nicht erlaubt: ${q?.href || "ohne Adresse"} (nur amtliche Seiten, https)`);
  }

  for (const [wo, t] of texteVon(e)) {
    for (const [muster, grund] of VERBOTEN) {
      const m = t.match(muster);
      if (m) p.push(`${wo}: ${grund} („${m[0]}“)`);
    }
  }
  return p;
}
