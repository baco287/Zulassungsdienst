/* Gemeinsames für die Tests: fester Stand der Website, Ersatz für Claude, Google und Technikprüfung.
   Nichts hier fragt einen fremden Dienst an oder schreibt in die echten Daten. */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { dateiMitEintrag } from "../anbindungen/veroeffentlichen.mjs";
import { websiteLaden } from "../anbindungen/website.mjs";
import { oeffneDb, tageZurueck } from "../kern/db.mjs";
import { ladeEinstellungen } from "../kern/einstellungen.mjs";
import { kontext } from "../orchester.mjs";
import { LEISTUNGEN } from "../prompts/kfz.mjs";

export const MENSCH = { name: "Testperson", rolle: "freigabe", art: "mensch" };
export const BEGRIFF = "Anhänger zulassen Unterlagen";
export const SLUG = "anhaenger-zulassen-unterlagen";

/* So sieht die Website für die Tests aus (wie nach dem Lesen der Sitemap) */
export const FESTE_RATGEBER = ["evb-nummer", "auto-anmelden-unterlagen", "halterwechsel-nach-autokauf", "auto-verkauft-abmelden"];
export const STAND = {
  zeit: "2026-12-21T06:15:00.000Z",
  leistungen: LEISTUNGEN.map((l) => l.slug),
  ratgeber: FESTE_RATGEBER,
  anzahl: 4 + FESTE_RATGEBER.length + LEISTUNGEN.length,
  seiten: [
    { pfad: "/", titel: "KFZ-Zulassungsprofis" },
    { pfad: "/ratgeber/", titel: "Ratgeber" },
    { pfad: "/ratgeber/evb-nummer/", titel: "eVB-Nummer: was sie ist und wie Sie sie bekommen" },
    { pfad: "/ratgeber/auto-anmelden-unterlagen/", titel: "Auto anmelden: Welche Unterlagen brauchen Sie?" },
    { pfad: "/ratgeber/halterwechsel-nach-autokauf/", titel: "Halterwechsel nach dem Autokauf" },
    { pfad: "/ratgeber/auto-verkauft-abmelden/", titel: "Auto verkauft: abmelden oder nicht?" },
  ],
};

const absatz = (thema) =>
  `${thema}: Wer einen Anhänger zulassen möchte, legt zuerst die Fahrzeugpapiere bereit. Dazu kommen der Ausweis der Halterin oder des Halters, die eVB-Nummer der Versicherung und bei einer Firma die Unterlagen zum Unternehmen. Fehlt ein Blatt, stockt der Antrag. Deshalb lohnt es sich, alles vorher in Ruhe zu sammeln und gut lesbar zu fotografieren. Die zuständige Zulassungsbehörde entscheidet anschließend über den Antrag.`;

export const briefing = {
  zielgruppe: "Halterinnen und Halter eines Anhängers", suchfrage: "Welche Unterlagen brauche ich, um einen Anhänger zuzulassen?", kernaussage: "Papiere, Ausweis, eVB-Nummer bereitlegen",
  eigenerNutzen: "Eine Liste zum Abhaken", gliederung: [{ ueberschrift: "Was bereitliegen sollte", inhalt: "Papiere, Ausweis, eVB" }],
  fragen: ["Brauche ich eine eigene Versicherung?"], beispiele: [], grenzen: [], belegeNoetig: [], verwandteSlugs: ["evb-nummer"],
};

/* Antwort von Claude im Aufbau von ArtikelSchema (module/schreiber.mjs) */
export const text = (aenderung = {}) => ({
  title: "Anhänger zulassen: diese Unterlagen brauchen Sie",
  description: "Anhänger zulassen: welche Unterlagen Sie bereitlegen, was bei einer Firma dazukommt und wie Sie die Zulassung ohne Termin beauftragen können.",
  antwort: "Für die Zulassung eines Anhängers brauchen Sie die Fahrzeugpapiere, Ihren Ausweis und eine eVB-Nummer der Versicherung. Bei einer Firma kommen die Unterlagen zum Unternehmen dazu.",
  sections: ["Welche Papiere bereitliegen sollten", "Was bei einer Firma dazukommt", "Woran Anträge oft hängen", "Wie Sie die Zulassung beauftragen", "Was danach passiert"].map((heading, n) => ({
    heading,
    paragraphs: [absatz(heading)],
    list: n === 0 ? ["Zulassungsbescheinigung Teil I und Teil II", "Ausweis oder Pass mit Meldebescheinigung", "eVB-Nummer der Versicherung"] : [],
    links: n === 3 ? [{ href: "/leistungen/neuzulassung/", label: "Neuzulassung beauftragen" }, { href: "/gibt-es-nicht/", label: "Fremd" }] : [],
  })),
  faq: [
    { question: "Brauche ich für den Anhänger eine eigene Versicherung?", answer: "Ja, für den Anhänger brauchen Sie eine eigene eVB-Nummer. Ihre Versicherung stellt sie aus." },
    { question: "Muss ich dafür zur Zulassungsstelle?", answer: "Nein. Sie reichen die Unterlagen als Foto oder Scan ein, wir stellen den Antrag mit Ihrer Vollmacht." },
    { question: "Was passiert, wenn ein Dokument fehlt?", answer: "Wir melden uns und sagen genau, was noch fehlt. Erst wenn alles da ist, reichen wir den Antrag ein." },
  ],
  leistungen: ["neuzulassung", "erfunden"],
  verwandt: ["evb-nummer", "gibt-es-nicht"],
  keywords: ["Anhänger zulassen", "Unterlagen Anhänger"],
  quellenNummern: [],
  ...aenderung,
});

/* Ein fertiger Eintrag für inhalte/ratgeber.json, so wie ihn das SEO Center schreibt */
export const eintrag = (aenderung = {}) => ({
  slug: SLUG,
  title: text().title,
  description: text().description,
  datePublished: "2026-12-21",
  dateModified: "2026-12-21",
  sections: text().sections.map(({ heading, paragraphs, list }) => ({ heading, paragraphs, ...(list.length ? { list } : {}) })),
  faq: text().faq,
  relatedServices: ["neuzulassung"],
  relatedGuides: ["evb-nummer"],
  keywords: text().keywords,
  antwort: text().antwort,
  suchbegriff: BEGRIFF,
  quelle: "seo-center",
  ...aenderung,
});

/* Ersatz für Claude: antwortet der Reihe nach und merkt sich jede Anfrage */
export function testKi(...antworten) {
  const gefragt = [];
  return {
    name: "Test",
    gefragt,
    endgueltig: () => true,
    async fragen(a) {
      gefragt.push(a);
      const naechste = antworten.shift();
      if (naechste instanceof Error) throw naechste;
      if (!naechste) throw new Error("Der Test hat keine weitere Antwort vorgesehen.");
      const { antwortRahmen, ...daten } = naechste;
      return { eingabe: 5000, ausgabe: 2000, abbruch: "end_turn", daten, ...(antwortRahmen ?? {}) };
    },
  };
}

/* Google-Zahlen für eine Seite, sechs Wochen lang: Deutschland und ein wenig aus Österreich (zählt nur bei „alle Länder“) */
export const testGsc = (seite, anfrage) => {
  const tage = [...Array(60)].map((_, n) => tageZurueck(n));
  const zeilen = (land, i) => tage.map((datum) => ({ datum, land, geraet: "MOBILE", seite: `https://kfz-zulassungsprofis.de${seite}`, anfrage, klicks: 1, impressionen: i, position: 12 }));
  return { name: "Test", einzeln: async () => [...zeilen("DEU", 20), ...zeilen("AUT", 1)], summen: async () => [...zeilen("DEU", 25), ...zeilen("AUT", 1)] };
};

/* vorhanden: Einträge, die schon in inhalte/ratgeber.json stehen */
export async function testKontext(ersatz = {}, umgebung = {}, { vorhanden = [], stand = STAND } = {}) {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-test-"));
  const ratgeberDatei = path.join(ordner, "ratgeber.json");
  fs.writeFileSync(ratgeberDatei, vorhanden.reduce((t, e) => dateiMitEintrag(t, e), "[]\n"));
  const einstellungen = ladeEinstellungen({ SEO_DATEN: ordner, ...umgebung });
  einstellungen.ki.mindestabstandMs = 0;
  const abgelegt = [];
  const k = await kontext({
    umgebung: { HOME: ordner },
    ersatz: {
      einstellungen,
      db: oeffneDb(":memory:"),
      website: websiteLaden(einstellungen, { stand: structuredClone(stand), ratgeberDatei }),
      ki: null,
      gsc: null,
      abruf: { lesen: async () => ({ status: 404, text: "" }), erreichbar: async () => true },
      ablage: { name: "Testordner", dauer: "sofort", ablegen: async (s) => (abgelegt.push(s), fs.writeFileSync(ratgeberDatei, dateiMitEintrag(fs.readFileSync(ratgeberDatei, "utf8"), s))) },
      technikBericht: async () => ({ seiten: [{ pfad: "/" }], kritisch: [], hinweise: [] }),
      ...ersatz,
    },
  });
  return Object.assign(k, { abgelegt, ordner, ratgeberDatei });
}
