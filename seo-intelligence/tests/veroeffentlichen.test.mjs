/* Veröffentlichen über git: gegen ein Repo in einem Testordner, ohne Netz und ohne echten Schlüssel.
   Geschrieben wird nur inhalte/ratgeber.json, im Format der Website (zwei Leerzeichen, Zeilenende am Schluss). */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { AUTOR, dateiMitEintrag, veroeffentlicher } from "../anbindungen/veroeffentlichen.mjs";
import { eintrag } from "./hilfe.mjs";

const git = (ordner, ...a) => execFileSync("git", ["-C", ordner, "-c", "user.name=Test", "-c", "user.email=test@example.org", "-c", "commit.gpgsign=false", ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
const fest = { slug: "fest-von-hand", title: "Ein Eintrag, den jemand von Hand geschrieben hat", quelle: "redaktion" };

function testRepo(anfang = "[]\n") {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-git-"));
  const [arbeit, ziel] = [path.join(ordner, "arbeit"), path.join(ordner, "ziel.git")];
  fs.mkdirSync(path.join(arbeit, "inhalte"), { recursive: true });
  fs.mkdirSync(path.join(arbeit, "app"));
  fs.writeFileSync(path.join(arbeit, "inhalte/ratgeber.json"), anfang);
  fs.writeFileSync(path.join(arbeit, "inhalte/ratgeber-regeln.mjs"), "// bleibt\n");
  fs.writeFileSync(path.join(arbeit, "app/page.tsx"), "bleibt\n");
  git(arbeit, "init", "--quiet", "-b", "main");
  git(arbeit, "add", ".");
  git(arbeit, "commit", "--quiet", "-m", "Anfang");
  execFileSync("git", ["clone", "--quiet", "--bare", arbeit, ziel]);
  git(ziel, "config", "uploadpack.allowFilter", "true");
  return { ziel, ablage: veroeffentlicher({ veroeffentlichung: "github" }, { SEO_GIT_ADRESSE: `file://${ziel}`, PATH: process.env.PATH, HOME: ordner }) };
}
const reste = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("seo-veroeffentlichen-")).length;
const datei = (ziel) => git(ziel, "show", "main:inhalte/ratgeber.json");

test("ratgeber.json: anhängen, gleiche Adresse ersetzen, Format der Website", () => {
  const leer = dateiMitEintrag("[]\n", eintrag());
  assert.ok(leer.endsWith("}\n]\n"), "Zeilenende am Schluss");
  assert.equal(leer, `${JSON.stringify([eintrag()], null, 2)}\n`, "zwei Leerzeichen Einzug");
  const zwei = dateiMitEintrag(`${JSON.stringify([fest], null, 2)}\n`, eintrag());
  assert.deepEqual(JSON.parse(zwei).map((e) => e.slug), ["fest-von-hand", eintrag().slug], "neu kommt ans Ende, Vorhandenes bleibt unverändert");
  assert.deepEqual(JSON.parse(zwei)[0], fest);
  const ersetzt = dateiMitEintrag(zwei, eintrag({ title: "Anhänger zulassen: Unterlagen im Überblick" }));
  assert.deepEqual(JSON.parse(ersetzt).map((e) => [e.slug, e.title]), [["fest-von-hand", fest.title], [eintrag().slug, "Anhänger zulassen: Unterlagen im Überblick"]], "gleiche Adresse: an derselben Stelle ersetzt");
  assert.deepEqual(Object.keys(JSON.parse(dateiMitEintrag("[]", { ...eintrag(), art: "landingpage", veroeffentlicht: "x" }))[0]), Object.keys(eintrag()), "nur Felder der Website");
  assert.equal(dateiMitEintrag("", eintrag()), leer, "eine leere Datei ist eine leere Liste");
  assert.throws(() => dateiMitEintrag("{}", eintrag()), /Liste/);
  assert.throws(() => dateiMitEintrag("[kaputt", eintrag()), /lesbar|JSON/);
});

test("Veröffentlichen: nur inhalte/ratgeber.json, ein zweiter Klick ändert nichts, eine neue Fassung ersetzt", async () => {
  const { ziel, ablage } = testRepo(`${JSON.stringify([fest], null, 2)}\n`);
  const vorher = reste();
  const e = eintrag({ title: "Anhänger zulassen: „Unterlagen“ im Überblick" });
  await ablage.ablegen(e);
  assert.equal(git(ziel, "show", "--name-status", "--format=%an <%ae>|%s", "main"), `${AUTOR.name} <${AUTOR.email}>|SEO Center: Anhänger zulassen: „Unterlagen“ im Überblick\n\nM\tinhalte/ratgeber.json`);
  assert.equal(AUTOR.email, "seo-center@kfz-zulassungsprofis.de", "neutrale Adresse, keine Person");
  assert.equal(datei(ziel), JSON.stringify([fest, e], null, 2));
  assert.equal(git(ziel, "show", "main:app/page.tsx"), "bleibt");
  assert.equal(git(ziel, "show", "main:inhalte/ratgeber-regeln.mjs"), "// bleibt");
  await ablage.ablegen(e);
  assert.equal(git(ziel, "rev-list", "--count", "main"), "2", "unverändert: kein leerer Commit");
  await ablage.ablegen({ ...e, dateModified: "2026-12-28" });
  assert.equal(git(ziel, "rev-list", "--count", "main"), "3");
  assert.deepEqual(JSON.parse(datei(ziel)).map((x) => [x.slug, x.dateModified]), [["fest-von-hand", undefined], [e.slug, "2026-12-28"]]);
  assert.equal(reste(), vorher, "die Arbeitskopie wird aufgeräumt");
});

test("Veröffentlichen: war jemand schneller, klappt der nächste Versuch; ein gesperrtes Ziel gibt einen Fehler", async () => {
  const { ziel, ablage } = testRepo();
  const haken = path.join(ziel, "hooks/pre-receive");
  fs.mkdirSync(path.dirname(haken), { recursive: true });
  fs.writeFileSync(haken, `#!/bin/sh\n[ -f "${ziel}/einmal" ] && exit 0\ntouch "${ziel}/einmal"\nexit 1\n`, { mode: 0o755 });
  await ablage.ablegen(eintrag({ slug: "zweiter-artikel" }));
  assert.equal(git(ziel, "rev-list", "--count", "main"), "2");
  fs.writeFileSync(haken, "#!/bin/sh\nexit 1\n");
  await assert.rejects(ablage.ablegen(eintrag({ slug: "dritter-artikel" })), /git push/);
  await assert.rejects(ablage.ablegen(eintrag({ slug: "../../app/page" })), /keine gültige Adresse/);
  assert.throws(() => veroeffentlicher({ veroeffentlichung: "github" }, { SEO_GIT_SCHLUESSEL: "/gibt/es/nicht" }), /gibt es nicht/);
  assert.equal(veroeffentlicher({ veroeffentlichung: "aus" }, {}), null);
});

test("Testordner: schreibt ratgeber.json in einen Ordner, ohne git", async () => {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-ziel-"));
  const ablage = veroeffentlicher({ veroeffentlichung: "ordner" }, { SEO_ZIELORDNER: ordner });
  await ablage.ablegen(eintrag());
  await ablage.ablegen(eintrag({ slug: "zweiter-artikel" }));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(ordner, "ratgeber.json"), "utf8")).map((e) => e.slug), [eintrag().slug, "zweiter-artikel"]);
  assert.throws(() => veroeffentlicher({ veroeffentlichung: "ordner" }, {}), /SEO_ZIELORDNER/);
});
