/**
 * Suche nach dem Zulassungsbezirk: Stadt, Landkreis, Standort der Behörde oder
 * direkt das Kürzel. Läuft im Browser über die verdichtete Liste aus
 * /kennzeichen-daten/bezirke.json.
 *
 * Bewusst ohne Raten: Gefunden wird nur, was in den geprüften Daten steht. Kennt
 * die Liste einen kleinen Ort nicht, hilft der Landkreis oder das Kürzel weiter –
 * das sagt die Oberfläche dann auch so.
 */
import type { Bezirk } from "./typen";

export function norm(s: string): string {
  return s
    .toLocaleLowerCase("de-DE")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Verwaltungszusätze, die Menschen beim Suchen weglassen. */
const ohneZusatz = (s: string) =>
  s.replace(/^(landkreis|kreis|stadt|region|landeshauptstadt|hansestadt|staedteregion|regionalverband) /, "").trim();

/** Der Ortsname ohne Klammer- und Lagezusatz: „Frankfurt am Main“, „Kempten (Allgäu)“ → frankfurt, kempten. */
export const stamm = (roh: string) =>
  ohneZusatz(norm(roh.replace(/\s*\(.*?\)/g, ""))).replace(/ (am|an der|an dem|im|in der|in|ob der|a d|bei|vor der) .*$/, "").trim();

const IST_KREIS = /^(landkreis|kreis|region|staedteregion|regionalverband) /;

/** Große Städte zuerst, wenn ein Name mehrdeutig ist („Frankfurt“). */
const GROSSSTAEDTE = new Set([
  "berlin", "hamburg", "muenchen", "koeln", "frankfurt", "stuttgart", "duesseldorf", "leipzig", "dortmund", "essen",
  "bremen", "dresden", "hannover", "nuernberg", "duisburg", "bochum", "wuppertal", "bielefeld", "bonn", "muenster",
]);

export interface Treffer {
  bezirk: Bezirk;
  /** Wodurch der Bezirk gefunden wurde, wenn es nicht der Name selbst war (z. B. ein Standort). */
  ueber: string | null;
  /** Gesuchtes Kürzel, wenn über ein Kürzel gefunden – dann gilt dieses statt des ersten des Bezirks. */
  code: string | null;
  rang: number;
  /** true, wenn der Bezirk nur über die Tippfehler-Toleranz gefunden wurde („Meinten Sie …?“). */
  unscharf?: boolean;
}

interface Eintrag {
  bezirk: Bezirk;
  name: string;
  kurz: string;
  stamm: string;
  kreis: boolean;
  orte: { roh: string; n: string }[];
  kuerzel: { code: string; n: string; name: string }[];
  plz: string[];
}

const index = new WeakMap<Bezirk[], Eintrag[]>();

function baue(liste: Bezirk[]): Eintrag[] {
  let e = index.get(liste);
  if (!e) {
    e = liste.map((b) => ({
      bezirk: b,
      name: norm(b.name),
      kurz: ohneZusatz(norm(b.name)),
      stamm: stamm(b.name),
      kreis: IST_KREIS.test(norm(b.name)),
      orte: b.orte.map((o) => ({ roh: o, n: ohneZusatz(norm(o)) })),
      kuerzel: b.kuerzel.map((k) => ({ code: k.code, n: norm(k.code), name: norm(k.name) })),
      plz: b.plz ?? [],
    }));
    index.set(liste, e);
  }
  return e;
}

/**
 * Abstand zweier Wörter (Einfügen, Löschen, Ersetzen, Nachbarn vertauscht), abgebrochen,
 * sobald er über `max` liegt. Für die Tippfehler-Toleranz der Suche.
 */
export function abstand(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let vorvor: number[] = [];
  let vor = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const zeile = [i];
    let klein = i;
    for (let j = 1; j <= b.length; j++) {
      const kosten = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(vor[j] + 1, zeile[j - 1] + 1, vor[j - 1] + kosten);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, vorvor[j - 2] + 1);
      zeile.push(d);
      if (d < klein) klein = d;
    }
    if (klein > max) return max + 1;
    vorvor = vor;
    vor = zeile;
  }
  return vor[b.length];
}

/** Bei gleichem Rang: große Stadt vor kleiner, Stadt vor Landkreis. */
const vorzug = (e: Eintrag) => (GROSSSTAEDTE.has(e.bezirk.slug) ? 2 : 0) + (e.kreis ? 0 : 1);

/**
 * Tippfehler-Toleranz: greift nur, wenn die genaue Suche nichts findet. Verglichen wird mit
 * Ortsnamen, Standorten und Kürzel-Namen; erlaubt sind ein Fehler (bis 5 Zeichen) bzw. zwei.
 * Während des Tippens zählt auch der Wortanfang („Münhc“ → München), dann mit höchstens einem Fehler.
 */
function sucheUnscharf(eintraege: Eintrag[], qKurz: string): Treffer[] {
  if (qKurz.length < 4 || /\d/.test(qKurz)) return [];
  const max = qKurz.length <= 5 ? 1 : 2;
  const treffer: (Treffer & { fehler: number })[] = [];
  for (const e of eintraege) {
    let best = max + 1;
    let ueber: string | null = null;
    let code: string | null = null;
    const pruefe = (kandidat: string, quelle: string | null, kuerzel: string | null) => {
      if (kandidat.length < 3) return;
      let d = abstand(qKurz, kandidat, max);
      if (d > max && qKurz.length >= 5 && kandidat.length > qKurz.length) {
        // Wortanfang: ein halber Punkt Abzug, damit ganze Namen vor Anfängen stehen.
        const anfang = abstand(qKurz, kandidat.slice(0, qKurz.length), 1);
        if (anfang <= 1) d = anfang + 0.5;
      }
      if (d < best) {
        best = d;
        ueber = quelle;
        code = kuerzel;
      }
    };
    pruefe(e.kurz, null, null);
    if (e.stamm !== e.kurz) pruefe(e.stamm, null, null);
    for (const o of e.orte) pruefe(o.n, o.roh, null);
    for (const k of e.kuerzel) pruefe(k.name, `Kürzel ${k.code}`, k.code);
    if (best <= max) {
      treffer.push({ bezirk: e.bezirk, ueber: ueber && norm(ueber) !== e.name ? ueber : null, code, rang: 40 - best * 8 + vorzug(e) / 10, unscharf: true, fehler: best });
    }
  }
  // Nur die nächstliegenden Namen: Passt „Munchen“ mit einem Fehler zu München, bleibt „Buchen“ (zwei Fehler) weg.
  const naechster = Math.min(...treffer.map((t) => t.fehler));
  return treffer
    .filter((t) => t.fehler <= naechster + 0.5)
    .map((t): Treffer => ({ bezirk: t.bezirk, ueber: t.ueber, code: t.code, rang: t.rang, unscharf: true }));
}

/** Bis zu `limit` Bezirke zur Eingabe, beste zuerst. */
export function sucheBezirk(liste: Bezirk[], eingabe: string, limit = 8): Treffer[] {
  const q = norm(eingabe);
  if (q.length === 0) return [];
  const qKurz = ohneZusatz(q);
  const alsKuerzel = eingabe.trim().toLocaleUpperCase("de-DE");
  let treffer: Treffer[] = [];
  const eintraege = baue(liste);

  // Fünf Ziffern: Postleitzahl eines Behördenstandorts. Das ist nicht der Zuständigkeitsbereich –
  // die Oberfläche sagt das dazu.
  if (/^\d{5}$/.test(q)) {
    return eintraege
      .filter((e) => e.plz.includes(q))
      .map((e) => ({ bezirk: e.bezirk, ueber: `Standort in ${q}`, code: null, rang: 78 + vorzug(e) / 10 }))
      .sort((a, b) => b.rang - a.rang || a.bezirk.name.localeCompare(b.bezirk.name, "de"))
      .slice(0, limit);
  }

  for (const e of eintraege) {
    let rang = 0;
    let ueber: string | null = null;
    let gefundenesKuerzel: string | null = null;

    const code = e.kuerzel.find((k) => k.code === alsKuerzel);
    if (code) {
      rang = 100;
      ueber = `Kürzel ${code.code}`;
      gefundenesKuerzel = code.code;
    }
    if (e.name === q) rang = Math.max(rang, 97);
    else if (e.kurz === qKurz || e.stamm === qKurz) rang = Math.max(rang, 95);
    else if (qKurz.length >= 2 && (e.kurz.startsWith(qKurz) || e.name.startsWith(q))) rang = Math.max(rang, 80 - Math.min(20, e.kurz.length - qKurz.length));
    else if (qKurz.length >= 3 && e.kurz.split(" ").some((w) => w.startsWith(qKurz))) rang = Math.max(rang, 55);

    if (rang < 70 && qKurz.length >= 3) {
      const ort = e.orte.find((o) => o.n === qKurz) ?? e.orte.find((o) => o.n.startsWith(qKurz));
      if (ort) {
        const r = ort.n === qKurz ? 75 : 50;
        if (r > rang) {
          rang = r;
          ueber = ort.roh;
        }
      }
      const k = e.kuerzel.find((x) => x.name === qKurz) ?? e.kuerzel.find((x) => x.name.startsWith(qKurz));
      if (k) {
        const r = k.name === qKurz ? 72 : 48;
        if (r > rang) {
          rang = r;
          ueber = `Kürzel ${k.code}`;
          gefundenesKuerzel = k.code;
        }
      }
    }
    if (rang > 0) {
      treffer.push({ bezirk: e.bezirk, ueber: ueber && norm(ueber) !== e.name ? ueber : null, code: gefundenesKuerzel, rang: rang + vorzug(e) / 10 });
    }
  }

  if (treffer.length === 0) treffer = sucheUnscharf(eintraege, qKurz);

  return treffer.sort((a, b) => b.rang - a.rang || a.bezirk.name.localeCompare(b.bezirk.name, "de")).slice(0, limit);
}

/**
 * Eindeutiger Treffer für einen Einstieg von außen (#ort=…): nur wenn genau ein Bezirk
 * zum Namen passt. „Frankfurt“ oder „Offenbach“ (Stadt und Kreis) bleiben eine Auswahl.
 */
export function eindeutig(liste: Bezirk[], eingabe: string): Treffer | null {
  const t = sucheBezirk(liste, eingabe, 3);
  if (t.length === 0) return null;
  if (t.length === 1) return t[0].rang >= 70 ? t[0] : null;
  // Genau der Name (München, nicht Landkreis München) oder als einziger der Ortsname.
  if (t[0].rang >= 97 && t[1].rang < 97) return t[0];
  return t[0].rang >= 95 && t[1].rang < 95 ? t[0] : null;
}

/**
 * Wörter, die Menschen einer Behördensuche voranstellen („Zulassungsstelle Bremen“,
 * „Straßenverkehrsamt Dortmund Termin“, „Auto anmelden Hamburg“). Sie stehen in keinem Ortsnamen
 * als eigenes Wort und werden für die Suche nach der Zulassungsstelle entfernt.
 */
const FUELLWOERTER = new Set([
  "zulassungsstelle", "zulassungsstellen", "kfz", "zulassungsbehoerde", "zulassung", "zulassungsdienst", "zulassungsamt",
  "strassenverkehrsamt", "verkehrsamt", "buergerbuero", "buergeramt", "buergerservice", "buergerservicecenter", "amt",
  "auto", "fahrzeug", "motorrad", "anmelden", "ummelden", "abmelden", "zulassen", "termin", "termine", "oeffnungszeiten",
  "online", "adresse", "telefon", "telefonnummer", "naehe", "meiner",
]);

/** Die Eingabe ohne Füllwörter – leer, wenn nichts Ortsbezogenes übrig bleibt. */
export function ohneFuellwoerter(eingabe: string): string {
  return norm(eingabe)
    .split(" ")
    .filter((w) => w && !FUELLWOERTER.has(w))
    .join(" ");
}

/**
 * Suche nach der Zulassungsstelle für den Finder („Wo möchten Sie Ihr Fahrzeug zulassen?“):
 * wie `sucheBezirk`, versteht aber auch ganze Suchanfragen. Erst zählt die Eingabe, wie sie ist;
 * findet sie nichts Genaues, wird ohne Füllwörter gesucht.
 */
export function sucheStelle(liste: Bezirk[], eingabe: string, limit = 8): Treffer[] {
  const direkt = sucheBezirk(liste, eingabe, limit);
  if (direkt.length > 0 && !direkt[0].unscharf) return direkt;
  const kern = ohneFuellwoerter(eingabe);
  if (!kern || kern === norm(eingabe)) return direkt;
  const bereinigt = sucheBezirk(liste, kern, limit);
  return bereinigt.length > 0 ? bereinigt : direkt;
}

/** Gleichnamige Nachbarn: zu „München“ der Landkreis München, zu „Hannover“ die Region Hannover. */
export function gleichnamige(liste: Bezirk[], bezirk: Bezirk): Bezirk[] {
  const s = stamm(bezirk.name);
  return liste.filter((b) => b.slug !== bezirk.slug && stamm(b.name) === s);
}

export function findeBezirk(liste: Bezirk[], slug: string): Bezirk | undefined {
  return liste.find((b) => b.slug === slug);
}

/** Erster Bezirk, der ein Kürzel ausgibt (für Einstiege von den Kennzeichenseiten). */
export function bezirkZuKuerzel(liste: Bezirk[], code: string): Bezirk | undefined {
  const c = code.toLocaleUpperCase("de-DE");
  return liste.find((b) => b.kuerzel[0]?.code === c) ?? liste.find((b) => b.kuerzel.some((k) => k.code === c));
}
