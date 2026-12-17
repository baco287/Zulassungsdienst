#!/usr/bin/env node
/**
 * Legt die Widerrufsbelehrung als Text für die Bestellbestätigung ab (out/api/rechtstexte/widerruf.txt).
 *
 * Verbraucher müssen die Belehrung bei einer Online-Bestellung auf einem „dauerhaften Datenträger“
 * bekommen, ein Link genügt nicht (§ 312f Abs. 2 BGB). Damit es nur eine Fassung gibt, wird der Text
 * aus der fertig gebauten Seite /widerruf/ übernommen. api/kundenmail-lib.php hängt ihn an.
 *
 * Aufruf: node scripts/rechtstexte-mail.mjs [Ausgabeordner]   (Standard: out)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const out = process.argv[2] ?? "out";
const html = readFileSync(`${out}/widerruf/index.html`, "utf8");
const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";

const zeichen = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'", "#x27": "'" };
const text = main
  .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "")
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/\s+/g, " ")
  .replace(/<h1[^>]*>(.*?)<\/h1>/g, (_, t) => `\n${t.toUpperCase()}\n`)
  .replace(/<h2[^>]*>/g, "\n\n")
  .replace(/<\/h2>/g, "\n")
  .replace(/<br\s*\/?>/g, "\n")
  .replace(/<\/(p|li|div|section)>/g, "\n")
  .replace(/<[^>]+>/g, "")
  .replace(/&([a-z]+|#x?[0-9a-f]+);/gi, (ganz, k) => zeichen[k.toLowerCase()] ?? ganz)
  .split("\n")
  .map((z) => z.trim())
  .join("\n")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

for (const muss of ["WIDERRUFSBELEHRUNG", "vierzehn Tage", "Folgen des Widerrufs", "Muster-Widerrufsformular"]) {
  if (!text.includes(muss)) {
    console.error(`::error::Widerrufsbelehrung für die Kundenmail unvollständig: „${muss}“ fehlt in ${out}/widerruf/index.html.`);
    process.exit(1);
  }
}
mkdirSync(`${out}/api/rechtstexte`, { recursive: true });
writeFileSync(`${out}/api/rechtstexte/widerruf.txt`, text + "\n");
console.log(`Widerrufsbelehrung für Kundenmails abgelegt (${text.length} Zeichen).`);
