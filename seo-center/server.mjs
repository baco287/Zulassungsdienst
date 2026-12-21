#!/usr/bin/env node
/* ==================================================================
   SEO Center kfz-zulassungsprofis.de (Vorbild: SEO Center von qontex.de).

   Auf dem Mac: http://127.0.0.1:3720 (Doppelklick auf SEO-Center-starten.command).
   - Suchbegriffe, Inhalte, Freigaben, Läufe und Berichte kommen aus der Datenbank des
     Agenten (seo-intelligence/, Schnittstellen in intelligence.mjs).
   - „Seiten“ zeigt die Ratgeber aus inhalte/ratgeber.json auf GitHub (main) und die
     festen Ratgeber der Website laut Sitemap.
   - „Live-Prüfung“ prüft die Website (seo-intelligence/pruefung/pruefen.mjs). Sie läuft im
     Hintergrund und dauert einige Minuten, weil sie höflich und langsam abruft.
   Wer was darf, steht in zugang.mjs. Online läuft es hinter nginx mit Passwort unter
   https://seo.kfz-zulassungsprofis.de: SEO_NUR_LESEN=1 nur zum Ansehen, SEO_MODUS=server mit Rollen.
   Anleitung: docs/SEO-CENTER-NEU.md
   ================================================================== */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { kontext } from "../seo-intelligence/orchester.mjs";
import { SchonBelegt, ohneGeheimnisse } from "../seo-intelligence/kern/lauf.mjs";
import { Verboten } from "../seo-intelligence/kern/inhalte.mjs";
import { aufbauMerken, kiZahlenHolen } from "../seo-intelligence/module/ki-suche.mjs";
import { zahlenHolen } from "../seo-intelligence/module/leistung.mjs";
import { bericht, merkeBefunde, pruefungLaeuft, pruefungsDatei } from "../seo-intelligence/module/technik.mjs";
import { ratgeberPfad, woerter } from "../seo-intelligence/anbindungen/website.mjs";
import { ladeSchluessel } from "../seo-intelligence/kern/umgebung.mjs";
import { intelligence } from "./intelligence.mjs";
import { RANG, eigeneSeite, modus, wer } from "./zugang.mjs";

const HIER = import.meta.dirname;
const PORT = Number(process.env.PORT ?? 3720);
const WEBSITE = "https://kfz-zulassungsprofis.de";
const MODUS = modus();

/* ---------- Ratgeber ---------- */

/* Aus dem SEO Center (inhalte/ratgeber.json auf main) und die festen Ratgeber der Website (Sitemap, letzte Prüfung) */
async function seiten(k) {
  await k.website.aktualisieren?.().catch(() => null);
  const aus = k.website.seiten().map((e) => ({
    slug: e.slug,
    titel: e.title,
    suchbegriff: e.suchbegriff ?? null,
    pfad: ratgeberPfad(e),
    url: `${WEBSITE}${ratgeberPfad(e)}`,
    veroeffentlicht: e.datePublished ?? "",
    geaendert: e.dateModified ?? "",
    quelle: e.quelle ?? "seo-center",
    woerter: woerter(e),
    fragen: e.faq?.length ?? 0,
  }));
  const eigene = new Set(aus.map((x) => x.pfad));
  const fest = (k.website.stand()?.seiten ?? [])
    .filter((x) => /^\/ratgeber\/[^/]+\/$/.test(x.pfad) && !eigene.has(x.pfad))
    .map((x) => ({ pfad: x.pfad, titel: x.titel || x.pfad, url: `${WEBSITE}${x.pfad}` }))
    .sort((a, b) => a.pfad.localeCompare(b.pfad));
  return {
    seiten: aus.sort((a, b) => b.veroeffentlicht.localeCompare(a.veroeffentlicht) || a.titel.localeCompare(b.titel)),
    fest,
    stand: k.website.stand()?.zeit ?? null,
  };
}

/* ---------- Live-Prüfung ---------- */

const letztePruefung = (k) => {
  const datei = pruefungsDatei(k.einstellungen);
  return fs.existsSync(datei) ? JSON.parse(fs.readFileSync(datei, "utf8")) : null;
};

/* Prüfen und gleich für „Technik“ und „KI-Suche“ merken. Nur ansehen heißt auch: nichts in die Datenbank schreiben. */
async function pruefenUndMerken(k) {
  const b = await bericht(k);
  k.website.ausBericht?.(b);
  if (MODUS !== "ansicht") {
    merkeBefunde(k.db, b);
    aufbauMerken(k.db, b);
  }
  return b;
}

/* Online-Fassung: kurz nach dem Start und dann alle 6 Stunden die Live-Seite prüfen, die Google-Zahlen und die
   KI-Suche auffrischen. Das kostet nichts und läuft unabhängig vom Zeitplan des Agenten. Erst Google, dann
   KI-Suche: Deren Zeitraum endet am letzten Tag, für den es normale Google-Zahlen gibt. */
export async function auffrischen(k) {
  const still = { ...k, melden: undefined };
  await zahlenHolen(still).catch((e) => console.error("Google-Zahlen fehlgeschlagen:", e.message));
  await kiZahlenHolen(still).catch((e) => console.error("KI-Suche fehlgeschlagen:", e.message));
}
function vonSelbst(k) {
  const automatisch = async () => {
    await pruefenUndMerken(k).catch((e) => console.error("Prüfung fehlgeschlagen:", e.message));
    if (MODUS !== "ansicht") await auffrischen(k);
  };
  setTimeout(automatisch, 15_000);
  setInterval(automatisch, 6 * 60 * 60_000);
}

/* ---------- Webserver ---------- */

const KOPF = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'",
};
const antworten = (res, status, daten) => {
  res.writeHead(status, { ...KOPF, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(daten));
};

class Ungueltig extends Error {}
const koerperLesen = (req) =>
  new Promise((gut, schlecht) => {
    if (!/^application\/json\b/.test(req.headers["content-type"] ?? "")) return schlecht(new Ungueltig("Nur JSON ist erlaubt."));
    const teile = [];
    let groesse = 0;
    req.on("data", (teil) => {
      groesse += teil.length;
      if (groesse > 500_000) {
        schlecht(new Ungueltig("Die Anfrage ist zu groß."));
        return req.destroy();
      }
      teile.push(teil);
    });
    req.on("end", () => {
      try {
        const d = teile.length ? JSON.parse(Buffer.concat(teile).toString("utf8")) : {};
        if (!d || typeof d !== "object" || Array.isArray(d)) throw new Error();
        gut(d);
      } catch {
        schlecht(new Ungueltig("Die Anfrage ist nicht lesbar."));
      }
    });
    req.on("error", schlecht);
  });

/* Adresse → [nötige Rolle, Arbeit] */
const ROUTEN = {
  "GET /api/info": ["ansicht", (_, ich) => ({ ...ich, modus: MODUS, website: WEBSITE })],
  "GET /api/seiten": ["ansicht", (_, ich, k) => seiten(k)],
  "GET /api/pruefung": ["ansicht", (_, ich, k) => ({ pruefung: letztePruefung(k), laeuft: pruefungLaeuft() })],
  /* Die Prüfung dauert Minuten: Sie läuft im Hintergrund, die Oberfläche fragt nach */
  "POST /api/pruefen": [
    "redaktion",
    (_, ich, k) => {
      pruefenUndMerken(k).catch((e) => console.error("Prüfung fehlgeschlagen:", e.message));
      return { gestartet: true, laeuft: true };
    },
  ],
};
const DATEIEN = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/stil.css": ["stil.css", "text/css; charset=utf-8"],
};

export async function seoCenter({ k } = {}) {
  k ??= await kontext();
  const si = intelligence(k, { zeitplanAktiv: process.env.SEO_ZEITPLAN === "1" });
  return http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, "http://seo-center");
    try {
      /* Erst wer, dann was: Ohne gültige Anmeldung gibt es auch keine Auskunft, welche Adressen existieren */
      const ich = wer(req);
      if (!ich) return antworten(res, 401, { fehler: "Nicht angemeldet." });
      if (!["GET", "HEAD", "POST"].includes(req.method)) return antworten(res, 405, { fehler: "Nicht erlaubt." });
      if (req.method === "POST" && !eigeneSeite(req)) return antworten(res, 403, { fehler: "Nicht erlaubt." });

      const datei = DATEIEN[pathname];
      if (datei && req.method !== "POST") {
        res.writeHead(200, { ...KOPF, "Content-Type": datei[1] });
        return res.end(fs.readFileSync(path.join(HIER, datei[0])));
      }
      const fest = ROUTEN[`${req.method} ${pathname}`];
      const route = fest ? { rolle: fest[0], tun: (d, ich) => fest[1](d, ich, k) } : si.finden(req.method, pathname);
      if (!route) return antworten(res, 404, { fehler: "Nicht gefunden." });
      if (RANG[ich.rolle] < RANG[route.rolle]) return antworten(res, 403, { fehler: ich.rolle === "ansicht" ? "Dieser Zugang darf nur ansehen." : "Dafür ist die Rolle „Freigabe“ nötig." });
      antworten(res, 200, await route.tun(req.method === "POST" ? await koerperLesen(req) : {}, ich));
    } catch (e) {
      if (e instanceof Verboten) return antworten(res, 409, { fehler: e.message });
      if (e instanceof SchonBelegt) return antworten(res, 409, { fehler: e.message });
      if (e instanceof Ungueltig) return antworten(res, 400, { fehler: e.message });
      console.error(e);
      antworten(res, 500, { fehler: ohneGeheimnisse(e.stderr || e.message || e).slice(0, 400) });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  ladeSchluessel();
  const k = await kontext();
  (await seoCenter({ k })).listen(PORT, "127.0.0.1", () => console.log(`SEO Center läuft: http://127.0.0.1:${PORT} (${MODUS})`));
  if (MODUS !== "lokal") vonSelbst(k);
}
