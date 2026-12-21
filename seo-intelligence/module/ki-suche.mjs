/* Modul 9, KI-Suche: Wie oft erscheint kfz-zulassungsprofis.de in KI-Antworten, und wer liest die Seiten?
   Drei Quellen, die unabhängig voneinander ausfallen dürfen:
   - Google: Klicks und Impressionen aus KI-Übersicht und KI-Modus (Search Console)
   - Zugriffsprotokoll: nur, wenn SEO_KI_PROTOKOLL auf eine Datei zeigt. Die Website liegt bei All-Inkl,
     dort gibt es kein eigenes Protokoll für KI-Dienste. Ohne Datei heißt dieser Teil „nicht verfügbar“:
     keine Zahlen, keine Warnungen, kein Fehler.
   - Live-Prüfung: kurze Antwort, Fragen, Quellen, gesperrte Dienste (pruefung/ki-aufbau.mjs)
   Ruft keine KI auf und kostet nichts. Warnungen werden bei jeder Anzeige aus den Zahlen gerechnet. */
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import zlib from "node:zlib";
import { DIENSTE } from "../pruefung/ki-aufbau.mjs";
import { heute, jetzt, tageZurueck } from "../kern/db.mjs";
import { MINDEST_IMPRESSIONEN, summe } from "./leistung.mjs";

export { DIENSTE };
export const ZEITRAEUME = [7, 28, 90];
export const OHNE_PROTOKOLL = "nicht verfügbar: Die Website liegt bei All-Inkl, dort gibt es kein eigenes Zugriffsprotokoll für KI-Dienste.";

/* Woran ein Besuch aus einem KI-Dienst zu erkennen ist: die Seite davor oder utm_source, das ChatGPT an Links hängt */
const HERKUNFT = [
  ["ChatGPT", /^https?:\/\/([\w-]+\.)*(chatgpt\.com|chat\.openai\.com)\//i, /^(chatgpt|openai)/i],
  ["Perplexity", /^https?:\/\/([\w-]+\.)*perplexity\.ai\//i, /^perplexity/i],
  ["Claude", /^https?:\/\/([\w-]+\.)*claude\.ai\//i, /^claude/i],
  ["Gemini", /^https?:\/\/gemini\.google\.com\//i, /^gemini/i],
  ["Copilot", /^https?:\/\/copilot\.microsoft\.com\//i, /^copilot/i],
];
const PROGRAMM = /bot|crawl|spider|slurp|preview|monitor|curl|wget|python|go-http|java\/|headless|externalhit|GPT|Claude|Perplexity/i;

const plus = (tag, n) => heute(new Date(new Date(`${tag}T12:00:00Z`).getTime() + n * 86_400_000));
const pfad = (url) => url.replace(/^https?:\/\/[^/]+/, "") || "/";

function gelungen(db, quelle, { seit = null, daten = {} } = {}) {
  db.tun(
    `INSERT INTO ki_stand (quelle, zeit, seit, daten) VALUES (?, ?, ?, ?)
     ON CONFLICT (quelle) DO UPDATE SET zeit = excluded.zeit, seit = COALESCE(excluded.seit, ki_stand.seit), daten = excluded.daten, fehler = NULL, fehler_zeit = NULL`,
    quelle, jetzt(), seit, JSON.stringify(daten)
  );
}
const gescheitert = (db, quelle, e) =>
  db.tun("INSERT INTO ki_stand (quelle, fehler, fehler_zeit) VALUES (?, ?, ?) ON CONFLICT (quelle) DO UPDATE SET fehler = excluded.fehler, fehler_zeit = excluded.fehler_zeit", quelle, String(e.message).slice(0, 300), jetzt());

/* ---------- Google ---------- */

async function googleHolen({ db, gsc }) {
  const erster = db.eine("SELECT MIN(datum) AS d FROM ki_google").d;
  const von = tageZurueck(erster ? 10 : 480);
  const { tage, seiten } = await gsc.ki(von, heute());
  db.buchen(() => {
    /* Nur ersetzen, was Google geliefert hat: Eine leere Antwort löscht keine Zahlen */
    for (const { datum } of tage) db.tun("DELETE FROM ki_google WHERE datum = ?", datum);
    for (const z of [...tage.map((t) => ({ ...t, seite: "" })), ...seiten]) db.tun("INSERT OR REPLACE INTO ki_google VALUES (?, ?, ?, ?)", z.datum, z.seite && pfad(z.seite), z.klicks, z.impressionen);
    gelungen(db, "google", { seit: db.eine("SELECT MIN(datum) AS d FROM ki_google").d });
  });
  return tage.length;
}

/* ---------- Zugriffsprotokoll ---------- */

async function* zeilenAus(dateien) {
  for (const datei of dateien) {
    const roh = fs.createReadStream(datei);
    const strom = datei.endsWith(".gz") ? roh.pipe(zlib.createGunzip()) : roh;
    roh.on("error", (e) => strom.destroy(e));
    for await (const zeile of readline.createInterface({ input: strom, crlfDelay: Infinity })) yield zeile;
  }
}

/* Gezählt werden nur Seiten, die es gibt: Wer sich als ChatGPT ausgibt und nach /.env sucht, zählt nicht */
export async function auswerten(zeilen, eigene) {
  const tage = new Map();
  for await (const zeile of zeilen) {
    let z;
    try {
      z = JSON.parse(zeile);
    } catch {
      continue;
    }
    const [seite, frage = ""] = String(z.adresse).split("?");
    if (z.methode !== "GET" || !eigene.has(seite) || Number.isNaN(Date.parse(z.zeit))) continue;
    const ok = z.status === 200 || z.status === 304;
    const abgewiesen = [401, 403, 429, 444].includes(z.status) || z.status >= 500;
    const dienst = DIENSTE.find((d) => z.programm.includes(d.id))?.id;
    const quelle = new URLSearchParams(frage).get("utm_source") ?? "";
    const von = !dienst && ok && !PROGRAMM.test(z.programm) && HERKUNFT.find(([, ref, utm]) => ref.test(z.von) || utm.test(quelle))?.[0];
    if (!(dienst && (ok || abgewiesen)) && !von) continue;
    const tag = heute(new Date(z.zeit));
    if (!tage.has(tag)) tage.set(tag, { n: 0, abrufe: new Map(), besuche: new Map() });
    const t = tage.get(tag);
    t.n++;
    if (dienst) {
      const s = `${dienst} ${seite}`;
      const e = t.abrufe.get(s) ?? { dienst, seite, gelesen: 0, abgewiesen: 0 };
      e[ok ? "gelesen" : "abgewiesen"]++;
      t.abrufe.set(s, e);
    } else {
      const s = `${von} ${seite}`;
      t.besuche.set(s, { von, seite, n: (t.besuche.get(s)?.n ?? 0) + 1 });
    }
  }
  return tage;
}

async function protokollLesen({ db, kiProtokoll }) {
  const ordner = path.dirname(kiProtokoll);
  const name = path.basename(kiProtokoll);
  const dateien = fs.readdirSync(ordner).filter((d) => d === name || (d.startsWith(`${name}.`) && /^\.\d+(\.gz)?$/.test(d.slice(name.length)))).map((d) => path.join(ordner, d));
  const eigene = new Set(db.alle("SELECT seite FROM ki_seiten").map((s) => s.seite));
  if (!eigene.size) throw new Error("Die Live-Seite wurde noch nicht geprüft.");
  const tage = await auswerten(zeilenAus(dateien), eigene);
  db.buchen(() => {
    for (const [tag, t] of tage) {
      /* Wird das Protokoll gewechselt, ist der älteste Tag angeschnitten: Er ersetzt keinen vollständigen */
      const alt = db.eine("SELECT (SELECT COALESCE(SUM(gelesen + abgewiesen), 0) FROM ki_abrufe WHERE datum = ?) + (SELECT COALESCE(SUM(n), 0) FROM ki_besuche WHERE datum = ?) AS n", tag, tag).n;
      if (alt > t.n) continue;
      db.tun("DELETE FROM ki_abrufe WHERE datum = ?", tag);
      db.tun("DELETE FROM ki_besuche WHERE datum = ?", tag);
      for (const a of t.abrufe.values()) db.tun("INSERT INTO ki_abrufe VALUES (?, ?, ?, ?, ?)", tag, a.dienst, a.seite, a.gelesen, a.abgewiesen);
      for (const b of t.besuche.values()) db.tun("INSERT INTO ki_besuche VALUES (?, ?, ?, ?)", tag, b.von, b.seite, b.n);
    }
    /* Seit wann gesammelt wird, auch wenn an den ersten Tagen niemand da war */
    const erster = db.eine("SELECT MIN(datum) AS d FROM (SELECT datum FROM ki_abrufe UNION ALL SELECT datum FROM ki_besuche)").d;
    const bisher = db.eine("SELECT seit FROM ki_stand WHERE quelle = 'protokoll'")?.seit;
    gelungen(db, "protokoll", { seit: [erster, bisher, heute()].filter(Boolean).sort()[0] });
  });
  return tage.size;
}

/* ---------- Live-Prüfung ---------- */

export function aufbauMerken(db, bericht) {
  const seiten = bericht.seiten.filter((s) => s.ki);
  if (!seiten.length) return;
  db.buchen(() => {
    db.tun("DELETE FROM ki_seiten");
    for (const s of seiten) db.tun("INSERT INTO ki_seiten VALUES (?, ?, ?, ?, ?, ?)", s.pfad, s.titel ?? "", s.ki.antwort ? 1 : 0, s.ki.fragen, s.ki.quellen, s.ki.ratgeber ? 1 : 0);
    gelungen(db, "seiten", { daten: bericht.ki ?? {} });
  });
}

/* ---------- Lauf ---------- */

export async function kiZahlenHolen(k) {
  const { db } = k;
  for (const [quelle, da, name, holen] of [
    ["google", Boolean(k.gsc?.ki), "Googles KI-Antworten", googleHolen],
    ["protokoll", Boolean(k.kiProtokoll), "Abrufe durch ChatGPT, Claude und Perplexity", protokollLesen],
  ]) {
    if (!da) {
      if (quelle === "protokoll") k.melden?.(`${name}: ${OHNE_PROTOKOLL}`);
      else k.melden?.(`${name}: nicht verbunden.`, "hinweis");
      continue;
    }
    try {
      const tage = await holen(k);
      k.melden?.(`${name}: ${tage} Tage gespeichert.`);
    } catch (e) {
      gescheitert(db, quelle, e);
      k.melden?.(`${name}: ${e.message}`, "fehler");
    }
  }
  const w = warnungen(db, { protokoll: Boolean(k.kiProtokoll) });
  for (const x of w) k.melden?.(`${x.titel}. ${x.text}`, "hinweis");
  return { warnungen: w.length };
}

/* ---------- Auswertung für das SEO Center ---------- */

const kiSumme = (db, von, bis) => db.eine("SELECT COALESCE(SUM(klicks),0) AS klicks, COALESCE(SUM(impressionen),0) AS impressionen FROM ki_google WHERE seite = '' AND datum BETWEEN ? AND ?", von, bis);
const stand = (db, quelle) => {
  const s = db.eine("SELECT * FROM ki_stand WHERE quelle = ?", quelle);
  return s ? { ...s, daten: JSON.parse(s.daten) } : null;
};
/* Die letzten drei Tage sind bei Google noch unvollständig und sähen sonst wie ein Einbruch aus */
const letzterTag = (db) => [db.eine("SELECT MAX(datum) AS d FROM gsc_summen").d ?? db.eine("SELECT MAX(datum) AS d FROM ki_google").d, tageZurueck(3)].filter(Boolean).sort()[0];

function google(db, tage) {
  const s = stand(db, "google");
  if (!s?.zeit) return s && { fehler: s.fehler };
  if (!s.seit) return { leer: true, abgerufen: s.zeit, fehler: s.fehler };
  const bis = letzterTag(db);
  const voll = plus(bis, 1 - tage);
  const von = voll < s.seit ? s.seit : voll;
  /* Ohne vollen Zeitraum davor gibt es keinen Vergleich */
  const mitVergleich = plus(voll, -tage) >= s.seit;
  const a = kiSumme(db, von, bis);
  const b = mitVergleich ? kiSumme(db, plus(voll, -tage), plus(voll, -1)) : null;
  const alle = summe(db, von, bis);
  const werte = new Map(db.alle("SELECT datum, klicks, impressionen FROM ki_google WHERE seite = '' AND datum BETWEEN ? AND ?", von, bis).map((z) => [z.datum, z]));
  const verlauf = [];
  for (let t = von; t <= bis; t = plus(t, 1)) verlauf.push({ tag: t, klicks: werte.get(t)?.klicks ?? 0, impressionen: werte.get(t)?.impressionen ?? 0 });
  return {
    von, bis, seit: s.seit, abgerufen: s.zeit, fehler: s.fehler, fehlerZeit: s.fehler_zeit,
    jetzt: a, vorher: b, aussagekraeftig: Boolean(b && a.impressionen >= MINDEST_IMPRESSIONEN && b.impressionen >= MINDEST_IMPRESSIONEN),
    alleKlicks: alle.tage ? alle.klicks : null, verlauf,
    seiten: db.alle("SELECT seite, SUM(klicks) AS klicks, SUM(impressionen) AS impressionen FROM ki_google WHERE seite <> '' AND datum BETWEEN ? AND ? GROUP BY seite ORDER BY impressionen DESC, klicks DESC LIMIT 100", von, bis),
  };
}

function zugriffe(db, tage) {
  const s = stand(db, "protokoll");
  if (!s?.zeit) return s && { fehler: s.fehler };
  const bis = heute();
  const voll = plus(bis, 1 - tage);
  const von = voll < s.seit ? s.seit : voll;
  const je = (a, b) => new Map(db.alle("SELECT dienst, SUM(gelesen) AS gelesen, SUM(abgewiesen) AS abgewiesen FROM ki_abrufe WHERE datum BETWEEN ? AND ? GROUP BY dienst", a, b).map((z) => [z.dienst, z]));
  const jetztJe = je(von, bis);
  const davor = plus(voll, -tage) >= s.seit ? je(plus(voll, -tage), plus(voll, -1)) : null;
  const gesperrt = new Set((stand(db, "seiten")?.daten.gesperrt ?? []).map((d) => d.id));
  const ids = (art) => DIENSTE.filter((d) => d.art === art).map((d) => `'${d.id}'`).join(",");
  return {
    von, bis, seit: s.seit, ausgewertet: s.zeit, fehler: s.fehler, fehlerZeit: s.fehler_zeit,
    dienste: DIENSTE.map((d) => ({ ...d, abrufe: jetztJe.get(d.id)?.gelesen ?? 0, abgewiesen: jetztJe.get(d.id)?.abgewiesen ?? 0, vorher: davor && (davor.get(d.id)?.gelesen ?? 0), gesperrt: gesperrt.has(d.id) })),
    seiten: db.alle(`SELECT seite, SUM(CASE WHEN dienst IN (${ids("antwort")}) THEN gelesen ELSE 0 END) AS antwort, SUM(CASE WHEN dienst IN (${ids("suche")}) THEN gelesen ELSE 0 END) AS suche FROM ki_abrufe WHERE datum BETWEEN ? AND ? GROUP BY seite HAVING antwort + suche > 0 ORDER BY antwort DESC, suche DESC, seite LIMIT 100`, von, bis),
    besuche: db.alle("SELECT von, SUM(n) AS n FROM ki_besuche WHERE datum BETWEEN ? AND ? GROUP BY von ORDER BY n DESC", von, bis),
  };
}

/* Gesperrte Dienste und Einbrüche. Schwellen: mindestens die Hälfte weniger, und davor genug für eine Aussage. */
/* protokoll: false heißt, es gibt kein Zugriffsprotokoll. Dann gibt es dazu auch keine Warnung. */
export function warnungen(db, { protokoll = true } = {}) {
  const liste = [];
  const { gesperrt = [], nichtZitierbar = [] } = stand(db, "seiten")?.daten ?? {};
  const zahl = (n) => n.toLocaleString("de-DE");
  for (const d of gesperrt) liste.push({ titel: `robots.txt sperrt ${d.id} (${d.anbieter})`, text: `Betroffen: ${d.pfade.slice(0, 4).join(", ")}${d.pfade.length > 4 ? ` und ${d.pfade.length - 4} weitere` : ""}. ${d.anbieter} kann diese Seiten nicht nennen.`, tun: `In app/robots.ts der Website die Sperre für ${d.id} entfernen.` });
  if (nichtZitierbar.length) liste.push({ titel: "Google darf aus Seiten nichts zitieren (nosnippet)", text: `Betroffen: ${nichtZitierbar.slice(0, 5).join(", ")}. Sie erscheinen nicht in Googles KI-Antworten.`, tun: "Die Angabe nosnippet oder max-snippet:0 entfernen." });

  if (!protokoll) return [...liste, ...googleWarnung(db)];
  const abrufe = (von, bis, wo = "1") => db.eine(`SELECT COALESCE(SUM(gelesen),0) AS gelesen, COALESCE(SUM(abgewiesen),0) AS abgewiesen FROM ki_abrufe WHERE ${wo} AND datum BETWEEN ? AND ?`, von, bis);
  for (const d of DIENSTE) {
    const a = abrufe(tageZurueck(2), heute(), `dienst = '${d.id}'`);
    if (a.abgewiesen >= 10 && a.abgewiesen >= (a.gelesen + a.abgewiesen) * 0.2)
      liste.push({ titel: `Der Server weist ${d.id} (${d.anbieter}) ab`, text: `In den letzten drei Tagen ${zahl(a.abgewiesen)} von ${zahl(a.gelesen + a.abgewiesen)} Abrufen.`, tun: "Schutzregeln von nginx auf dem Server prüfen." });
  }

  liste.push(...googleWarnung(db));
  const p = stand(db, "protokoll");
  if (p?.zeit && p.seit <= tageZurueck(15)) {
    const wo = `dienst IN (${DIENSTE.filter((d) => d.art === "antwort").map((d) => `'${d.id}'`).join(",")})`;
    const a = abrufe(tageZurueck(7), tageZurueck(1), wo).gelesen;
    const b = abrufe(tageZurueck(14), tageZurueck(8), wo).gelesen;
    if (wenig(a, b, 50)) liste.push({ titel: "ChatGPT, Claude und Perplexity öffnen deutlich weniger Seiten", text: `Nach einer Frage geöffnet: ${zahl(b)} in der Woche davor, ${zahl(a)} in den letzten sieben Tagen.`, tun: "Prüfen, ob die Website für diese Dienste erreichbar ist (Spalte „Zugang“)." });
  }
  return liste;
}

const wenig = (neu, alt, mindestens) => alt >= mindestens && neu <= alt / 2;
function googleWarnung(db) {
  const zahl = (n) => n.toLocaleString("de-DE");
  const g = stand(db, "google");
  const bis = letzterTag(db);
  if (!(g?.zeit && g.seit && plus(bis, -13) >= g.seit)) return [];
  const a = kiSumme(db, plus(bis, -6), bis);
  const b = kiSumme(db, plus(bis, -13), plus(bis, -7));
  if (!(wenig(a.impressionen, b.impressionen, MINDEST_IMPRESSIONEN) || wenig(a.klicks, b.klicks, 10))) return [];
  return [{ titel: "Deutlich seltener in Googles KI-Antworten", text: `Letzte sieben Tage gegenüber den sieben davor: Impressionen ${zahl(b.impressionen)} → ${zahl(a.impressionen)}, Klicks ${zahl(b.klicks)} → ${zahl(a.klicks)}.`, tun: "Nachsehen, welche Seiten verloren haben. Ein Einbruch kann auch an Google liegen." }];
}

/* Quellen erwartet der Agent nur bei Ratgebern. Eine Kontakt- oder Leistungsseite spricht für sich selbst. */
export function kiUebersicht(k, tage) {
  const { db } = k;
  const s = stand(db, "seiten");
  const gezeigt = new Map(db.alle("SELECT seite, SUM(impressionen) AS n FROM ki_google WHERE seite <> '' AND datum >= ? GROUP BY seite", tageZurueck(90)).map((z) => [z.seite, z.n]));
  const seiten = db.alle("SELECT * FROM ki_seiten").map((x) => ({ ...x, impressionen: gezeigt.get(x.seite) ?? 0, fehlt: [!x.antwort && "kurze Antwort", !x.fragen && "Fragen", x.ratgeber && !x.quellen && "Quellen"].filter(Boolean) }));
  return {
    tage, zeitraeume: ZEITRAEUME,
    verbunden: { google: Boolean(k.gsc?.ki), protokoll: Boolean(k.kiProtokoll) },
    protokollHinweis: k.kiProtokoll ? null : OHNE_PROTOKOLL,
    google: google(db, tage), zugriffe: k.kiProtokoll ? zugriffe(db, tage) : null, warnungen: warnungen(db, { protokoll: Boolean(k.kiProtokoll) }),
    aufbau: s?.zeit ? { zeit: s.zeit, seiten: seiten.sort((a, b) => b.impressionen - a.impressionen || a.seite.localeCompare(b.seite)) } : null,
  };
}
