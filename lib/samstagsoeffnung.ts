/**
 * Zulassungsstellen mit Samstagsöffnung – berechnet aus den geprüften
 * Behördendaten (lib/data/zulassungsstellen.json) für den Ratgeber
 * „Zulassungsstelle am Samstag geöffnet“.
 *
 * Die Erkennung ist bewusst konservativ:
 *  - Gezählt wird nur eine Öffnungszeiten-Zeile, die den Samstag ausdrücklich
 *    („Sa“, „Sa.“, „Samstag“, „Samstags“, auch „Erster Samstag im Monat“)
 *    unmittelbar mit einer Uhrzeit-Spanne nennt.
 *  - Nicht gezählt werden „Samstag geschlossen“, Zeilen mit einzelnen
 *    Kalenderdaten („Sa 05.12. und 19.12.“) und Angaben, die nur im
 *    Hinweisfeld stehen.
 *  - Aufgenommen werden nur Stellen, die das Index-Gate erfüllen
 *    (stelleIndexable: offizielle Quellen, Prüfung nicht älter als ein halbes
 *    Jahr). Veralten die Angaben, fallen sie beim nächsten Build heraus.
 *
 * Die Samstagsangabe wird wörtlich aus der Quelle übernommen (ab dem Satzteil
 * mit dem Samstag, Standort vorangestellt), damit Einschränkungen wie „nur mit
 * Termin“ oder „nur am ersten Samstag im Monat“ sichtbar bleiben.
 */
import { stelleIndexable } from "./indexGate";
import { publishedStellen, type Zulassungsstelle } from "./zulassungsstellen";

const VOR = String.raw`(?<![A-Za-zÄÖÜäöüß])`;
const SAMSTAG = String.raw`${VOR}(?:Sa\.?|Samstags?)(?![A-Za-zäöüß])`;
const SONNTAG = String.raw`${VOR}(?:So\.?|Sonntags?)(?![A-Za-zäöüß])`;
/** Uhrzeit-Spanne: „9–12“, „08:30 bis 11:00“, „08.00 Uhr bis 11:00“, „9 - 11“. */
const SPANNE = String.raw`\d{1,2}(?:[:.]\d{2})?\s*(?:Uhr\s*)?(?:–|-|bis)\s*\d{1,2}(?:[:.]\d{2})?`;
const mitZeit = (tag: string) =>
  new RegExp(String.raw`${tag}(?:\s+im\s+Monat)?\s*(?:\([^)]*\))?\s*:?\s*${SPANNE}`);

const SAMSTAG_MIT_ZEIT = mitZeit(SAMSTAG);
const SONNTAG_MIT_ZEIT = mitZeit(SONNTAG);
const WOCHENTAG = new RegExp(String.raw`${VOR}(?:Mo|Di|Mi|Do|Fr|Sa|So)(?![a-zäöüß])|tag\b`);
const KALENDERDATUM = /\b\d{1,2}\.\d{1,2}\./;
/** Trenner vor dem Samstags-Satzteil: Semikolon, Komma oder Doppelpunkt mit Leerzeichen (nicht in „08:00“). */
const TRENNER = /;|,|:(?=\s)/g;

/**
 * Samstagsangabe einer Öffnungszeiten-Zeile, wörtlich aus der Quelle – oder
 * null, wenn die Zeile keine eindeutige Samstagsöffnung mit Uhrzeit nennt.
 */
export function samstagsAngabe(zeile: string): string | null {
  const m = SAMSTAG_MIT_ZEIT.exec(zeile);
  if (!m || KALENDERDATUM.test(zeile) || /geschlossen/i.test(m[0])) return null;
  const davor = zeile.slice(0, m.index);
  const trenner = [...davor.matchAll(TRENNER)].pop();
  if (!trenner || trenner.index === undefined) return zeile.trim();
  const teil = zeile.slice(trenner.index + 1).trim();
  // Standort vor dem ersten Doppelpunkt („Würselen: …“) voranstellen, wenn er keine Zeitangabe ist
  const doppelpunkt = zeile.search(/:(?=\s)/);
  const ort = doppelpunkt > 0 ? zeile.slice(0, doppelpunkt).trim() : "";
  const istOrt = ort !== "" && !/\d/.test(ort) && !WOCHENTAG.test(ort) && doppelpunkt <= trenner.index;
  return istOrt ? `${ort}: ${teil}` : teil;
}

export interface SamstagsStelle {
  stelle: Zulassungsstelle;
  /** Samstagsangaben wie in der Quelle (eine je Standort-Zeile). */
  angaben: string[];
}

/** Alle Stellen mit geprüften, aktuellen Angaben (Grundgesamtheit der Auswertung). */
export const gepruefteStellen: Zulassungsstelle[] = publishedStellen.filter(stelleIndexable);

/** Stellen mit eindeutiger Samstagsöffnung, sortiert nach Bundesland und Ort. */
export const samstagsStellen: SamstagsStelle[] = gepruefteStellen
  .map((stelle) => ({
    stelle,
    angaben: (stelle.oeffnungszeiten?.zeilen ?? [])
      .map(samstagsAngabe)
      .filter((a): a is string => a !== null),
  }))
  .filter((s) => s.angaben.length > 0)
  .sort(
    (a, b) =>
      a.stelle.bundesland.localeCompare(b.stelle.bundesland, "de") ||
      a.stelle.stadt.localeCompare(b.stelle.stadt, "de"),
  );

/** Anzahl geprüfter Stellen, die eine Öffnungszeit am Sonntag nennen. */
export const sonntagsStellenAnzahl: number = gepruefteStellen.filter((stelle) =>
  (stelle.oeffnungszeiten?.zeilen ?? []).some((z) => {
    const m = SONNTAG_MIT_ZEIT.exec(z);
    return m !== null && !/geschlossen/i.test(m[0]);
  }),
).length;

/** Anzahl der Samstags-Stellen, deren Samstagsangabe ausdrücklich einen Termin verlangt. */
export const samstagsMitTermin: number = samstagsStellen.filter((s) =>
  s.angaben.some((a) => /Termin/i.test(a)),
).length;

const datumLang = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Prüfdatum der Samstagsangaben, z. B. „am 3. November 2026“ oder „zwischen … und …“. */
export const samstagsPruefdatum: string = (() => {
  const daten = [...new Set(samstagsStellen.map((s) => s.stelle.geprueftAm))].sort();
  if (daten.length === 0) return "";
  const f = (iso: string) => datumLang.format(new Date(iso));
  return daten.length === 1 ? `am ${f(daten[0])}` : `zwischen dem ${f(daten[0])} und dem ${f(daten[daten.length - 1])}`;
})();
