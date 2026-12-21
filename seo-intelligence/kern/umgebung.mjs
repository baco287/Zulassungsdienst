/* Schlüssel am Mac: seo-intelligence/.env (nie im Git, nur für diesen Benutzer lesbar).
   Was schon in der Umgebung steht, hat Vorrang, auf dem Server kommt alles von systemd.
   Nur die beiden Startdateien rufen das auf: Tests laufen so nie mit dem echten Schlüssel. */
import path from "node:path";
import { ORDNER } from "./einstellungen.mjs";

export function ladeSchluessel(datei = path.join(ORDNER, ".env")) {
  try {
    process.loadEnvFile(datei);
    return true;
  } catch (e) {
    if (e.code === "ENOENT") return false;
    throw e;
  }
}
