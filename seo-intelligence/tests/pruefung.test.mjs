/* Prüfung der Live-Seite: mit einer nachgebauten Website, ohne Netz. Gesperrte Bereiche werden nie abgerufen,
   es gibt nur GET und HEAD, und der Stand aus der Sitemap kommt bei der Website-Anbindung an. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { livePruefung, NIE_ABRUFEN, sitemapStand } from "../pruefung/pruefen.mjs";
import { testKontext } from "./hilfe.mjs";

const B = "https://kfz-zulassungsprofis.de";
const seite = (pfad, { titel = `Seite ${pfad} | KFZ-Zulassungsprofis`, links = "", robots = "index,follow" } = {}) =>
  `<!doctype html><html lang="de"><head><title>${titel}</title><meta name="description" content="${"Beschreibung für die Seite ".repeat(5)}${pfad}"><meta name="robots" content="${robots}"><link rel="canonical" href="${B}${pfad}"></head><body><h1>Titel</h1><p>Wir übernehmen die Zulassung Ihres Fahrzeugs, Sie schicken die Unterlagen einfach als Foto.</p>${links}</body></html>`;

function website() {
  const abgerufen = [];
  const pfade = ["/", "/leistungen/neuzulassung/", "/ratgeber/evb-nummer/", "/ratgeber/auto-anmelden-unterlagen/"];
  const antworten = new Map([
    ["/robots.txt", "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://kfz-zulassungsprofis.de/sitemap.xml\n"],
    ["/sitemap.xml", `<urlset>${[...pfade, "/seo/", "/api/preise/", "https://fremd.example/x/", "/ratgeber/evb-nummer/?utm=1"].map((p) => `<loc>${p.startsWith("http") ? p : B + p}</loc>`).join("")}</urlset>`],
    ...pfade.map((p) => [p, seite(p, { links: '<a href="/kontakt">Kontakt</a><a href="/api/x/">API</a><a href="/_next/static/a.js">JS</a><a href="/analytics/">A</a><a href="/fehlt/">Weg</a><a href="/logo.svg">Logo</a>' })]),
    ["/kontakt/", seite("/kontakt/", { robots: "noindex" })],
    ["/logo.svg", ""],
  ]);
  return {
    abgerufen,
    holen: async (url, { methode = "GET" } = {}) => {
      const u = new URL(url);
      abgerufen.push([methode, u.pathname + u.search]);
      return antworten.has(u.pathname) ? { status: 200, text: methode === "HEAD" ? "" : antworten.get(u.pathname) } : { status: 404, text: "" };
    },
  };
}

test("Live-Prüfung: nie /api/, /analytics/, /seo/, /_next/, nur GET und HEAD, keine fremden Adressen, ohne Anhang", async () => {
  const w = website();
  const b = await livePruefung({ basis: B, pauseMs: 0, holen: w.holen });
  assert.deepEqual(NIE_ABRUFEN, ["/api/", "/analytics/", "/seo/", "/_next/"]);
  for (const [methode, pfad] of w.abgerufen) {
    assert.ok(["GET", "HEAD"].includes(methode), methode);
    assert.ok(!NIE_ABRUFEN.some((p) => pfad.startsWith(p)), pfad);
    assert.ok(!pfad.includes("?"), pfad);
  }
  assert.equal(w.abgerufen.filter(([, p]) => p === "/ratgeber/evb-nummer/").length, 1, "jede Seite nur einmal");
  assert.deepEqual(w.abgerufen.find(([, p]) => p === "/logo.svg"), ["HEAD", "/logo.svg"], "Dateien nur mit HEAD");
  assert.deepEqual(b.sitemap, { leistungen: ["neuzulassung"], ratgeber: ["auto-anmelden-unterlagen", "evb-nummer"], anzahl: 4 });
  assert.match(b.kritisch.join("\n"), /Defekter Link auf \/: \/fehlt\/ \(404\)/);
  assert.match(b.hinweise.join("\n"), /Sitemap nennt https:\/\/kfz-zulassungsprofis\.de\/seo\/, das wird hier nicht abgerufen/);
  assert.doesNotMatch(b.hinweise.join("\n"), /\/kontakt\/ ist erreichbar/, "noindex-Seiten fehlen mit Absicht in der Sitemap");
  assert.equal(b.seiten.length, 4);
  assert.equal(b.seiten[0].ki.antwort, true);
});

test("Live-Prüfung: Stand aus der Sitemap schützt die festen Ratgeber, auch ohne Datei", async () => {
  const k = await testKontext({}, {}, { stand: null });
  assert.match(k.website.regeln.pruefeSeite({}).join("\n"), /Stand der Website unbekannt/);
  const b = await livePruefung({ basis: B, pauseMs: 0, holen: website().holen });
  k.website.ausBericht(b);
  assert.deepEqual(k.website.belegteAdressen(), ["auto-anmelden-unterlagen", "evb-nummer"]);
  assert.doesNotMatch(k.website.regeln.pruefeSeite({}).join("\n"), /Stand der Website unbekannt/);
  assert.deepEqual(sitemapStand(["/", "/ratgeber/", "/ratgeber/a/", "/ratgeber/a/b/", "/leistungen/x/"]), { leistungen: ["x"], ratgeber: ["a"], anzahl: 5 });
});
