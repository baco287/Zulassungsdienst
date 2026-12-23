#!/usr/bin/env node
/**
 * Angekündigte Preisänderung umsetzen (config/preise.json → wechsel).
 *
 * Läuft vor jedem `npm run build` (package.json → prebuild). Vor dem Stichtag passiert nichts.
 * Ab dem Stichtag (deutsche Zeit) werden die neuen Preise eingetragen und Aktion, Streichpreis und
 * `wechsel` entfernt. Website, Zahlung (api/preise.json) und Wissensbasis des Assistenten lesen danach
 * dieselbe Datei und stellen gemeinsam um.
 *
 *   PREISWECHSEL_HEUTE=2027-01-01 node scripts/preiswechsel.mjs   Umstellung vorab proben (nur in einer Kopie)
 */
import { readFileSync, writeFileSync } from "node:fs";

const pfad = new URL("../config/preise.json", import.meta.url);
const preise = JSON.parse(readFileSync(pfad, "utf8"));
const heute = process.env.PREISWECHSEL_HEUTE || new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const { wechsel, ...rest } = preise;

if (!wechsel) {
  console.log("Preise: keine Änderung angekündigt.");
} else if (heute < wechsel.ab) {
  console.log(`Preise: Änderung zum ${wechsel.ab} vorgemerkt, noch nicht fällig.`);
} else {
  const vorher = new Set();
  for (const [slug, neu] of Object.entries(wechsel.leistungen)) {
    const leistung = rest.leistungen[slug];
    if (!leistung || typeof neu !== "number" || !(neu > 0)) throw new Error(`config/preise.json: wechsel.leistungen.${slug} ist ungültig`);
    if (leistung.preis !== neu) vorher.add(leistung.preis);
    leistung.preis = neu;
  }
  if (rest.aktion && rest.aktion.gueltigBis < wechsel.ab) delete rest.aktion;
  rest.stand = wechsel.ab;
  rest.vorherigePreise = [...vorher];
  writeFileSync(pfad, `${JSON.stringify(rest, null, 2)}\n`);
  console.log(`Preise: Änderung zum ${wechsel.ab} umgesetzt (${Object.entries(wechsel.leistungen).map(([s, n]) => `${s} ${n} €`).join(", ")}).`);
}
