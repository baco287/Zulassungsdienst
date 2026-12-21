#!/usr/bin/env node
/* ==================================================================
   Technische Prüfung aller Seiten von kfz-zulassungsprofis.de aus der Sitemap.

   Übernommen aus dem Vorbild (SEO Center von qontex.de, scripts/seo-pilot/pruefen.mjs), hier als
   Modul, das das SEO Center und der tägliche Lauf direkt aufrufen.

   Prüft je Seite: erreichbar, Titel, Beschreibung, Canonical, genau eine Überschrift h1, kein
   noindex, strukturierte Daten lesbar, interne Links ohne 404. Dazu doppelte Titel und
   Beschreibungen, robots.txt und Sitemap. Für die KI-Suche: kurze Antwort, Fragen und Quellen
   je Seite, gesperrte KI-Dienste (ki-aufbau.mjs).

   Höflich: wenige Abrufe gleichzeitig mit Pause, nur GET und HEAD, Adressen ohne Anhang (?…),
   und Bereiche wie /api/, /analytics/, /seo/ und /_next/ werden nie abgerufen.

   Aufruf von Hand:  node seo-intelligence/pruefung/pruefen.mjs [--json datei]
   ================================================================== */
import fs from "node:fs";
import path from "node:path";
import { aufbau, gesperrteDienste, lesen, ohneZitat } from "./ki-aufbau.mjs";

export const KENNUNG = "KFZ-Zulassungsprofis-SEO-Center/1.0 (+https://kfz-zulassungsprofis.de/)";
export const NIE_ABRUFEN = ["/api/", "/analytics/", "/seo/", "/_next/"];

const eins = (html, muster) => html.match(muster)?.[1]?.trim();
const entschaerfen = (t = "") =>
  t.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const kopf = (html) => ({
  titel: entschaerfen(eins(html, /<title[^>]*>([^<]*)<\/title>/i)),
  beschreibung: entschaerfen(eins(html, /<meta[^>]+name="description"[^>]+content="([^"]*)"/i)),
  kanon: eins(html, /<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i),
  robots: eins(html, /<meta[^>]+name="robots"[^>]+content="([^"]*)"/i) ?? "",
});

const schlafen = (ms) => new Promise((r) => setTimeout(r, ms));

/* Slugs der Leistungen und Ratgeber aus den Pfaden der Sitemap */
export function sitemapStand(pfade) {
  const unter = (wurzel) => [...new Set(pfade.map((p) => p.match(new RegExp(`^/${wurzel}/([a-z0-9-]+)/$`))?.[1]).filter(Boolean))].sort();
  return { leistungen: unter("leistungen"), ratgeber: unter("ratgeber"), anzahl: pfade.length };
}

/* holen(url, { methode }) → { status, ort, text }. In Tests austauschbar. */
export function abrufMit({ zeitlimitMs = 20_000 } = {}) {
  return async (url, { methode = "GET" } = {}) => {
    for (let versuch = 1; versuch <= 2; versuch++) {
      try {
        const antwort = await fetch(url, {
          method: methode,
          redirect: "manual",
          headers: { "User-Agent": KENNUNG, Accept: "text/html,application/xml;q=0.9,*/*;q=0.5", "Accept-Language": "de" },
          signal: AbortSignal.timeout(zeitlimitMs),
        });
        return { status: antwort.status, ort: antwort.headers.get("location"), text: methode === "HEAD" ? "" : await antwort.text() };
      } catch (e) {
        if (versuch === 2) return { status: 0, text: "", fehler: e.message };
        await schlafen(2000);
      }
    }
  };
}

export async function livePruefung({
  basis = "https://kfz-zulassungsprofis.de",
  parallel = 2,
  pauseMs = 300,
  zeitlimitMs = 20_000,
  gesamtMinuten = 25,
  nieAbrufen = NIE_ABRUFEN,
  holen = abrufMit({ zeitlimitMs }),
  melden = () => {},
} = {}) {
  const beginn = Date.now();
  const kritisch = [];
  const hinweise = [];
  const host = new URL(basis).host;
  const verboten = (pfad) => nieAbrufen.some((p) => pfad.startsWith(p));

  /* Nur die eigene Website, nur erlaubte Bereiche, ohne Anhang */
  const sicher = (adresse) => {
    const u = new URL(adresse, basis);
    if (u.host !== host || u.protocol !== "https:" || verboten(u.pathname)) return null;
    u.search = "";
    u.hash = "";
    return u.href;
  };

  /* Wenige Abrufe gleichzeitig, jeder mit Pause danach */
  const reihe = async (liste, arbeit) => {
    let n = 0;
    let abgebrochen = 0;
    await Promise.all(
      Array.from({ length: Math.max(1, parallel) }, async () => {
        while (n < liste.length) {
          const eintrag = liste[n++];
          if (Date.now() - beginn > gesamtMinuten * 60_000) {
            abgebrochen++;
            continue;
          }
          await arbeit(eintrag);
          await schlafen(pauseMs);
        }
      })
    );
    return abgebrochen;
  };

  /* ---------- robots.txt und Sitemap ---------- */

  const robots = await holen(`${basis}/robots.txt`);
  if (robots.status !== 200) kritisch.push(`robots.txt nicht erreichbar (${robots.status}).`);
  else {
    if (/Disallow:\s*\/\s*$/m.test(robots.text)) kritisch.push("robots.txt sperrt die ganze Website.");
    if (!/Sitemap:/i.test(robots.text)) hinweise.push("robots.txt nennt keine Sitemap.");
  }

  const sitemap = await holen(`${basis}/sitemap.xml`);
  if (sitemap.status !== 200) kritisch.push(`sitemap.xml nicht erreichbar (${sitemap.status}).`);
  const alle = [...(sitemap.text ?? "").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => entschaerfen(m[1].trim()));
  if (sitemap.status === 200 && !alle.length) kritisch.push("sitemap.xml enthält keine Adressen.");
  const urls = [];
  for (const u of alle) {
    const s = sicher(u);
    if (!s) hinweise.push(`Sitemap nennt ${u}, das wird hier nicht abgerufen (fremde Adresse oder gesperrter Bereich).`);
    else if (!urls.includes(s)) urls.push(s);
  }
  melden(`${urls.length} Seiten in der Sitemap, Prüfung läuft.`);

  /* ---------- Jede Seite ---------- */

  const titel = new Map();
  const beschreibungen = new Map();
  const interneLinks = new Map(); // Ziel → erste Seite, auf der der Link steht
  const seitenDaten = new Map();
  const gelesen = new Map(); // Pfad → was KI-Dienste dort finden
  const nichtZitierbar = [];

  const offenSeiten = await reihe(urls, async (url) => {
    const pfad = new URL(url).pathname;
    const { status, text: html, ort } = await holen(url);
    if (status !== 200) {
      kritisch.push(`${pfad}: Status ${status}${ort ? ` → ${ort}` : ""}.`);
      seitenDaten.set(pfad, { pfad, status });
      return;
    }
    const { titel: t, beschreibung: d, kanon, robots: robotsMeta } = kopf(html);
    const h1 = (html.match(/<h1[\s>]/gi) ?? []).length;

    if (!t) kritisch.push(`${pfad}: Titel fehlt.`);
    else {
      if (t.length > 65) hinweise.push(`${pfad}: Titel hat ${t.length} Zeichen (Google zeigt etwa 60).`);
      titel.set(t, [...(titel.get(t) ?? []), pfad]);
    }
    if (!d) kritisch.push(`${pfad}: Beschreibung fehlt.`);
    else {
      if (d.length < 70 || d.length > 165) hinweise.push(`${pfad}: Beschreibung hat ${d.length} Zeichen (gut sind 110 bis 160).`);
      beschreibungen.set(d, [...(beschreibungen.get(d) ?? []), pfad]);
    }
    if (kanon !== url) kritisch.push(`${pfad}: Canonical zeigt auf ${kanon ?? "nichts"}.`);
    if (h1 !== 1) kritisch.push(`${pfad}: ${h1} Überschriften h1 (genau eine ist richtig).`);
    if (/noindex/i.test(robotsMeta)) kritisch.push(`${pfad}: steht auf noindex, obwohl sie in der Sitemap ist.`);
    if (ohneZitat(robotsMeta)) nichtZitierbar.push(pfad);
    gelesen.set(pfad, lesen(pfad, html));
    if (!/<html[^>]+lang="de"/i.test(html)) hinweise.push(`${pfad}: Sprache „de“ fehlt im html-Element.`);

    for (const [, json] of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try {
        JSON.parse(json);
      } catch {
        kritisch.push(`${pfad}: strukturierte Daten (JSON-LD) sind fehlerhaft.`);
      }
    }

    for (const [, href] of html.matchAll(/<a[^>]+href="([^"#?]+)[^"]*"/gi)) {
      if (!href.startsWith("/") || href.startsWith("//")) continue;
      const ziel = href.endsWith("/") || /\.[a-z0-9]+$/i.test(href) ? href : `${href}/`;
      if (!interneLinks.has(ziel)) interneLinks.set(ziel, pfad);
    }
    seitenDaten.set(pfad, { pfad, status, titel: t ?? "", beschreibung: d ?? "", h1 });
  });

  for (const [t, pfade] of titel) if (pfade.length > 1) kritisch.push(`Gleicher Titel „${t}“ auf ${pfade.join(", ")}.`);
  for (const [d, pfade] of beschreibungen)
    if (pfade.length > 1) hinweise.push(`Gleiche Beschreibung auf ${pfade.join(", ")}: „${d.slice(0, 60)}…“`);

  /* ---------- Interne Links ---------- */

  const geprueft = new Set(urls.map((u) => new URL(u).pathname));
  const ziele = [...interneLinks].filter(([ziel]) => !geprueft.has(ziel) && !verboten(ziel));
  const offenLinks = await reihe(ziele, async ([ziel, quelle]) => {
    const datei = /\.[a-z0-9]+$/i.test(ziel);
    const { status, text: html } = await holen(`${basis}${ziel}`, { methode: datei ? "HEAD" : "GET" });
    if (status === 404 || status === 0 || status >= 500) kritisch.push(`Defekter Link auf ${quelle}: ${ziel} (${status}).`);
    if (status !== 200 || datei) return;
    /* Seiten, die mit Absicht fehlen (noindex wie Impressum, oder alte Adressen, die auf eine neue Seite zeigen),
       sind keinen Hinweis wert */
    const { kanon, robots: robotsMeta } = kopf(html);
    if (/noindex/i.test(robotsMeta) || (kanon && kanon !== `${basis}${ziel}`)) return;
    hinweise.push(`${ziel} ist erreichbar, steht aber nicht in der Sitemap.`);
  });
  if (offenSeiten || offenLinks)
    hinweise.push(`Prüfung nach ${gesamtMinuten} Minuten beendet: ${offenSeiten} Seiten und ${offenLinks} Linkziele nicht mehr geprüft.`);

  /* ---------- Ergebnis ---------- */

  const jeSeite = aufbau(gelesen);
  const reihenfolge = urls.map((u) => new URL(u).pathname).filter((p) => seitenDaten.has(p));
  return {
    zeit: new Date().toISOString(),
    basis,
    dauerSekunden: Math.round((Date.now() - beginn) / 1000),
    sitemap: sitemap.status === 200 ? sitemapStand(urls.map((u) => new URL(u).pathname)) : null,
    seiten: reihenfolge.map((p) => ({ ...seitenDaten.get(p), ...(jeSeite.has(p) ? { ki: jeSeite.get(p) } : {}) })),
    ki: { gesperrt: robots.status === 200 ? gesperrteDienste(robots.text, [...gelesen.keys()]) : [], nichtZitierbar },
    linkziele: interneLinks.size,
    kritisch,
    hinweise,
  };
}

/* Bericht als Datei speichern, ohne halbe Dateien bei einem Absturz */
export function speichern(bericht, datei) {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const zwischen = `${datei}.${process.pid}.neu`;
  fs.writeFileSync(zwischen, `${JSON.stringify(bericht, null, 2)}\n`);
  fs.renameSync(zwischen, datei);
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const b = await livePruefung({ melden: (t) => console.log(t) });
  console.log(`${b.seiten.length} Seiten, ${b.linkziele} interne Linkziele, ${b.dauerSekunden} s.`);
  console.log(b.kritisch.length ? `Kritisch (${b.kritisch.length}):\n${b.kritisch.map((x) => `- ${x}`).join("\n")}` : "Keine kritischen Fehler.");
  console.log(b.hinweise.length ? `Hinweise (${b.hinweise.length}):\n${b.hinweise.map((x) => `- ${x}`).join("\n")}` : "Keine Hinweise.");
  const ziel = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;
  if (ziel) speichern(b, ziel);
  process.exitCode = b.kritisch.length ? 1 : 0;
}
