#!/usr/bin/env node
/**
 * Übernimmt geprüfte Stadt-Objekte in lib/staedte.ts.
 *
 *   node scripts/uebernehme-stadtseiten.mjs <ergebnis.json> [--probe]
 *
 * <ergebnis.json>: Array aus { slug, status, tsBlock } – übernommen werden nur Einträge mit
 * status "bestanden". Jeder Block ersetzt das Objekt mit demselben slug (von der Zeile "  {"
 * bis zur Zeile "  },"). Blöcke, die formal nicht passen (anderer slug, Regelverstoß gegen das
 * Wartezeit-Muster des Index-Gates, Euro-Beträge als Text), werden abgelehnt und gemeldet.
 * --probe schreibt nichts, sondern zeigt nur, was passieren würde. Rückgabewert 1, wenn etwas abgelehnt wurde.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [datei, ...rest] = process.argv.slice(2);
const probe = rest.includes("--probe");
if (!datei) {
  console.error("Aufruf: node scripts/uebernehme-stadtseiten.mjs <ergebnis.json> [--probe]");
  process.exit(2);
}
const ziel = fileURLToPath(new URL("../lib/staedte.ts", import.meta.url));
// Muss mit WARTE_CLAIM in lib/indexGate.ts übereinstimmen.
const WARTE_CLAIM =
  /(?<![A-Za-zÄÖÜäöüß])Wochen?(?![a-zäöüß])|wochenlang|ausgebucht|begehrt|Andrang|ausgelastet|erk[äa]mpft|vergriffen|\brar\b|schnell weg|gut gef[üu]llt|\bwarten\b|Wartezeit|schwerer zu bekommen|einreihen/i;
const BETRAG = /\d+(?:[.,]\d{1,2})?\s?(?:€|Euro\b)/;
const VERBOTEN = /\bExpress|sofort zugelassen|noch heute|DeutscheZulassung|\bEntwurf\b|Abholservice|Bringservice/i;
// In Texten sind nur diese Platzhalter erlaubt (in lib/staedte.ts importiert): ${P.x}, ${ZEIT.x}, ${DAUER_UEBERSICHT}
const PLATZHALTER = /\$\{(?!(?:P|ZEIT)\.[A-Za-z]+\}|DAUER_UEBERSICHT\})/;

const eintraege = JSON.parse(readFileSync(datei, "utf8"));
const zeilen = readFileSync(ziel, "utf8").split("\n");

/** Zeilenbereich [von, bis] des Objekts mit diesem slug. */
function bereich(slug) {
  const s = zeilen.findIndex((z, i) => z === "  {" && zeilen[i + 1]?.trim() === `slug: "${slug}",`);
  if (s < 0) return null;
  const e = zeilen.findIndex((z, i) => i > s && /^ {2}\},?$/.test(z));
  return e < 0 ? null : [s, e];
}

const bericht = { uebernommen: [], unveraendert: [], abgelehnt: [] };
for (const e of eintraege) {
  if (e.status !== "bestanden") {
    bericht.abgelehnt.push(`${e.slug}: Gegenprüfung nicht bestanden`);
    continue;
  }
  const block = String(e.tsBlock ?? "").replace(/\r/g, "").replace(/^\n+|\s+$/g, "");
  const neu = block.split("\n");
  const b = bereich(e.slug);
  const fehler = [];
  if (!b) fehler.push("slug nicht in lib/staedte.ts");
  if (neu[0] !== "  {") fehler.push("beginnt nicht mit „  {“");
  if (!/^ {2}\},?$/.test(neu[neu.length - 1])) fehler.push("endet nicht mit „  },“");
  if (neu[1]?.trim() !== `slug: "${e.slug}",`) fehler.push("slug im Block weicht ab");
  if (neu.slice(1, -1).some((z) => /^ {2}[{}],?$/.test(z))) fehler.push("enthält mehr als ein Objekt");
  // Nur die sichtbaren Texte prüfen (ohne keywords – dort stehen Suchbegriffe, keine Aussagen)
  const text = block.replace(/keywords:\s*\[[\s\S]*?\],?/m, "");
  const w = text.match(WARTE_CLAIM);
  if (w) fehler.push(`Wartezeit-Muster trifft („${w[0]}“)`);
  const p = text.match(BETRAG);
  if (p) fehler.push(`Betrag als Text („${p[0]}“)`);
  const v = text.match(VERBOTEN);
  if (v) fehler.push(`verbotene Formulierung („${v[0]}“)`);
  if (PLATZHALTER.test(block)) fehler.push("unbekannter Platzhalter – erlaubt sind nur ${P.…}, ${ZEIT.…} und ${DAUER_UEBERSICHT}");
  if (b) {
    const alt = zeilen.slice(b[0], b[1] + 1);
    for (const feld of ["name", "inName"]) {
      const lese = (z) => z.find((x) => x.trim().startsWith(`${feld}:`))?.trim();
      if (lese(alt) !== lese(neu)) fehler.push(`${feld} geändert`);
    }
    if (fehler.length === 0) {
      neu[neu.length - 1] = alt[alt.length - 1]; // Komma wie im Bestand
      if (alt.join("\n") === neu.join("\n")) bericht.unveraendert.push(e.slug);
      else {
        zeilen.splice(b[0], b[1] - b[0] + 1, ...neu);
        bericht.uebernommen.push(e.slug);
      }
    }
  }
  if (fehler.length) bericht.abgelehnt.push(`${e.slug}: ${fehler.join("; ")}`);
}

if (!probe) writeFileSync(ziel, zeilen.join("\n"));
console.log(`${probe ? "PROBE – " : ""}übernommen: ${bericht.uebernommen.length}, unverändert: ${bericht.unveraendert.length}, abgelehnt: ${bericht.abgelehnt.length}`);
if (bericht.uebernommen.length) console.log("  übernommen: " + bericht.uebernommen.join(", "));
if (bericht.unveraendert.length) console.log("  unverändert: " + bericht.unveraendert.join(", "));
for (const a of bericht.abgelehnt) console.log("  abgelehnt – " + a);
if (bericht.uebernommen.length && !probe) console.log("Danach prüfen: npx tsc --noEmit && npm run build && npm run check:site");
process.exitCode = bericht.abgelehnt.length ? 1 : 0;
