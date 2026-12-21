/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Einstellungen.

   Werte aus einstellungen.json, Umgebungsvariablen haben Vorrang. Schlüssel
   stehen nie in der Datei, sondern nur in der Umgebung (docs/SEO-CENTER-NEU.md).
   ================================================================== */
import fs from "node:fs";
import path from "node:path";

export const ORDNER = path.resolve(import.meta.dirname, "..");
export const REPO = path.resolve(ORDNER, "..");

const zahl = (name, wert) => {
  const n = Number(wert);
  if (!Number.isFinite(n) || n < 0) throw new Error(`Einstellung „${name}“ muss eine Zahl ab 0 sein (ist „${wert}“).`);
  return n;
};

export function ladeEinstellungen(umgebung = process.env, datei = path.join(ORDNER, "einstellungen.json")) {
  const e = JSON.parse(fs.readFileSync(datei, "utf8"));
  /* Nur das ausdrückliche „true“ schaltet geplante Veröffentlichungen frei, jeder andere Wert nicht */
  e.autoPublish = umgebung.AUTO_PUBLISH !== undefined ? umgebung.AUTO_PUBLISH === "true" : e.autoPublish === true;
  e.ki.modell = umgebung.SEO_MODELL || e.ki.modell;
  for (const [feld, name] of [["jeLauf", "SEO_LIMIT_LAUF"], ["jeTag", "SEO_LIMIT_TAG"], ["jeMonat", "SEO_LIMIT_MONAT"]])
    e.kostenlimitDollar[feld] = zahl(name, umgebung[name] || e.kostenlimitDollar[feld]);
  for (const [name, wert] of Object.entries(e.gewichte)) zahl(`gewichte.${name}`, wert);
  e.daten = umgebung.SEO_DATEN || path.join(ORDNER, "daten");
  /* Wohin freigegebene Seiten gehen: „aus“ (Standard), „github“ (main) oder „ordner“ (nur Tests) */
  e.veroeffentlichung = umgebung.SEO_VEROEFFENTLICHUNG || "aus";
  if (!["aus", "github", "ordner"].includes(e.veroeffentlichung))
    throw new Error(`SEO_VEROEFFENTLICHUNG „${e.veroeffentlichung}“ gibt es nicht (aus, github, ordner).`);
  return e;
}
