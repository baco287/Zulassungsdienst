/* Suchbegriffe vergleichen: gleiche Schreibweise, Überschneidung, Suchabsicht. Feste Regeln,
   keine KI, damit jede Einstufung nachvollziehbar bleibt. */

const FUELL = new Set(
  "der die das den dem des ein eine einen einem einer eines und oder für fuer mit von vom im in ins am an auf aus bei zu zum zur ist sind was wie wann wo wer warum welche welcher welches sich ich wir unser unsere mein meine lassen".split(" ")
);

export const normal = (t) =>
  t.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, " ").trim();

/* Schlüssel: gleich, wenn nur Reihenfolge, Füllwörter oder Bindestriche anders sind */
export const schluessel = (t) => woerterVon(t).sort().join(" ") || normal(t);

/* Einfacher Wortstamm, dazu Wörter, die bei der Kfz-Zulassung dasselbe meinen („Auto/Pkw/Fahrzeug“,
   „anmelden/zulassen“, „umschreiben/Halterwechsel“). Die Werte sind schon Wortstämme. */
const GLEICH = {
  pkw: "auto", kfz: "auto", fahrzeug: "auto", fahrzeuge: "auto", wagen: "auto", autos: "auto", kraftfahrzeug: "auto",
  anmelden: "zulass", anmeldung: "zulass", zulassen: "zulass", zulassung: "zulass",
  umschreiben: "halterwechsel", umschreibung: "halterwechsel", umschreibungen: "halterwechsel",
  stilllegen: "abmeld", stilllegung: "abmeld", ausserbetriebsetzung: "abmeld", abmelden: "abmeld", abmeldung: "abmeld",
  zulassungsbehoerde: "zulassungsstell", strassenverkehrsamt: "zulassungsstell", zulassungsamt: "zulassungsstell",
  nummernschild: "kennzeich", nummernschilder: "kennzeich", kennzeichenschild: "kennzeich", kennzeichenschilder: "kennzeich",
};
function stamm(w) {
  if (GLEICH[w]) return GLEICH[w];
  if (w.length <= 4) return w;
  return w.replace(/(innen|ungen|ung|ern|en|er|es|e|n|s)$/, (endung) => (w.length - endung.length >= 4 ? "" : endung));
}
export const woerterVon = (t) => [...new Set(normal(t).split(" ").filter((w) => w && !FUELL.has(w)).map(stamm))];

/* 0 bis 1: wie viel zwei Suchbegriffe gemeinsam haben */
export function aehnlich(a, b) {
  const x = new Set(woerterVon(a));
  const y = new Set(woerterVon(b));
  if (!x.size || !y.size) return 0;
  const gemeinsam = [...x].filter((w) => y.has(w)).length;
  return gemeinsam / (x.size + y.size - gemeinsam);
}
export const UEBERSCHNEIDUNG_AB = 0.67;

const MARKE = /\bkfz zulassungsprofis\b|\bzulassungsprofis\b/;
const KAUF = /\b(zulassungsdienst|zulassungsservice|zulassungsdienste|online zulassen|online anmelden|online ummelden|online abmelden|beauftragen|lassen|service|vollmacht|abholservice|bringservice|fuer autohaus|fuer autohaeuser|fuer haendler|fuer gewerbe|anmelden|ummelden|abmelden|zulassen|umschreiben)\b/;
const VERGLEICH = /\b(kosten|kostet|preis|preise|gebuehr|gebuehren|vergleich|oder|vs|unterschied|alternative|beste|test|lohnt|guenstig)\b/;
const FRAGE = /\b(was|wie|warum|wann|welche|welcher|wo|wer|darf|muss|brauche|ohne|unterlagen|dauer|dauert|anleitung|tipps|checkliste|erklaert|bedeutung|frist)\b/;

export function suchabsicht(begriff) {
  const b = normal(begriff);
  if (MARKE.test(b)) return "marke";
  if (VERGLEICH.test(b)) return "vergleich";
  if (FRAGE.test(b)) return "information";
  if (KAUF.test(b)) return "kauf";
  return "unbekannt";
}

export const slugAus = (t) => normal(t).replace(/ /g, "-").slice(0, 70).replace(/-+$/, "");
