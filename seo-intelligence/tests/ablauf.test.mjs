/* Der ganze Weg: Suchbegriff → Idee → Briefing → Text → Prüfung → Korrektur → Freigabe →
   Veröffentlichung in inhalte/ratgeber.json → Auswertung. */
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { tageZurueck, heute } from "../kern/db.mjs";
import { entscheiden, inhalt, letzteVersion, letzterPruefbericht, neueVersion, setzeStatus } from "../kern/inhalte.mjs";
import { merken } from "../module/keywords.mjs";
import { ideenAnlegen, priorisieren } from "../module/strategie.mjs";
import { bearbeiten, lauf, veroeffentlichen } from "../orchester.mjs";
import { BEGRIFF, MENSCH, SLUG, STAND, briefing, eintrag, testGsc, testKi, testKontext, text } from "./hilfe.mjs";

const faktenGut = { aussagen: [{ text: "Für den Anhänger braucht es eine eVB-Nummer", urteil: "allgemein bekannt", begruendung: "Fachwissen" }], gesamteindruck: "in Ordnung" };

async function bisZurFreigabe(k) {
  merken(k.db, { begriff: BEGRIFF, herkunft: "Hand", angebot: "/leistungen/neuzulassung/", zielArt: "ratgeber" });
  priorisieren(k);
  const [id] = ideenAnlegen(k).angelegt;
  return { id, ergebnis: await bearbeiten(k, id) };
}

test("vom Suchbegriff bis zur Auswertung", async () => {
  const erfunden = text({ antwort: "Schon über 5000 zufriedene Kunden haben ihren Anhänger mit uns zugelassen. Sie brauchen dafür nur die Fahrzeugpapiere, den Ausweis und eine eVB-Nummer." });
  const ki = testKi(briefing, erfunden, text(), faktenGut);
  const k = await testKontext({ ki });

  const { id, ergebnis } = await bisZurFreigabe(k);
  assert.equal(ergebnis.bestanden, true, ergebnis.kritisch.join("\n"));
  assert.equal(inhalt(k.db, id).status, "Bereit zur Freigabe");
  /* Die erste Fassung hatte erfundene Zahlen. Sie ist aufgehalten und einmal korrigiert worden. */
  assert.equal(letzteVersion(k.db, id).version, 2);
  const erster = k.db.eine("SELECT p.* FROM pruefberichte p JOIN versionen v ON v.id = p.version_id WHERE v.version = 1");
  assert.equal(erster.bestanden, 0);
  assert.match(erster.kritisch, /Zahl über das Unternehmen/);
  assert.match(ki.gefragt[2].auftrag, /DAS MUSS GEÄNDERT WERDEN/);

  /* Der Entwurf ist genau ein Eintrag für inhalte/ratgeber.json. Was es nicht gibt, hat das Programm entfernt. */
  const d = letzteVersion(k.db, id).daten;
  assert.deepEqual(Object.keys(d), ["slug", "title", "description", "datePublished", "dateModified", "sections", "faq", "relatedServices", "relatedGuides", "keywords", "antwort", "suchbegriff", "quelle"]);
  assert.equal(d.slug, SLUG);
  assert.equal(d.quelle, "seo-center");
  assert.deepEqual(d.relatedServices, ["neuzulassung"]);
  assert.deepEqual(d.relatedGuides, ["evb-nummer"]);
  assert.deepEqual(d.sections[3].links, [{ href: "/leistungen/neuzulassung/", label: "Neuzulassung beauftragen" }]);
  assert.equal(d.sections[1].list, undefined, "leere Listen kommen nicht in die Datei");

  /* Nichts geht ohne Mensch online */
  await assert.rejects(veroeffentlichen(k, id, MENSCH), /erst nach der Freigabe/);
  assert.throws(() => entscheiden(k.db, id, "freigegeben", { name: "Agent", art: "programm" }), /nur ein Mensch/);
  assert.throws(() => setzeStatus(k.db, id, "Freigegeben", { name: "Agent", art: "programm" }), /nur ein Mensch/);
  assert.equal(k.abgelegt.length, 0);

  entscheiden(k.db, id, "freigegeben", MENSCH, "gelesen", 2);
  const { pfad } = await veroeffentlichen(k, id, MENSCH);
  assert.equal(pfad, `/ratgeber/${SLUG}/`);
  assert.equal(k.abgelegt[0].datePublished, heute());
  assert.equal(k.abgelegt[0].dateModified, heute());
  assert.equal(inhalt(k.db, id).status, "Veröffentlicht");
  assert.equal(k.db.eine("SELECT status FROM keywords WHERE begriff = ?", BEGRIFF).status, "abgedeckt");
  const datei = JSON.parse(fs.readFileSync(k.ratgeberDatei, "utf8"));
  assert.deepEqual(datei.map((e) => e.slug), [SLUG]);

  /* Auswertung: Deutschland getrennt, Empfehlung mit Beleg */
  k.gsc = testGsc(pfad, BEGRIFF);
  const r = await lauf(k, "taeglich");
  assert.equal(r.status, "fertig", r.fehler.join("\n"));
  const e = k.db.eine("SELECT * FROM empfehlungen WHERE seite = ?", pfad);
  assert.equal(e.art, "ausbauen");
  assert.equal(JSON.parse(e.belege).impressionen, 28 * 21);
  const woche = await lauf(k, "woechentlich");
  assert.equal(woche.fehler.length, 0, woche.fehler.join("\n"));
  const bericht = JSON.parse(k.db.eine("SELECT daten FROM berichte WHERE art = 'woche'").daten);
  assert.equal(bericht.vergleich.DE.jetzt.impressionen, 7 * 25);
  assert.equal(bericht.vergleich.gesamt.jetzt.impressionen, 7 * 26, "andere Länder zählen nur bei „alle Länder“");
  assert.equal(bericht.vergleich.AT, undefined);
  assert.equal(bericht.veroeffentlicht[0].pfad, pfad);
  assert.ok(k.db.eine("SELECT SUM(dollar) AS s FROM verbrauch").s > 0);
});

test("eine erneute Veröffentlichung behält das erste Datum und ersetzt den Eintrag", async () => {
  const k = await testKontext({ ki: testKi(briefing, text(), faktenGut, faktenGut) });
  const { id } = await bisZurFreigabe(k);
  entscheiden(k.db, id, "freigegeben", MENSCH, "", 1);
  await veroeffentlichen(k, id, MENSCH);
  k.db.tun("UPDATE inhalte SET veroeffentlicht = '2026-01-05' WHERE id = ?", id);
  setzeStatus(k.db, id, "Aktualisierung erforderlich", MENSCH, "Test");
  neueVersion(k.db, id, { ...letzteVersion(k.db, id).daten, datePublished: "2026-01-05", title: "Anhänger zulassen: Unterlagen im Überblick" }, MENSCH, "Titel");
  setzeStatus(k.db, id, "In Bearbeitung", MENSCH);
  const { nurPruefen } = await import("../orchester.mjs");
  assert.equal((await nurPruefen(k, id)).bestanden, true);
  entscheiden(k.db, id, "freigegeben", MENSCH, "", 2);
  await veroeffentlichen(k, id, MENSCH);
  const datei = JSON.parse(fs.readFileSync(k.ratgeberDatei, "utf8"));
  assert.equal(datei.length, 1);
  assert.equal(datei[0].title, "Anhänger zulassen: Unterlagen im Überblick");
  assert.equal(datei[0].datePublished, "2026-01-05");
  assert.equal(datei[0].dateModified, heute());
});

test("ein Entwurf, der gegen die Regeln der Website verstößt, kommt nicht zur Freigabe", async () => {
  const preis = text({ antwort: "Die Zulassung eines Anhängers kostet bei uns 49 Euro, und wir erledigen sie garantiert noch am selben Tag für Sie." });
  const k = await testKontext({ ki: testKi(briefing, preis, preis) });
  const { id, ergebnis } = await bisZurFreigabe(k);
  assert.equal(ergebnis.bestanden, false);
  const kritisch = letzterPruefbericht(k.db, letzteVersion(k.db, id).id).kritisch.join("\n");
  assert.match(kritisch, /Kurze Antwort: Geldbetrag/, "Meldung aus inhalte/ratgeber-regeln.mjs");
  assert.match(kritisch, /Garantieversprechen/);
  assert.equal(inhalt(k.db, id).status, "In Bearbeitung");
  assert.throws(() => entscheiden(k.db, id, "freigegeben", MENSCH, "", letzteVersion(k.db, id).version), /Bereit zur Freigabe|Freigabe/);
  await assert.rejects(veroeffentlichen(k, id, MENSCH), /erst nach der Freigabe/);
  assert.equal(k.abgelegt.length, 0);
});

test("vor dem Veröffentlichen wird noch einmal geprüft: inzwischen belegte Adresse", async () => {
  const k = await testKontext({ ki: testKi(briefing, text(), faktenGut) });
  const { id } = await bisZurFreigabe(k);
  entscheiden(k.db, id, "freigegeben", MENSCH, "", 1);
  /* Auf der Website gibt es inzwischen einen festen Ratgeber mit derselben Adresse */
  k.website.ausBericht({ sitemap: { ...STAND, ratgeber: [...STAND.ratgeber, SLUG] }, seiten: [] });
  await assert.rejects(veroeffentlichen(k, id, MENSCH), /Seit der Freigabe passt etwas nicht mehr/);
  assert.equal(k.abgelegt.length, 0);
});

test("eine Änderung nach der Freigabe macht die Freigabe ungültig", async () => {
  const k = await testKontext({ ki: testKi(briefing, text(), faktenGut) });
  const { id } = await bisZurFreigabe(k);
  entscheiden(k.db, id, "freigegeben", MENSCH, "", 1);
  neueVersion(k.db, id, { ...letzteVersion(k.db, id).daten, title: "Heimlich geänderte Überschrift zum Anhänger" }, { name: "Agent", art: "programm" }, "Test");
  await assert.rejects(veroeffentlichen(k, id, MENSCH), /Ohne Freigabe für genau diese Fassung/);
  assert.equal(k.abgelegt.length, 0);
});

test("freigegeben wird nur die Fassung, die zu sehen war", async () => {
  const k = await testKontext({ ki: testKi(briefing, text(), faktenGut) });
  const { id } = await bisZurFreigabe(k);
  assert.throws(() => entscheiden(k.db, id, "freigegeben", MENSCH, "", 7), /inzwischen geändert/);
});

test("ein falscher Fakt hält den Entwurf auf", async () => {
  const falsch = { aussagen: [{ text: "KFZ-Zulassungsprofis hat eine Filiale in Hamburg", urteil: "falsch", begruendung: "steht nirgends" }], gesamteindruck: "" };
  const k = await testKontext({ ki: testKi(briefing, text(), falsch, text({ title: "Anhänger zulassen: Unterlagen im Überblick" }), falsch) });
  const { id, ergebnis } = await bisZurFreigabe(k);
  assert.equal(ergebnis.bestanden, false);
  assert.equal(inhalt(k.db, id).status, "In Bearbeitung");
  assert.match(letzterPruefbericht(k.db, letzteVersion(k.db, id).id).kritisch[0], /Faktencheck/);
});

test("AUTO_PUBLISH=false: Fälliges wird gemeldet, nicht veröffentlicht. true: nur mit Freigabe", async () => {
  for (const [wert, erwartet] of [["false", 0], ["ja", 0], ["true", 1]]) {
    const k = await testKontext({ ki: testKi(briefing, text(), faktenGut) }, { AUTO_PUBLISH: wert });
    const { id } = await bisZurFreigabe(k);
    entscheiden(k.db, id, "freigegeben", MENSCH, "", 1);
    setzeStatus(k.db, id, "Geplant", MENSCH);
    k.db.tun("UPDATE inhalte SET geplant_fuer = ? WHERE id = ?", tageZurueck(1), id);
    const r = await lauf(k, "taeglich");
    assert.equal(k.abgelegt.length, erwartet, `AUTO_PUBLISH=${wert}`);
    assert.equal(r.ergebnis["Veröffentlichungsplan"].faellig, 1);
  }
});

test("ohne Schlüssel laufen alle Pläne durch und sagen, was fehlt", async () => {
  const k = await testKontext({}, {}, { vorhanden: [eintrag({ slug: "anhaenger-abmelden", title: "Anhänger abmelden: so geht es ohne Termin", suchbegriff: "Anhänger abmelden" })] });
  for (const art of ["taeglich", "woechentlich", "monatlich"]) assert.equal((await lauf(k, art)).status, "fertig", art);
  const p = k.db.alle("SELECT text FROM protokoll WHERE stufe = 'hinweis'").map((x) => x.text).join("\n");
  assert.match(p, /Search Console ist nicht verbunden/);
  assert.match(p, /Claude ist nicht verbunden/);
  assert.match(p, /Suchvolumen: nicht verbunden/);
  assert.doesNotMatch(p, /Zugriffsprotokoll|ChatGPT, Claude und Perplexity/, "ohne Protokoll keine Warnung dazu");
  assert.equal(k.db.eine("SELECT COUNT(*) AS n FROM keyword_messwerte").n, 0, "ohne Quelle keine Messwerte");
  assert.equal(k.website.seiten().length, 1);
  assert.equal(k.db.eine("SELECT COUNT(*) AS n FROM inhalte WHERE status = 'Veröffentlicht'").n, 1, "vorhandene Ratgeber aus inhalte/ratgeber.json werden übernommen");
});
