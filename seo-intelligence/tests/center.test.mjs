/* SEO Center: Anmeldung, Rollen, Schutz vor fremden Websites. Läuft auf einem freien Port. */
import assert from "node:assert/strict";
import http from "node:http";
import { after, beforeEach, test } from "node:test";
import { merken } from "../module/keywords.mjs";
import { eintrag, testKontext } from "./hilfe.mjs";

const SCHLUESSEL = "t".repeat(40);
const { seoCenter } = await import("../../seo-center/server.mjs");
const k = await testKontext();
const server = await seoCenter({ k });
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const { port } = server.address();
after(() => server.close());
beforeEach(() => {
  for (const n of ["SEO_MODUS", "SEO_NUR_LESEN", "SEO_PROXY_SCHLUESSEL", "SEO_ROLLEN"]) delete process.env[n];
});

const rufe = (methode, pfad, { kopf = {}, daten } = {}) =>
  new Promise((gut, schlecht) => {
    const r = http.request({ host: "127.0.0.1", port, method: methode, path: pfad, headers: { ...(daten ? { "Content-Type": "application/json", "X-SEO-Center": "1" } : {}), ...kopf } }, (a) => {
      let t = "";
      a.on("data", (x) => (t += x)).on("end", () => gut({ status: a.statusCode, kopf: a.headers, text: t }));
    });
    r.on("error", schlecht);
    r.end(daten && JSON.stringify(daten));
  });
const idee = { begriff: "Testbegriff für den Zugang", ziel_art: "ratgeber" };

test("am Mac: Oberfläche geht, mit strengen Sicherheitsregeln und ohne Index", async () => {
  const a = await rufe("GET", "/");
  assert.equal(a.status, 200);
  assert.match(a.kopf["content-security-policy"], /default-src 'none'/);
  assert.match(a.kopf["x-robots-tag"], /noindex/);
  assert.equal(a.kopf["cache-control"], "no-store");
  for (const p of ["/api/si/uebersicht", "/api/si/keywords", "/api/si/inhalte", "/api/si/agent", "/api/si/berichte"]) assert.equal((await rufe("GET", p)).status, 200, p);
});

test("fremde Websites kommen nicht durch", async () => {
  assert.equal((await rufe("GET", "/api/si/uebersicht", { kopf: { Host: "boese.example:3720" } })).status, 401);
  assert.equal((await rufe("POST", "/api/si/keywords", { daten: idee, kopf: { "X-SEO-Center": "" } })).status, 403);
  assert.equal((await rufe("POST", "/api/si/keywords", { daten: idee, kopf: { Origin: "https://boese.example" } })).status, 403);
  assert.equal((await rufe("POST", "/api/si/keywords", { daten: idee, kopf: { "Content-Type": "text/plain" } })).status, 400);
  assert.equal((await rufe("GET", "/../.env")).status, 404);
  assert.equal((await rufe("GET", "/server.mjs")).status, 404);
});

test("online nur ansehen: lesen ja, ändern nein", async () => {
  process.env.SEO_NUR_LESEN = "1";
  assert.equal((await rufe("GET", "/api/si/inhalte", { kopf: { Host: "seo.kfz-zulassungsprofis.de" } })).status, 200);
  assert.equal((await rufe("POST", "/api/si/keywords", { daten: idee })).status, 403);
  assert.equal((await rufe("POST", "/api/pruefen", { daten: {} })).status, 403);
});

test("online mit Rollen: Der Name zählt nur mit dem Geheimnis von nginx", async () => {
  Object.assign(process.env, { SEO_MODUS: "server", SEO_PROXY_SCHLUESSEL: SCHLUESSEL, SEO_ROLLEN: "sezer=freigabe,redaktion=redaktion" });
  const als = (name, schluessel = SCHLUESSEL, herkunft = "https://seo.kfz-zulassungsprofis.de") => ({ "X-Remote-User": name, "X-SEO-Proxy": schluessel, Origin: herkunft });
  assert.equal((await rufe("GET", "/api/si/inhalte")).status, 401);
  assert.equal((await rufe("GET", "/", { kopf: als("sezer", "falsch") })).status, 401);
  assert.equal((await rufe("GET", "/api/si/inhalte", { kopf: als("gast") })).status, 200);
  assert.equal((await rufe("POST", "/api/si/keywords", { daten: idee, kopf: als("gast") })).status, 403);
  const { id } = JSON.parse((await rufe("POST", "/api/si/keywords", { daten: idee, kopf: als("redaktion") })).text);
  const i = JSON.parse((await rufe("POST", `/api/si/keywords/${id}/idee`, { daten: {}, kopf: als("redaktion") })).text);
  assert.equal((await rufe("POST", `/api/si/inhalte/${i.id}/veroeffentlichen`, { daten: {}, kopf: als("redaktion") })).status, 403);
  assert.equal((await rufe("POST", `/api/si/inhalte/${i.id}/veroeffentlichen`, { daten: {}, kopf: als("sezer") })).status, 409, "ohne Freigabe nicht");
  /* Nur die eigene Adresse darf etwas ändern, auch nicht die Website selbst oder das Center von qontex.de */
  for (const fremd of ["https://kfz-zulassungsprofis.de", "https://qontex.de", "http://seo.kfz-zulassungsprofis.de", "https://seo.kfz-zulassungsprofis.de.boese.example"])
    assert.equal((await rufe("POST", "/api/si/keywords", { daten: idee, kopf: als("redaktion", SCHLUESSEL, fremd) })).status, 403, fremd);
  assert.equal((await rufe("POST", "/api/si/keywords", { daten: { begriff: "Noch ein Begriff" }, kopf: als("redaktion") })).status, 200, "die eigene Adresse geht");
  process.env.SEO_PROXY_SCHLUESSEL = "kurz";
  assert.equal((await rufe("GET", "/", { kopf: als("sezer") })).status, 500, "zu kurzes Geheimnis: lieber gar nicht");
});

test("jede Adresse, die etwas ändert, braucht mehr als Ansicht", async () => {
  const { intelligence } = await import("../../seo-center/intelligence.mjs");
  const { routen } = intelligence(k);
  for (const r of routen) assert.ok(r.methode === "GET" ? r.rolle === "ansicht" : ["redaktion", "freigabe"].includes(r.rolle), r.regex.source);
  for (const weg of ["freigeben", "ablehnen", "planen", "veroeffentlichen"]) assert.equal(routen.find((r) => r.regex.source.includes(weg)).rolle, "freigabe", weg);
});

test("Text von Hand: Adresse bleibt, Prüfung läuft ohne Claude, nur Felder von inhalte/ratgeber.json", async () => {
  const kw = merken(k.db, { begriff: "Handarbeit ohne KI", herkunft: "Hand", zielArt: "ratgeber" });
  assert.equal((await rufe("POST", `/api/si/keywords/${merken(k.db, { begriff: "eVB Nummer", herkunft: "Hand", zielArt: "ratgeber" }).id}/idee`, { daten: {} })).status, 409, "feste Ratgeber-Adresse ist belegt");
  const { id } = JSON.parse((await rufe("POST", `/api/si/keywords/${kw.id}/idee`, { daten: {} })).text);
  const seite = { ...eintrag(), slug: "andere-adresse" };
  assert.equal((await rufe("POST", `/api/si/inhalte/${id}/text`, { daten: { daten: seite } })).status, 200);
  const d = JSON.parse((await rufe("GET", `/api/si/inhalte/${id}`)).text);
  assert.equal(d.fassung.daten.slug, "handarbeit-ohne-ki");
  assert.equal(d.inhalt.status, "In Bearbeitung");
  const ohneBegriff = { ...seite };
  delete ohneBegriff.suchbegriff;
  delete ohneBegriff.datePublished;
  assert.equal((await rufe("POST", `/api/si/inhalte/${id}/text`, { daten: { daten: { ...ohneBegriff, quelle: "hand" } } })).status, 200);
  const ergaenzt = JSON.parse((await rufe("GET", `/api/si/inhalte/${id}`)).text).fassung.daten;
  assert.equal(ergaenzt.suchbegriff, d.suchbegriff.begriff, "Bekanntes ergänzt der Server");
  assert.equal(ergaenzt.quelle, "seo-center");
  assert.match(ergaenzt.datePublished, /^\d{4}-\d{2}-\d{2}$/);
  const fremdesFeld = await rufe("POST", `/api/si/inhalte/${id}/text`, { daten: { daten: { ...seite, art: "landingpage" } } });
  assert.equal(fremdesFeld.status, 409);
  assert.match(fremdesFeld.text, /art/);
  assert.equal((await rufe("POST", `/api/si/inhalte/${id}/briefing`, { daten: {} })).status, 409, "ohne Claude klare Absage");
});
