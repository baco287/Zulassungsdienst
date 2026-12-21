/* Modul 4, Content Strategist: macht aus einer Idee ein Briefing für einen Ratgeber. */
import { neuesBriefing, setzeStatus, inhalt } from "../kern/inhalte.mjs";
import { frageKi, fremderText } from "../kern/ki.mjs";
import { s } from "../kern/schema.mjs";
import { PROMPT_VERSION, regelText, systemText } from "../prompts/kfz.mjs";
import { PROGRAMM, ueberschneidung } from "./strategie.mjs";
import { passendeSeiten } from "./wettbewerb.mjs";

export const BriefingSchema = s.objekt({
  zielgruppe: s.text(),
  suchfrage: s.text({ min: 3 }),
  kernaussage: s.text(),
  eigenerNutzen: s.text(),
  gliederung: s.liste(s.objekt({ ueberschrift: s.text(), inhalt: s.text() }), { min: 1, max: 12 }),
  fragen: s.liste(s.text()),
  beispiele: s.liste(s.text()),
  grenzen: s.liste(s.text()),
  belegeNoetig: s.liste(s.text()),
  verwandteSlugs: s.liste(s.text()),
});

/* Für den Auftrag: Leistungen und Ratgeber einzeln, die vielen Orts- und Kennzeichenseiten nur als Muster */
export function seitenUebersicht(w) {
  const bestand = w.bestand();
  const einzeln = bestand.filter((b) => b.art === "leistung" || b.pfad.startsWith("/ratgeber/"));
  const gruppen = new Map();
  for (const b of bestand)
    if (!einzeln.includes(b)) {
      const wurzel = b.pfad.split("/").filter(Boolean)[0] ?? "";
      gruppen.set(wurzel, [...(gruppen.get(wurzel) ?? []), b]);
    }
  return [
    ...einzeln.map((b) => `- ${b.pfad}: ${b.titel || "(ohne Titel)"}`),
    ...[...gruppen].map(([g, l]) => (l.length > 3 ? `- /${g}/…/: ${l.length} Seiten dieser Art` : l.map((b) => `- ${b.pfad}: ${b.titel || "(ohne Titel)"}`).join("\n"))),
  ].join("\n");
}

export async function briefingSchreiben(k, id) {
  const { db, website: w } = k;
  await w.aktualisieren?.();
  const i = inhalt(db, id);
  if (i.status === "Idee") setzeStatus(db, id, "Recherche", PROGRAMM);
  const kw = i.keyword_id ? db.eine("SELECT * FROM keywords WHERE id = ?", i.keyword_id) : null;
  const begriff = kw?.begriff ?? i.titel;
  const nah = ueberschneidung(begriff, w.bestand());
  const fremd = passendeSeiten(db, begriff);
  const angebot = w.angebote.find((a) => a.pfad === i.angebot);

  const daten = await frageKi(k, {
    zweck: `Briefing „${begriff}“`,
    aufwand: "medium",
    maxTokens: 6000,
    schema: BriefingSchema,
    system: systemText(w, regelText()),
    auftrag: `Schreibe das Briefing für einen neuen Ratgeber-Artikel, noch nicht den Artikel selbst.

Art: Ratgeber (beantwortet eine Frage zur Kfz-Zulassung gründlich und sachlich)
Suchbegriff: ${begriff}
Suchabsicht: ${kw?.absicht ?? "unbekannt"}
Zugehörige Leistung: ${angebot ? `${angebot.name} (${angebot.pfad}): ${angebot.kurz}` : "keine"}
Hinweis der Redaktion: ${i.notiz || "keiner"}
Nächste vorhandene Seite: ${nah ? `${nah.pfad} („${nah.titel}“). Der neue Artikel muss eine andere Frage beantworten.` : "keine ähnliche"}

Vorhandene Seiten:
${seitenUebersicht(w)}

Wie andere Anbieter ihre Seiten gliedern (nur damit du siehst, was üblich ist und was fehlt):
${fremd.length ? fremderText(fremd.map((x) => `${x.titel}\n${x.ueberschriften.map((h) => `  - ${h.text}`).join("\n")}`).join("\n\n"), 5000) : "keine Daten"}

eigenerNutzen: was dieser Artikel einer Leserin oder einem Leser gibt, das es auf den üblichen Seiten nicht gibt.
belegeNoetig: amtliche Regeln (Pflichten, Fristen, Paragrafen, Vorgaben von KBA oder Zulassungsbehörden), die ohne amtliche Quelle nicht in den Artikel dürfen. Leere Liste, wenn keine nötig sind.
verwandteSlugs: nur Ratgeber aus dieser Liste: ${w.bekannt().ratgeber.join(", ") || "keine"}`,
  });
  neuesBriefing(db, id, { ...daten, suchbegriff: begriff, promptVersion: PROMPT_VERSION }, PROGRAMM);
  setzeStatus(db, id, "Briefing", PROGRAMM);
  k.melden?.(`Briefing fertig: ${begriff}.`);
  return daten;
}
