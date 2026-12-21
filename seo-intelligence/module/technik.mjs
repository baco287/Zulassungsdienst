/* Modul 6, Technical SEO: prüft die Live-Seite (pruefung/pruefen.mjs) und führt Buch, was neu ist und
   was behoben wurde. Der Bericht liegt danach auch als daten/pruefung.json für das SEO Center bereit. */
import path from "node:path";
import { heute, jetzt } from "../kern/db.mjs";
import { GRENZEN } from "../anbindungen/pagespeed.mjs";
import { livePruefung, speichern } from "../pruefung/pruefen.mjs";
import { aufbauMerken } from "./ki-suche.mjs";
import { empfehlen } from "./leistung.mjs";

export const pruefungsDatei = (einstellungen) => path.join(einstellungen.daten, "pruefung.json");

/* Eine Prüfung zur Zeit: Ein zweiter Klick wartet auf dieselbe */
let laufend = null;
export function bericht(k) {
  if (!laufend) {
    const p = k.einstellungen.pruefung ?? {};
    laufend = livePruefung({ basis: k.einstellungen.website, parallel: p.parallel, pauseMs: p.pauseMs, zeitlimitMs: p.zeitlimitMs, gesamtMinuten: p.gesamtMinuten, nieAbrufen: p.nieAbrufen })
      .then((b) => {
        speichern(b, pruefungsDatei(k.einstellungen));
        return b;
      })
      .finally(() => (laufend = null));
  }
  return laufend;
}
export const pruefungLaeuft = () => Boolean(laufend);

export function merkeBefunde(db, { kritisch, hinweise }) {
  return db.buchen(() => {
    const zeit = jetzt();
    let neu = 0;
    for (const [schwere, texte] of [["kritisch", kritisch], ["hinweis", hinweise]])
      for (const text of texte) {
        const alt = db.eine("SELECT behoben FROM technik WHERE text = ?", text);
        if (!alt || alt.behoben) neu++;
        db.tun(
          `INSERT INTO technik (schwere, text, zuerst, zuletzt) VALUES (?, ?, ?, ?)
           ON CONFLICT (text) DO UPDATE SET schwere = excluded.schwere, zuletzt = excluded.zuletzt, behoben = NULL`,
          schwere, text, zeit, zeit
        );
      }
    const behoben = db.tun("UPDATE technik SET behoben = ? WHERE behoben IS NULL AND zuletzt < ?", zeit, zeit).changes;
    return { neu, behoben };
  });
}

export async function technikPruefen(k) {
  const b = await (k.technikBericht ?? (() => bericht(k)))();
  const { neu, behoben } = merkeBefunde(k.db, b);
  aufbauMerken(k.db, b);
  k.website.ausBericht?.(b);
  k.melden?.(`${b.seiten.length} Seiten geprüft: ${b.kritisch.length} kritische Fehler, ${b.hinweise.length} Hinweise (${neu} neu, ${behoben} behoben).`, b.kritisch.length ? "fehler" : "info");
  return { seiten: b.seiten.length, kritisch: b.kritisch.length, hinweise: b.hinweise.length };
}

/* Ladezeiten echter Besucher, einmal im Monat */
export async function ladezeiten(k) {
  if (!k.pagespeed) {
    k.melden?.("Ladezeiten echter Besucher: nicht verbunden.", "hinweis");
    return { verbunden: false };
  }
  const w = await k.pagespeed.werte(k.einstellungen.website);
  if (!w) {
    k.melden?.("Google hat noch zu wenige Besucher für Ladezeiten gemessen.", "hinweis");
    return { verbunden: true, werte: null };
  }
  for (const [name, grenze] of Object.entries(GRENZEN))
    if (w[name] !== null && w[name] > grenze)
      empfehlen(k.db, { art: "technik", schluessel: `cwv:${name}:${heute().slice(0, 7)}`, titel: `Ladezeit ${name.toUpperCase()} zu hoch`, text: `Gemessen ${w[name]}, gut ist höchstens ${grenze}.`, belege: w });
  return { verbunden: true, werte: w };
}
