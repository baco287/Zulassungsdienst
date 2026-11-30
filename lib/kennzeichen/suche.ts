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
  behoerde: string;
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
      behoerde: norm(b.behoerde ?? ""),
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

const sortiert = (treffer: Treffer[], limit: number) =>
  treffer.sort((x, y) => y.rang - x.rang || x.bezirk.name.localeCompare(y.bezirk.name, "de")).slice(0, limit);

/**
 * Genaue Treffer: Kürzel, Name, Wortanfang, Standort, Kürzel-Name.
 *  - `finder`: zusätzlich Namensteile ab fünf Zeichen („Allgäu“ → Oberallgäu, Ostallgäu).
 *  - `ohneKuerzel`: die Eingabe nicht als Kürzel deuten (Rest einer Suchanfrage wie „Auto a“).
 */
function genau(eintraege: Eintrag[], eingabe: string, opt: { finder?: boolean; ohneKuerzel?: boolean } = {}): Treffer[] {
  const q = norm(eingabe);
  if (q.length === 0) return [];
  const qKurz = ohneZusatz(q);
  const alsKuerzel = eingabe.trim().toLocaleUpperCase("de-DE");
  const treffer: Treffer[] = [];

  for (const e of eintraege) {
    let rang = 0;
    let ueber: string | null = null;
    let gefundenesKuerzel: string | null = null;

    const code = opt.ohneKuerzel ? undefined : e.kuerzel.find((k) => k.code === alsKuerzel);
    if (code) {
      rang = 100;
      ueber = `Kürzel ${code.code}`;
      gefundenesKuerzel = code.code;
    }
    if (e.name === q) rang = Math.max(rang, 97);
    else if (e.kurz === qKurz || e.stamm === qKurz) rang = Math.max(rang, 95);
    else if (qKurz.length >= 2 && (e.kurz.startsWith(qKurz) || e.name.startsWith(q))) rang = Math.max(rang, 80 - Math.min(20, e.kurz.length - qKurz.length));
    else if (qKurz.length >= 3 && e.kurz.split(" ").some((w) => w.startsWith(qKurz))) rang = Math.max(rang, 55);
    else if (opt.finder && qKurz.length >= 5 && e.kurz.includes(qKurz)) rang = Math.max(rang, 45);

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
  return treffer;
}

/**
 * Bis zu `limit` Bezirke zur Eingabe, beste zuerst. Nur genaue Treffer: Tippfehler-Toleranz,
 * Postleitzahlen und ganze Suchanfragen gehören zum Zulassungsstellen-Finder (`sucheStelle`) –
 * im Kennzeichenassistenten soll nichts geraten und nichts von selbst ausgewählt werden.
 */
export function sucheBezirk(liste: Bezirk[], eingabe: string, limit = 8): Treffer[] {
  return sortiert(genau(baue(liste), eingabe), limit);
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

/* ─────────────────────── Zulassungsstellen-Finder ─────────────────────── */

/**
 * Tippfehler-Toleranz des Finders: greift nur, wenn die genaue Suche nichts findet, und liefert
 * Vorschläge („Meinten Sie …?“), nie eine Auswahl. Verglichen wird mit Ortsnamen, Standorten und
 * Kürzel-Namen. Bewusst eng, damit aus einem unbekannten Ort kein fremder wird:
 *  - gleicher Anfangsbuchstabe,
 *  - ein Fehler bis sieben Zeichen, zwei ab acht,
 *  - beim Tippen zählt auch der Wortanfang („Münhc“ → München) mit höchstens einem Fehler.
 */
function sucheUnscharf(eintraege: Eintrag[], qKurz: string): Treffer[] {
  if (qKurz.length < 4 || /\d/.test(qKurz)) return [];
  const max = qKurz.length <= 7 ? 1 : 2;
  const treffer: (Treffer & { fehler: number })[] = [];
  for (const e of eintraege) {
    let best = max + 1;
    let ueber: string | null = null;
    let code: string | null = null;
    const pruefe = (kandidat: string, quelle: string | null, kuerzel: string | null) => {
      if (kandidat.length < 3 || kandidat[0] !== qKurz[0]) return;
      let d = abstand(qKurz, kandidat, max);
      if (d > max && qKurz.length >= 5 && kandidat.length > qKurz.length) {
        // Wortanfang: ein halber Punkt Abzug, damit ganze Namen vor Anfängen stehen.
        const anfang = abstand(qKurz, kandidat.slice(0, qKurz.length), 1);
        if (anfang <= 1) d = anfang + 0.5;
      }
      // Treffer über Standort oder Kürzel-Name zählen bei gleichem Abstand hinter dem Namen selbst.
      if (quelle) d += 0.1;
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
    if (best <= max + 0.6) {
      treffer.push({ bezirk: e.bezirk, ueber: ueber && norm(ueber) !== e.name ? ueber : null, code, rang: 40 - best * 8 + vorzug(e) / 10, unscharf: true, fehler: best });
    }
  }
  if (treffer.length === 0) return [];
  // Nur die nächstliegenden Namen: Passt „Munchen“ mit einem Fehler zu München, bleibt Entfernteres weg.
  const naechster = Math.min(...treffer.map((t) => t.fehler));
  return treffer
    .filter((t) => t.fehler <= naechster + 0.6)
    .map((t): Treffer => ({ bezirk: t.bezirk, ueber: t.ueber, code: t.code, rang: t.rang, unscharf: true }));
}

/** Behördenname als Suchbegriff („LABO“, „Landesbetrieb Verkehr“): Wortanfang ab drei, Wortfolge ab fünf Zeichen. */
function nachBehoerde(eintraege: Eintrag[], kern: string): Treffer[] {
  if (kern.length < 3) return [];
  return eintraege
    .filter((e) => e.behoerde && (e.behoerde.split(" ").some((w) => w.startsWith(kern)) || (kern.length >= 5 && e.behoerde.includes(kern))))
    .map((e) => ({ bezirk: e.bezirk, ueber: e.bezirk.behoerde ?? null, code: null, rang: 44 + vorzug(e) / 10 }));
}

/**
 * Wörter, die Menschen einer Behördensuche voranstellen („Zulassungsstelle in Bremen“,
 * „Straßenverkehrsamt Dortmund Termin“, „Auto anmelden Hamburg“). Für die Suche nach der
 * Zulassungsstelle werden sie entfernt – aber erst, wenn die Eingabe im Ganzen nichts findet,
 * damit Namen wie „Frankfurt am Main“ unberührt bleiben.
 */
const FUELLWOERTER = new Set([
  "zulassungsstelle", "zulassungsstellen", "kfz", "zulassungsbehoerde", "zulassung", "zulassungsdienst", "zulassungsamt",
  "strassenverkehrsamt", "verkehrsamt", "buergerbuero", "buergeramt", "buergerservice", "buergerservicecenter",
  "auto", "fahrzeug", "motorrad", "anmelden", "ummelden", "abmelden", "zulassen", "termin", "termine", "oeffnungszeiten",
  "online", "adresse", "telefon", "telefonnummer", "naehe", "plz", "postleitzahl",
  "in", "im", "bei", "fuer", "der", "die", "das", "wo", "ist", "mein", "meine", "meiner", "meinem", "ich", "kann", "wie",
  "welche", "zustaendig", "zustaendige",
]);

/** Die Eingabe ohne Füllwörter – leer, wenn nichts Ortsbezogenes übrig bleibt. */
export function ohneFuellwoerter(eingabe: string): string {
  return norm(eingabe)
    .split(" ")
    .filter((w) => w && !FUELLWOERTER.has(w))
    .join(" ");
}

/** Trennt eine fünfstellige Postleitzahl vom Rest der Eingabe („10115 Berlin“, „PLZ 52146“). */
export function zerlegeEingabe(eingabe: string): { plz: string | null; rest: string } {
  const m = eingabe.match(/(?<!\d)\d{5}(?!\d)/);
  if (!m) return { plz: null, rest: eingabe.trim() };
  return { plz: m[0], rest: (eingabe.slice(0, m.index) + " " + eingabe.slice(m.index! + 5)).trim() };
}

/** true, wenn die Eingabe nur aus einer Postleitzahl (und Füllwörtern) besteht. */
export function nurPostleitzahl(eingabe: string): boolean {
  const { plz, rest } = zerlegeEingabe(eingabe);
  return plz !== null && ohneFuellwoerter(rest) === "";
}

/**
 * Suche des Zulassungsstellen-Finders („Wo möchten Sie Ihr Fahrzeug zulassen?“). Reihenfolge:
 *  1. die Eingabe, wie sie ist (Name, Kürzel, Standort),
 *  2. ohne Füllwörter („Zulassungsstelle in Bremen“ → Bremen),
 *  3. Behördenname („LABO“),
 *  4. Tippfehler-Vorschläge (als `unscharf` markiert),
 *  5. Postleitzahl eines Behördenstandorts – das ist nicht der Zuständigkeitsbereich, die
 *     Oberfläche sagt das dazu. Steht neben der Postleitzahl ein Ort, zählt der Ort.
 */
export function sucheStelle(liste: Bezirk[], eingabe: string, limit = 8): Treffer[] {
  const eintraege = baue(liste);
  const { plz, rest } = zerlegeEingabe(eingabe);

  if (rest) {
    const direkt = genau(eintraege, rest, { finder: true });
    if (direkt.length > 0) return sortiert(direkt, limit);

    const kern = ohneFuellwoerter(rest);
    if (kern) {
      if (kern !== norm(rest)) {
        // Reste einer Suchanfrage nicht als Kürzel deuten („Auto a“ ist nicht Augsburg) – außer das
        // Kürzel steht als eigenes Wort in Großbuchstaben da („Zulassungsstelle HH“).
        const alsKuerzelGemeint = rest.split(/\s+/).some((w) => w.length <= 3 && w === w.toLocaleUpperCase("de-DE") && norm(w) === kern);
        const bereinigt = genau(eintraege, alsKuerzelGemeint ? kern.toLocaleUpperCase("de-DE") : kern, { finder: true, ohneKuerzel: kern.length <= 3 && !alsKuerzelGemeint });
        if (bereinigt.length > 0) return sortiert(bereinigt, limit);
      }
      const behoerde = nachBehoerde(eintraege, kern);
      if (behoerde.length > 0) return sortiert(behoerde, limit);
      const vorschlaege = sucheUnscharf(eintraege, ohneZusatz(kern));
      if (vorschlaege.length > 0) return sortiert(vorschlaege, limit);
    }
  }

  if (plz) {
    return sortiert(
      eintraege.filter((e) => e.plz.includes(plz)).map((e) => ({ bezirk: e.bezirk, ueber: `Standort in ${plz}`, code: null, rang: 78 + vorzug(e) / 10 })),
      limit,
    );
  }
  return [];
}

/** true für Landkreis, Kreis, Region, StädteRegion, Regionalverband. */
export const istKreisName = (name: string) => IST_KREIS.test(norm(name));

/**
 * Gleichnamige Nachbarn im selben Bundesland: zu „München“ der Landkreis München, zu „Hannover“ die
 * Region Hannover. Genau einer der beiden muss ein Kreis sein – Frankfurt am Main und Frankfurt (Oder)
 * oder die verschiedenen Neustadt-Landkreise haben nichts miteinander zu tun.
 */
export function gleichnamige(liste: Bezirk[], bezirk: Bezirk): Bezirk[] {
  const s = stamm(bezirk.name);
  const kreis = istKreisName(bezirk.name);
  return liste.filter((b) => b.slug !== bezirk.slug && b.bundesland === bezirk.bundesland && istKreisName(b.name) !== kreis && stamm(b.name) === s);
}

export function findeBezirk(liste: Bezirk[], slug: string): Bezirk | undefined {
  return liste.find((b) => b.slug === slug);
}

/** Erster Bezirk, der ein Kürzel ausgibt (für Einstiege von den Kennzeichenseiten). */
export function bezirkZuKuerzel(liste: Bezirk[], code: string): Bezirk | undefined {
  const c = code.toLocaleUpperCase("de-DE");
  return liste.find((b) => b.kuerzel[0]?.code === c) ?? liste.find((b) => b.kuerzel.some((k) => k.code === c));
}
