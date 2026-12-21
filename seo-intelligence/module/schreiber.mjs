/* Modul 5, Content Writer: schreibt aus dem Briefing einen Ratgeber als Eintrag für inhalte/ratgeber.json.
   Feste Angaben (Adresse, Datum, Herkunft, Suchbegriff) setzt das Programm, nicht Claude. */
import { heute } from "../kern/db.mjs";
import { inhalt, letzteVersion, letztesBriefing, neueVersion, setzeStatus, Verboten } from "../kern/inhalte.mjs";
import { frageKi } from "../kern/ki.mjs";
import { s } from "../kern/schema.mjs";
import { PROMPT_VERSION, regelText, systemText } from "../prompts/kfz.mjs";
import { PROGRAMM } from "./strategie.mjs";

export const ArtikelSchema = s.objekt({
  title: s.text(),
  description: s.text(),
  antwort: s.text(),
  sections: s.liste(
    s.objekt({
      heading: s.text(),
      paragraphs: s.liste(s.text()),
      list: s.liste(s.text()),
      links: s.liste(s.objekt({ href: s.text(), label: s.text() })),
    }),
    { min: 1 }
  ),
  faq: s.liste(s.objekt({ question: s.text(), answer: s.text() })),
  leistungen: s.liste(s.text()),
  verwandt: s.liste(s.text()),
  keywords: s.liste(s.text()),
  quellenNummern: s.liste(s.ganzzahl()),
});

const sauber = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
const liste = (l) => (l ?? []).map(sauber).filter(Boolean);
const PFAD = /^\/(?:[a-z0-9-]+\/)*$/;

/* Eigene Seiten, auf die ein Artikel verlinken darf */
export const linkZiele = (w) => {
  const b = w.bekannt();
  return new Set([...b.leistungen.map((x) => `/leistungen/${x}/`), ...b.ratgeber.map((x) => `/ratgeber/${x}/`), ...w.bestand().map((x) => x.pfad), "/leistungen/", "/ratgeber/", "/preise/", "/kontakt/"]);
};

/* Feldreihenfolge wie in inhalte/ratgeber.json, damit Änderungen im Verlauf lesbar bleiben */
export function zuEintrag(i, suchbegriff, d, w, benutzt = []) {
  const b = w.bekannt();
  const ziele = linkZiele(w);
  const vonAngebot = i.angebot?.match(/^\/leistungen\/([a-z0-9-]+)\/$/)?.[1];
  const leistungen = [...new Set([...liste(d.leistungen), ...(vonAngebot ? [vonAngebot] : [])])].filter((x) => b.leistungen.includes(x)).slice(0, 3);
  return {
    slug: i.slug,
    title: sauber(d.title),
    description: sauber(d.description),
    datePublished: heute(),
    dateModified: heute(),
    sections: d.sections.map((a) => {
      const links = (a.links ?? []).map((l) => ({ href: sauber(l.href), label: sauber(l.label) })).filter((l) => l.label && PFAD.test(l.href) && ziele.has(l.href));
      return { heading: sauber(a.heading), paragraphs: liste(a.paragraphs), ...(liste(a.list).length ? { list: liste(a.list) } : {}), ...(links.length ? { links } : {}) };
    }),
    faq: d.faq.map((f) => ({ question: sauber(f.question), answer: sauber(f.answer) })),
    relatedServices: leistungen,
    relatedGuides: [...new Set(liste(d.verwandt))].filter((v) => v !== i.slug && b.ratgeber.includes(v)).slice(0, 3),
    keywords: [...new Set(liste(d.keywords).length ? liste(d.keywords) : [suchbegriff])].slice(0, 8),
    ...(benutzt.length ? { sources: benutzt.map((q) => ({ label: sauber(q.titel), href: q.url })) } : {}),
    antwort: sauber(d.antwort),
    suchbegriff,
    quelle: "seo-center",
  };
}

/* maengel: kritische Punkte der letzten Prüfung oder Wünsche aus dem SEO Center */
export async function seiteSchreiben(k, id, { maengel = [] } = {}) {
  const { db, website: w } = k;
  await w.aktualisieren?.();
  const i = inhalt(db, id);
  const b = letztesBriefing(db, id);
  if (!b) throw new Verboten("Es gibt noch kein Briefing.");
  if (i.status !== "In Bearbeitung") setzeStatus(db, id, "In Bearbeitung", PROGRAMM, maengel.length ? "Überarbeitung" : "");
  const alt = letzteVersion(db, id);
  const angebot = w.angebote.find((a) => a.pfad === i.angebot);
  const belege = b.daten.belege ?? [];
  const bekannt = w.bekannt();
  const vorbild = w.seiten().find((x) => x.slug !== i.slug);

  const d = await frageKi(k, {
    zweck: `${alt ? "Überarbeitung" : "Text"} „${b.daten.suchbegriff}“`,
    aufwand: "high",
    schema: ArtikelSchema,
    system: systemText(w, regelText()),
    auftrag: `${alt && maengel.length ? "Überarbeite den Ratgeber-Artikel." : "Schreibe den Ratgeber-Artikel."}

Suchbegriff: ${b.daten.suchbegriff}
Adresse: /ratgeber/${i.slug}/
${angebot ? `Zugehörige Leistung: ${angebot.name} (${angebot.pfad}). Wiederhole nicht, was dort steht: „${angebot.kurz}“` : ""}

BRIEFING:
${JSON.stringify({ ...b.daten, belege: undefined, promptVersion: undefined }, null, 2)}

BELEGE, die du benutzen darfst (quellenNummern nennt die Nummern der benutzten):
${belege.length ? belege.map((q, n) => `${n + 1}. ${q.titel} (${q.herausgeber}): ${q.aussage ?? ""}`).join("\n") : "keine. Nenne also keine Paragrafen, Fristen oder amtlichen Vorgaben."}

Leistungen (für „leistungen“, Slugs): ${bekannt.leistungen.join(", ")}
Ratgeber (für „verwandt“, Slugs): ${bekannt.ratgeber.filter((x) => x !== i.slug).join(", ") || "keine"}
Eigene Seiten für „links“: die Leistungen als /leistungen/<slug>/, die Ratgeber als /ratgeber/<slug>/.
${vorbild ? `\nVorbild für Ton und Aufbau (keine Sätze übernehmen):\n${JSON.stringify({ title: vorbild.title, antwort: vorbild.antwort, sections: vorbild.sections?.slice(0, 2) }, null, 2)}\n` : ""}
Abschnitte ohne Aufzählung bekommen bei „list“ eine leere Liste, ohne Verweise bei „links“ eine leere Liste.
${alt && maengel.length ? `\nBISHERIGE FASSUNG:\n${JSON.stringify(alt.daten, null, 2)}\n\nDAS MUSS GEÄNDERT WERDEN (sonst nichts ändern):\n${maengel.map((m) => `- ${m}`).join("\n")}` : ""}`,
  });

  const benutzt = [...new Set(d.quellenNummern)].map((n) => belege[n - 1]).filter(Boolean);
  const eintrag = zuEintrag(i, b.daten.suchbegriff, d, w, benutzt);
  if (alt?.daten.datePublished && i.veroeffentlicht) {
    /* Überarbeitung eines Artikels, der schon online ist: Das erste Datum bleibt, geändert ist heute */
    eintrag.datePublished = alt.daten.datePublished;
    eintrag.dateModified = heute();
  }
  const v = neueVersion(db, id, eintrag, PROGRAMM, `${maengel.length ? "Mängel behoben" : "Entwurf"} (Anweisung ${PROMPT_VERSION}, ${k.einstellungen.ki.modell})`, { belege });
  k.melden?.(`Text fertig: „${eintrag.title}“, Fassung ${v.version}, ${w.regeln.woerter(eintrag)} Wörter.`);
  return v;
}
