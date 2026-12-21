/* KI-Suche: Google-Zahlen, Protokoll, Aufbau der Seiten, Warnungen. Ohne Netz und ohne echtes Protokoll.
   Die Website liegt bei All-Inkl und hat kein eigenes Protokoll. Der Teil zum Protokoll läuft nur, wenn
   SEO_KI_PROTOKOLL gesetzt ist, und ist hier trotzdem geprüft, damit er nicht kaputtgeht. */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import zlib from "node:zlib";
import { aufbau, darf, gesperrteDienste, kurzeAntwort, lesen } from "../pruefung/ki-aufbau.mjs";
import { intelligence } from "../../seo-center/intelligence.mjs";
import { auffrischen } from "../../seo-center/server.mjs";
import { searchConsole } from "../anbindungen/searchconsole.mjs";
import { heute, tageZurueck } from "../kern/db.mjs";
import { aufbauMerken, kiUebersicht, kiZahlenHolen, OHNE_PROTOKOLL, warnungen } from "../module/ki-suche.mjs";
import { anbindungen, lauf } from "../orchester.mjs";
import { testGsc, testKontext } from "./hilfe.mjs";

const CHATGPT = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot";
const MENSCH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1";
const zeile = (tag, adresse, { status = 200, von = "", programm = CHATGPT, methode = "GET" } = {}) => JSON.stringify({ zeit: `${tag}T12:00:00+00:00`, methode, adresse, status, von, programm });
const geprueft = (ki = { gesperrt: [], nichtZitierbar: [] }) => ({ ki, seiten: [{ pfad: "/", titel: "Start", ki: { antwort: true, fragen: 0, quellen: 0, ratgeber: false } }, { pfad: "/ratgeber/evb-nummer/", titel: "eVB-Nummer", ki: { antwort: true, fragen: 3, quellen: 0, ratgeber: true } }] });
const protokoll = (...dateien) => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-ki-"));
  for (const [name, zeilen] of dateien) fs.writeFileSync(path.join(ordner, name), name.endsWith(".gz") ? zlib.gzipSync(zeilen.join("\n")) : `${zeilen.join("\n")}\n`);
  return path.join(ordner, "kfz.log");
};
const testKi = (werte) => ({ ki: async () => ({ tage: werte, seiten: werte.map((w) => ({ ...w, seite: "https://kfz-zulassungsprofis.de/ratgeber/evb-nummer/" })) }) });
const tageswerte = (n, f) => [...Array(n)].map((_, i) => ({ datum: tageZurueck(i + 3), ...f(i) }));

test("Protokoll: zählt echte Seiten, erkennt Besuche, speichert nichts doppelt", async () => {
  const [gestern, davor] = [tageZurueck(1), tageZurueck(2)];
  const datei = protokoll(
    ["kfz.log", [
      zeile(gestern, "/ratgeber/evb-nummer/"), zeile(gestern, "/ratgeber/evb-nummer/?utm_source=chatgpt.com"), zeile(gestern, "/ratgeber/evb-nummer/", { status: 403 }), zeile(gestern, "/ratgeber/evb-nummer", { status: 301 }),
      zeile(gestern, "/.env", { status: 404 }), zeile(gestern, "/wp-config.php"), zeile(gestern, "/", { methode: "HEAD" }), "kaputt {",
      zeile(gestern, "/ratgeber/evb-nummer/?utm_source=chatgpt.com", { programm: MENSCH }), zeile(gestern, "/", { programm: MENSCH, von: "https://www.perplexity.ai/" }),
      zeile(gestern, "/", { programm: MENSCH, von: "https://nichtchatgpt.com/" }), zeile(gestern, "/", { programm: "FinseoBot/1.0", von: "https://chatgpt.com/" }),
    ]],
    ["kfz.log.1.gz", [zeile(davor, "/", { programm: "PerplexityBot/1.0" })]],
    ["anderes.log", [zeile(gestern, "/")]]
  );
  const k = await testKontext({ kiProtokoll: datei });
  aufbauMerken(k.db, geprueft());
  await kiZahlenHolen(k);
  await kiZahlenHolen(k);
  assert.deepEqual(k.db.alle("SELECT dienst, seite, gelesen, abgewiesen FROM ki_abrufe ORDER BY dienst").map((x) => Object.values(x)), [["ChatGPT-User", "/ratgeber/evb-nummer/", 2, 1], ["PerplexityBot", "/", 1, 0]]);
  assert.deepEqual(k.db.alle("SELECT von, seite, n FROM ki_besuche ORDER BY von").map((x) => Object.values(x)), [["ChatGPT", "/ratgeber/evb-nummer/", 1], ["Perplexity", "/", 1]]);
  const u = kiUebersicht(k, 28);
  assert.equal(u.zugriffe.seit, davor);
  assert.equal(u.zugriffe.dienste.find((d) => d.id === "ChatGPT-User").vorher, null, "ohne vollen Zeitraum davor kein Vergleich");
  fs.writeFileSync(datei, `${zeile(gestern, "/")}\n`);
  await kiZahlenHolen(k);
  assert.equal(k.db.eine("SELECT gelesen FROM ki_abrufe WHERE dienst = 'ChatGPT-User'").gelesen, 2, "ein angeschnittener Tag ersetzt keinen vollständigen");
});

test("Google: fragt nur den Bereich KI-Antworten ab, ohne Suchanfragen", async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-ki-"));
  const { generateKeyPairSync } = await import("node:crypto");
  fs.writeFileSync(path.join(ordner, "konto.json"), JSON.stringify({ client_email: "test@example.org", private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }) }));
  const gefragt = [];
  const g = searchConsole("https://kfz-zulassungsprofis.de/", { SEO_GOOGLE_DIENSTKONTO: path.join(ordner, "konto.json") }, async (url, o) => {
    if (url.includes("oauth2")) return Response.json({ access_token: "x", expires_in: 3600 });
    const b = JSON.parse(o.body);
    gefragt.push(b);
    return Response.json({ rows: [{ keys: ["2026-12-01", "https://kfz-zulassungsprofis.de/"].slice(0, b.dimensions.length), clicks: 1, impressions: 5 }] });
  });
  assert.deepEqual(await g.ki("2026-12-01", "2026-12-02"), { tage: [{ datum: "2026-12-01", klicks: 1, impressionen: 5 }], seiten: [{ datum: "2026-12-01", seite: "https://kfz-zulassungsprofis.de/", klicks: 1, impressionen: 5 }] });
  assert.ok(gefragt.length === 2 && gefragt.every((b) => b.scope === "GENERATIVE_AI" && !b.dimensions.includes("query")));
});

test("Google-Zahlen: Vergleich nur mit vollem Zeitraum davor, Warnung bei Einbruch, Ausfall behält den Stand", async () => {
  const k = await testKontext({ gsc: testKi(tageswerte(20, (i) => ({ klicks: i < 7 ? 0 : 2, impressionen: i < 7 ? 10 : 50 }))) });
  await kiZahlenHolen(k);
  const sieben = kiUebersicht(k, 7).google;
  assert.deepEqual([{ ...sieben.jetzt }, { ...sieben.vorher }], [{ klicks: 0, impressionen: 70 }, { klicks: 14, impressionen: 350 }]);
  assert.equal(sieben.aussagekraeftig, false, "70 Impressionen sind zu wenig für einen Vergleich");
  assert.equal(sieben.verlauf.length, 7);
  assert.equal(kiUebersicht(k, 28).google.vorher, null);
  assert.match(warnungen(k.db)[0].titel, /seltener in Googles KI-Antworten/);
  await kiZahlenHolen({ ...k, gsc: { ki: async () => { throw new Error("Search Console antwortet mit 500."); } } });
  const danach = kiUebersicht(k, 7).google;
  assert.match(danach.fehler, /500/);
  assert.equal(danach.jetzt.impressionen, 70);
  const leer = await testKontext({ gsc: testKi([]) });
  await kiZahlenHolen(leer);
  assert.equal(kiUebersicht(leer, 28).google.leer, true, "keine Zahlen ist etwas anderes als nicht verbunden");
});

test("Aufbau: Ratgeber brauchen den Kasten „Kurz gesagt“, eigene Links und Netzwerke sind keine Quellen", () => {
  const p = "Wir übernehmen die Zulassung Ihres Fahrzeugs, Sie schicken die Unterlagen einfach als Foto.";
  const kurz = "Die eVB-Nummer ist die elektronische Versicherungsbestätigung. Ihre Versicherung schickt sie Ihnen, und ohne sie lässt sich kein Fahrzeug zulassen.";
  const fuss = '<h2>Haben Sie Fragen?</h2><a href="https://kfz-zulassungsprofis.de/kontakt/">Kontakt</a><a href="https://wa.me/49">WhatsApp</a>';
  const seiten = new Map([
    ["/leistungen/neuzulassung/", `<h1>A</h1><p>Kurz.</p><p>${p}</p><h2>Was brauche ich?</h2><h3>Wie läuft das ab?</h3><a href="https://www.kfz-zulassungsprofis.de/ratgeber/">Ratgeber</a>${fuss}`],
    ["/ratgeber/b/", `<h1>B</h1><p>${p}</p><article><h2>Reicht das?</h2></article>${fuss}`],
    ["/ratgeber/c/", `<h1>C</h1><p>${p}</p><article class="x"><section aria-labelledby="kurz-gesagt"><h2 id="kurz-gesagt">Kurz gesagt</h2><p>${kurz}</p></section></article><p>Offizielle Quellen: <a href="https://www.kba.de/x">KBA</a></p>${fuss}<script type="application/ld+json">[{"@type":"Question"},{"@type":"Question"}]</script>`],
    ["/d/", `<h1>D</h1><p>${"Wort ".repeat(80)}.</p>${fuss}`],
  ].map(([pfad, html]) => [pfad, lesen(pfad, html)]));
  assert.deepEqual([...aufbau(seiten)].map(([pfad, s]) => [pfad, ...Object.values(s)]), [["/leistungen/neuzulassung/", true, 2, 0, false], ["/ratgeber/b/", false, 0, 0, true], ["/ratgeber/c/", true, 2, 1, true], ["/d/", false, 0, 0, false]]);
  assert.equal(kurzeAntwort("Wir haben am 9. Dezember 2026 begonnen. Die Arbeit dauert bis zum 1. Oktober. Danach ist alles online."), true, "Datum ist kein Satzende");
});

test("robots.txt: eigene Gruppe vor *, längster Pfad gewinnt, Lernmaterial ist keine Warnung", () => {
  const r = "User-agent: *\nAllow: /\nDisallow: /intern/\n\nUser-agent: GPTBot\nUser-agent: OAI-SearchBot\nDisallow: /\nAllow: /bremen/ # bleibt offen\n";
  assert.equal(darf(r, "ChatGPT-User", "/"), true);
  assert.equal(darf(r, "ChatGPT-User", "/intern/x"), false);
  assert.equal(darf(r, "OAI-SearchBot", "/bremen/"), true);
  assert.deepEqual(gesperrteDienste(r, ["/", "/bremen/"]), [{ id: "OAI-SearchBot", anbieter: "ChatGPT", pfade: ["/"] }]);
  assert.equal(darf("", "GPTBot", "/"), true);
});

test("Warnungen: gesperrt, nicht zitierbar, und mit Protokoll auch abgewiesen und weniger Abrufe", async () => {
  const k = await testKontext();
  aufbauMerken(k.db, geprueft());
  assert.deepEqual(warnungen(k.db), []);
  aufbauMerken(k.db, geprueft({ gesperrt: [{ id: "OAI-SearchBot", anbieter: "ChatGPT", pfade: ["/"] }], nichtZitierbar: ["/bremen/"] }));
  for (let i = 1; i <= 16; i++) k.db.tun("INSERT INTO ki_abrufe VALUES (?, 'ChatGPT-User', '/', ?, ?)", tageZurueck(i), i <= 7 ? 2 : 20, i === 1 ? 12 : 0);
  k.db.tun("INSERT INTO ki_stand (quelle, zeit, seit) VALUES ('protokoll', ?, ?)", new Date().toISOString(), tageZurueck(16));
  assert.deepEqual(warnungen(k.db).map((w) => w.titel.split(" ").slice(0, 3).join(" ")), ["robots.txt sperrt OAI-SearchBot", "Google darf aus", "Der Server weist", "ChatGPT, Claude und"]);
  /* Ohne Protokoll (All-Inkl) gibt es keine Warnung zu Sperren durch den Server oder weniger Abrufen */
  assert.deepEqual(warnungen(k.db, { protokoll: false }).map((w) => w.titel.split(" ").slice(0, 3).join(" ")), ["robots.txt sperrt OAI-SearchBot", "Google darf aus"]);
});

test("Auffrischen ohne Zeitplan: holt auch die normalen Google-Zahlen, ein Ausfall hält den Rest nicht auf", async () => {
  const google = { ...testGsc("/ratgeber/evb-nummer/", "evb nummer"), ...testKi(tageswerte(20, () => ({ klicks: 1, impressionen: 20 }))) };
  const k = await testKontext({ gsc: google });
  await auffrischen(k);
  assert.ok(k.db.eine("SELECT MAX(datum) AS d FROM gsc_summen").d >= tageZurueck(3), "sonst bleibt der Zeitraum der KI-Suche stehen");
  assert.equal(kiUebersicht(k, 7).google.bis, tageZurueck(3));
  const ohne = await testKontext({ gsc: { ...google, summen: async () => { throw new Error("Search Console antwortet mit 500."); } } });
  await auffrischen(ohne);
  assert.equal(kiUebersicht(ohne, 7).google.jetzt.impressionen, 140);
});

test("Center und täglicher Lauf ohne Protokolldatei: „nicht verfügbar“, kein Fehler, keine Warnung, keine Zahlen", async () => {
  const k = await testKontext({ kiProtokoll: null, technikBericht: async () => ({ ...geprueft(), kritisch: [], hinweise: [] }) });
  const r = await lauf(k, "taeglich");
  assert.equal(r.status, "fertig");
  const si = intelligence(k);
  const d = si.finden("GET", "/api/si/ki/28").tun({}, {});
  assert.deepEqual([d.google, d.zugriffe, d.verbunden, d.warnungen], [null, null, { google: false, protokoll: false }, []]);
  assert.equal(d.protokollHinweis, OHNE_PROTOKOLL);
  assert.equal(anbindungen(k).find((a) => a.name.startsWith("Zugriffsprotokoll")).verfuegbar, false, "im Center „nicht verfügbar“, nicht „nicht verbunden“");
  assert.match(d.protokollHinweis, /^nicht verfügbar/);
  assert.deepEqual(d.aufbau.seiten.map((s) => [s.seite, s.fehlt]), [["/", ["Fragen"]], ["/ratgeber/evb-nummer/", ["Quellen"]]]);
  assert.throws(() => si.finden("GET", "/api/si/ki/5").tun({}, {}), /Zeitraum/);
  /* Nur Google ist ein Hinweis. Dass es kein Protokoll gibt, ist bei All-Inkl kein Fehler. */
  assert.equal(k.db.eine("SELECT COUNT(*) AS n FROM protokoll WHERE modul = 'KI-Suche' AND stufe = 'hinweis'").n, 1);
  assert.equal(k.db.eine("SELECT COUNT(*) AS n FROM protokoll WHERE modul = 'KI-Suche' AND stufe = 'fehler'").n, 0);
  assert.equal(k.db.eine("SELECT COUNT(*) AS n FROM ki_abrufe").n + k.db.eine("SELECT COUNT(*) AS n FROM ki_besuche").n, 0, "keine erfundenen Zahlen");
  assert.ok(heute() >= d.aufbau.zeit.slice(0, 10));
});

test("ohne SEO_KI_PROTOKOLL gibt es kein Protokoll, auch keinen vorgegebenen Pfad", async () => {
  const { kontext } = await import("../orchester.mjs");
  const { ladeEinstellungen } = await import("../kern/einstellungen.mjs");
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-ki-"));
  const ohne = await kontext({ umgebung: { HOME: ordner }, ersatz: { einstellungen: ladeEinstellungen({ SEO_DATEN: ordner }), gsc: null, ki: null } });
  assert.equal(ohne.kiProtokoll, null);
  const datei = protokoll(["kfz.log", [zeile(tageZurueck(1), "/")]]);
  const mit = await kontext({ umgebung: { HOME: ordner, SEO_KI_PROTOKOLL: datei }, ersatz: { einstellungen: ladeEinstellungen({ SEO_DATEN: ordner }), gsc: null, ki: null } });
  assert.equal(mit.kiProtokoll, datei);
  const fehlt = await testKontext({ kiProtokoll: path.join(ordner, "gibt-es-nicht.log") });
  aufbauMerken(fehlt.db, geprueft());
  await kiZahlenHolen(fehlt);
  assert.equal(fehlt.db.eine("SELECT COUNT(*) AS n FROM ki_abrufe").n, 0, "eine fehlende Datei ergibt keine Zahlen");
});
