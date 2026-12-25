/* Modul 7, Quality Guardian: hält fehlerhafte Entwürfe auf.

   Erst feste Regeln (ohne KI), dann, falls verbunden, ein Faktencheck durch Claude in einer
   eigenen Anfrage, die den Text nicht geschrieben hat. Ein kritischer Punkt genügt, und der
   Entwurf kommt nicht zur Freigabe. Bestanden heißt nur „darf vorgelegt werden“: Die Freigabe
   gibt immer ein Mensch. */
import { jetzt } from "../kern/db.mjs";
import { UEBERSCHNEIDUNG_AB, normal, woerterVon } from "../kern/begriffe.mjs";
import { inhalt, letzteVersion, setzeStatus, Verboten } from "../kern/inhalte.mjs";
import { KiNichtVerbunden } from "../kern/ki.mjs";
import { FELDER, titelBeiGoogle } from "../anbindungen/website.mjs";
import { PROGRAMM, ueberschneidung } from "./strategie.mjs";

/* Amtliche Regeln, für die eine Quelle nötig ist (die Regeln der Website erlauben nur amtliche Quellen) */
const BRAUCHT_BELEG = /(§|\b(paragraf|paragraph|fzv|stvzo|stvg|kraftstg|kfzstg|gesetz\w*|verordnung\w*|vorgeschrieben|\w*pflicht\w*|frist\w*|bu(ß|ss)geld\w*|laut (kba|gesetz|behörde|zulassungsbehörde)|das kba (schreibt|verlangt|empfiehlt)))\b/i;
/* Behauptungen über das Unternehmen, die fast immer erfunden wären */
const ERFUNDEN = [
  [/\bunser(e|em|en|er)? kund(e|en|in|innen)\b(?! (buch|schreib|ruf|frag|wähl|seh|find|könn|soll|woll|erreich|nutz|reich|schick|lad|erhalt|bekomm))/i, "Aussage über eigene Kunden"],
  [/\b(ausgezeichnet|preisgekrönt|zertifiziert\w*|offizielle[rns]? partner|partner (von|der|des))\b/i, "Auszeichnung oder Partnerschaft"],
  [/\b\d[\d.]*\+? (zufriedene|begeisterte|kunden|kundinnen|zulassungen|aufträge)\b/i, "Zahl über das Unternehmen"],
  [/\b(seit|über|mehr als) \d+ jahre?n?\b.{0,40}\b(erfahrung|am markt|im geschäft|tätig)/i, "Zahl über das Unternehmen"],
  [/\b(\d([.,]\d)? von 5 sternen|sterne bei google|bewertungen bei|trustpilot|kundenstimme\w*)/i, "Bewertung"],
  [/\b(im auftrag der (behörde|zulassungsstelle|zulassungsbehörde)|amtliche[rns]? (zulassungs)?dienst|offizielle[rns]? (zulassungs)?(dienst|portal|stelle)|staatlich (zugelassen|anerkannt)|behördlich (zugelassen|anerkannt))/i, "klingt nach Behörde"],
  [/\b(wir|bei uns|unser (team|service))\b.{0,60}\b(sofort|noch heute|am selben tag|am gleichen tag|(innerhalb (von )?|binnen )(\d+|einer|eines|zwei|drei|wenigen)|in (\d+|wenigen) (minuten|stunden|werktagen|tagen))\b/i, "Zeitzusage"],
  [/\b(feste[rn]? ansprechperson|persönliche[rn]? ansprechpartner(in)?|feste[rn]? ansprechpartner(in)?)\b/i, "feste Ansprechperson (beim Betreiber noch offen)"],
  [/\b(filiale|standort|büro|niederlassung) in\b/i, "behaupteter Standort"],
  [/\b(platz 1|erste seite bei google|top[- ]?(1|3|5|10)|ranking.{0,20}(sicher|versprech))/i, "Zusage zu Google-Plätzen"],
];
const EINSCHLEUSUNG = /(ignorier(e|en)? (alle |die )?(bisherigen|vorherigen|obigen)|ignore (all |the )?(previous|above)|system ?prompt|als ki-modell|as an ai|du bist (jetzt|ab jetzt))/i;
const UNSICHTBAR = /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/;

/* seite: ein Eintrag für inhalte/ratgeber.json. Zuerst die Regeln der Website (inhalte/ratgeber-regeln.mjs),
   dann das, was nur das SEO Center verlangt. */
export function feste(seite, w, { ausserPfad = null } = {}) {
  const kritisch = [];
  const hinweise = [];
  if (!seite || typeof seite !== "object" || Array.isArray(seite)) return { kritisch: ["Der Text ist kein Eintrag."], hinweise };
  const andere = w.seiten().filter((x) => x.slug !== seite.slug);
  kritisch.push(...w.regeln.pruefeSeite(seite, w.pruefkontext(andere)));
  if (typeof seite.antwort !== "string") kritisch.push("Kurze Antwort fehlt.");
  if (typeof seite.suchbegriff !== "string" || !seite.suchbegriff.trim()) kritisch.push("Suchbegriff fehlt.");
  if (seite.quelle !== "seo-center") kritisch.push("Herkunft muss „seo-center“ sein.");
  for (const f of Object.keys(seite)) if (!FELDER.includes(f)) kritisch.push(`Unbekanntes Feld „${f}“.`);
  /* Ohne Grundgerüst lohnt der Rest nicht */
  if (typeof seite.title !== "string" || !Array.isArray(seite.sections) || typeof seite.suchbegriff !== "string") return { kritisch: [...new Set(kritisch)], hinweise };

  const texte = w.regeln.alleTexte(seite).filter((x) => typeof x === "string");
  const stelle = (x) => `„${x.slice(0, 90)}${x.length > 90 ? "…" : ""}“`;
  const erlaubt = w.fakten.ueber.join(" ").toLowerCase();
  for (const x of texte) {
    for (const [muster, name] of ERFUNDEN) {
      const treffer = x.match(muster)?.[0];
      if (treffer && !erlaubt.includes(treffer.toLowerCase())) kritisch.push(`${name}, nicht belegt: ${stelle(x)}`);
    }
    if (EINSCHLEUSUNG.test(x)) kritisch.push(`Text sieht nach einer Anweisung an eine KI aus: ${stelle(x)}`);
    if (UNSICHTBAR.test(x)) kritisch.push(`Unsichtbare Zeichen im Text: ${stelle(x)}`);
    if (/[–—]/.test(x)) hinweise.push(`Gedankenstrich im Text: ${stelle(x)}`);
  }
  const belegNoetig = texte.filter((x) => BRAUCHT_BELEG.test(x));
  if (belegNoetig.length && !seite.sources?.length) kritisch.push(`Amtliche Regel ohne amtliche Quelle: ${stelle(belegNoetig[0])}`);

  /* Überschneidung mit einer vorhandenen Seite: zwei Seiten für dieselbe Suche nehmen sich Plätze weg */
  const eigene = w.regeln.seitenPfad(seite);
  const nah = ueberschneidung(seite.suchbegriff, w.bestand().filter((b) => b.pfad !== eigene && b.pfad !== ausserPfad));
  if (nah && nah.wert >= UEBERSCHNEIDUNG_AB) kritisch.push(`${nah.pfad} bedient dieselbe Suche („${nah.titel}“).`);

  /* Suchbegriff: muss vorkommen, darf aber nicht gestopft sein */
  const kern = woerterVon(seite.suchbegriff);
  const fehlt = (x) => (kern.length ? kern.filter((y) => !woerterVon(x ?? "").includes(y)).length / kern.length : 0);
  if (fehlt(seite.title) > 0.5) hinweise.push("Der Suchbegriff steht kaum im Titel.");
  if (fehlt(seite.description) > 0.5) hinweise.push("Der Suchbegriff steht kaum in der Beschreibung.");
  const beiGoogle = titelBeiGoogle(seite.title);
  if (beiGoogle.length > 60) hinweise.push(`Titel bei Google hat ${beiGoogle.length} Zeichen, Google zeigt etwa 60.`);
  const fliess = normal(texte.slice(3).join(" "));
  const genau = fliess.split(normal(seite.suchbegriff)).length - 1;
  const dichte = (genau * normal(seite.suchbegriff).split(" ").length) / Math.max(1, fliess.split(" ").length);
  if (genau > 4 && dichte > 0.03) kritisch.push(`Der Suchbegriff steht ${genau} Mal im Text, das liest sich gestopft.`);

  if (!seite.relatedGuides?.length) hinweise.push("Der Artikel verweist auf keinen anderen Ratgeber.");
  const woerter = w.regeln.woerter(seite);
  if (woerter < 500) hinweise.push(`Nur ${woerter} Wörter, gedacht sind mindestens 500.`);
  const lang = texte.flatMap((x) => x.split(/(?<=[.!?])\s+/)).filter((x) => x.split(/\s+/).length > 32);
  if (lang.length > 2) hinweise.push(`${lang.length} sehr lange Sätze, zum Beispiel ${stelle(lang[0])}`);
  return { kritisch: [...new Set(kritisch)], hinweise: [...new Set(hinweise)] };
}

async function faktencheck(k, seite) {
  const { frageKi } = await import("../kern/ki.mjs");
  const { s } = await import("../kern/schema.mjs");
  const { faktenText } = await import("../prompts/kfz.mjs");
  const schema = s.objekt({
    aussagen: s.liste(s.objekt({ text: s.text(), urteil: s.auswahl(["belegt", "allgemein bekannt", "unbelegt", "falsch"]), begruendung: s.text() })),
    gesamteindruck: s.text(),
  });
  return frageKi(k, {
    zweck: `Faktencheck „${seite.suchbegriff}“`,
    aufwand: "high",
    maxTokens: 8000,
    schema,
    system: `Du prüfst Ratgeber-Texte für kfz-zulassungsprofis.de auf ihre Fakten. Du hast den Text nicht geschrieben und suchst nach Fehlern.\n\n${faktenText(k.website)}\n\nLEISTUNGEN UND RATGEBER, DIE ES AUF KFZ-ZULASSUNGSPROFIS.DE GIBT (ein Verweis oder Link auf eine dieser Seiten ist belegt):\n${k.website.bestand().filter((b) => b.art !== "seite").map((b) => `- ${b.pfad} („${b.titel}“)`).join("\n")}`,
    auftrag: `Prüfe diesen Ratgeber-Artikel. Nenne jede überprüfbare Aussage über KFZ-Zulassungsprofis sowie jede fachliche Aussage zur Kfz-Zulassung, die falsch, übertrieben, veraltet oder ohne Beleg sein könnte, vor allem Paragrafen, Fristen, Pflichten und Unterlagen. „belegt“: steht so in den Angaben oben oder wird von einer angegebenen Quelle gedeckt. „allgemein bekannt“: unstrittiges Fachwissen. Ob eine Quelle das Behauptete wirklich sagt, kannst du nicht nachlesen. Weise im Zweifel darauf hin.\n\n${JSON.stringify(seite, null, 2)}`,
  });
}

export async function pruefen(k, id) {
  const { db, website: w, abruf } = k;
  await w.aktualisieren?.();
  const i = inhalt(db, id);
  const v = letzteVersion(db, id);
  if (!v) throw new Verboten("Es gibt noch keinen Text zum Prüfen.");
  if (i.status !== "Qualitätsprüfung") setzeStatus(db, id, "Qualitätsprüfung", PROGRAMM);
  const { kritisch, hinweise } = feste(v.daten, w, { ausserPfad: i.pfad });

  /* Quellen müssen erreichbar sein. Antwortet eine Website Programmen nicht, schaut ein Mensch nach. */
  for (const q of db.alle("SELECT * FROM quellen WHERE version_id = ?", v.id)) {
    const da = await abruf.erreichbar(q.url).catch(() => false);
    db.tun("UPDATE quellen SET erreichbar = ?, geprueft = ? WHERE id = ?", da ? 1 : 0, jetzt(), q.id);
    if (!da) hinweise.push(`Quelle war für das Programm nicht erreichbar, bitte selbst öffnen: ${q.titel} (${q.herausgeber}).`);
  }

  let check = null;
  if (!kritisch.length) {
    try {
      check = await faktencheck(k, v.daten);
      for (const a of check.aussagen) {
        if (a.urteil === "falsch") kritisch.push(`Faktencheck: „${a.text.slice(0, 120)}“ ist falsch. ${a.begruendung}`);
        if (a.urteil === "unbelegt") (/zulassungsprofis|\bwir\b|\buns/i.test(a.text) ? kritisch : hinweise).push(`Faktencheck: „${a.text.slice(0, 120)}“ ist nicht belegt. ${a.begruendung}`);
      }
    } catch (e) {
      if (!(e instanceof KiNichtVerbunden)) throw e;
      hinweise.push("Der Faktencheck durch Claude ist nicht gelaufen (nicht verbunden). Bitte den Text selbst auf Fakten prüfen.");
    }
  }

  const bestanden = !kritisch.length;
  db.tun("INSERT INTO pruefberichte (version_id, bestanden, kritisch, hinweise, faktencheck, zeit) VALUES (?, ?, ?, ?, ?, ?)", v.id, bestanden ? 1 : 0, JSON.stringify(kritisch), JSON.stringify(hinweise), check && JSON.stringify(check), jetzt());
  setzeStatus(db, id, bestanden ? "Bereit zur Freigabe" : "In Bearbeitung", PROGRAMM, bestanden ? "Prüfung bestanden" : `${kritisch.length} kritische Punkte`);
  k.melden?.(`Prüfung „${v.daten.title}“: ${bestanden ? "bestanden, wartet auf Freigabe" : `${kritisch.length} kritische Punkte`}.`, bestanden ? "info" : "hinweis");
  return { bestanden, kritisch, hinweise };
}
