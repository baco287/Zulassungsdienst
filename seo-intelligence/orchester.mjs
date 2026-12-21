/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Orchester.

   Verbindet die Module zu festen Abläufen und ist die einzige Stelle, an der
   Läufe beginnen. Aufgerufen von lauf.mjs (Zeitplan, Kommandozeile) und vom SEO Center.

   Täglich:     Google-Zahlen holen, Live-Seite prüfen, KI-Suche, geplante Seiten, Empfehlungen, Kosten
   Wöchentlich: Suchbegriffe, Wettbewerb, Bewertung, Ideen, Briefings, Entwürfe, Prüfung, Bericht
   Monatlich:   Ladezeiten, veraltete Seiten, neue Themenfelder, Bericht
   ================================================================== */
import fs from "node:fs";
import { abrufer } from "./kern/abruf.mjs";
import { heute, oeffneDb, tageZurueck } from "./kern/db.mjs";
import { ladeEinstellungen } from "./kern/einstellungen.mjs";
import { KiAblehnung, LimitErreicht, claude } from "./kern/ki.mjs";
import { Verboten, gueltigeFreigabe, inhalt, letzteVersion, letzterPruefbericht, letztesBriefing, setzeStatus, uebernehmen } from "./kern/inhalte.mjs";
import { starteLauf } from "./kern/lauf.mjs";
import { searchConsole } from "./anbindungen/searchconsole.mjs";
import { dataforseo } from "./anbindungen/dataforseo.mjs";
import { pagespeed } from "./anbindungen/pagespeed.mjs";
import { veroeffentlicher } from "./anbindungen/veroeffentlichen.mjs";
import { websiteLaden } from "./anbindungen/website.mjs";
import { PROGRAMM, ideenAnlegen, priorisieren } from "./module/strategie.mjs";
import { ausSearchConsole, suchvolumen, themenEinlesen, vorschlagen } from "./module/keywords.mjs";
import { beobachten, luecken } from "./module/wettbewerb.mjs";
import { kiZahlenHolen } from "./module/ki-suche.mjs";
import { ladezeiten, technikPruefen } from "./module/technik.mjs";
import { berichtErstellen, chancenFinden, empfehlen, kostenWarnung, zahlenHolen } from "./module/leistung.mjs";
import { feste } from "./module/waechter.mjs";

/* Zugriffsprotokoll für KI-Dienste: nur, wenn SEO_KI_PROTOKOLL gesetzt ist. Die Website liegt bei All-Inkl,
   dort gibt es keins. Ohne Datei ist dieser Teil der KI-Suche „nicht verfügbar“. */
const kiProtokoll = (umgebung) => {
  const datei = umgebung.SEO_KI_PROTOKOLL;
  return datei && fs.existsSync(datei) ? datei : null;
};

/* Alles, was ein Lauf braucht. Tests tauschen einzelne Teile über „ersatz“ aus. */
export async function kontext({ umgebung = process.env, ersatz = {} } = {}) {
  const einstellungen = ersatz.einstellungen ?? ladeEinstellungen(umgebung);
  return {
    einstellungen,
    db: ersatz.db ?? oeffneDb(einstellungen.daten),
    website: ersatz.website ?? websiteLaden(einstellungen),
    abruf: ersatz.abruf ?? abrufer(einstellungen.abrufe),
    ki: "ki" in ersatz ? ersatz.ki : await claude(umgebung),
    gsc: "gsc" in ersatz ? ersatz.gsc : searchConsole(einstellungen.searchConsole, umgebung),
    kiProtokoll: "kiProtokoll" in ersatz ? ersatz.kiProtokoll : kiProtokoll(umgebung),
    dataforseo: "dataforseo" in ersatz ? ersatz.dataforseo : dataforseo(einstellungen, umgebung),
    pagespeed: "pagespeed" in ersatz ? ersatz.pagespeed : pagespeed(umgebung),
    ablage: "ablage" in ersatz ? ersatz.ablage : veroeffentlicher(einstellungen, umgebung),
    ...(ersatz.technikBericht ? { technikBericht: ersatz.technikBericht } : {}),
  };
}

/* Was verbunden ist und was nicht, offen gezeigt im SEO Center */
export const anbindungen = (k) => [
  { name: "Google Search Console", verbunden: Boolean(k.gsc), wofuer: "Klicks, Impressionen, Positionen, Suchbegriffe", fehlt: "SEO_GOOGLE_DIENSTKONTO" },
  /* Kein Fehler, sondern bei All-Inkl nicht möglich: wird als „nicht verfügbar“ gezeigt, nicht als „nicht verbunden“ */
  { name: "Zugriffsprotokoll für KI-Dienste", verbunden: Boolean(k.kiProtokoll), verfuegbar: Boolean(k.kiProtokoll), wofuer: "Abrufe durch ChatGPT, Claude und Perplexity, Besuche von dort", fehlt: "Die Website liegt bei All-Inkl, dort gibt es kein eigenes Protokoll (SEO_KI_PROTOKOLL)" },
  { name: `Claude (${k.einstellungen.ki.modell})`, verbunden: Boolean(k.ki), wofuer: "Briefings, Texte, Faktencheck, Themenvorschläge", fehlt: "ANTHROPIC_API_KEY" },
  { name: "Veröffentlichen auf der Website", verbunden: Boolean(k.ablage), wofuer: "freigegebene Ratgeber in inhalte/ratgeber.json auf main eintragen", fehlt: "SEO_VEROEFFENTLICHUNG=github" },
  { name: "Chrome-Bericht (CrUX)", verbunden: Boolean(k.pagespeed), wofuer: "Ladezeiten echter Besucher", fehlt: "PAGESPEED_SCHLUESSEL" },
  { name: "DataForSEO (kostenpflichtig)", verbunden: Boolean(k.dataforseo), wofuer: "Suchvolumen für Deutschland", fehlt: "bezahlteAnbindungen.dataforseo und DATAFORSEO_LOGIN, DATAFORSEO_PASSWORT" },
  { name: "Google Ads Keyword-Planer", verbunden: false, wofuer: "Suchvolumen", fehlt: "Ads-Konto mit Entwickler-Token, noch nicht gebaut" },
  { name: "Semrush / Ahrefs", verbunden: false, wofuer: "Wettbewerbswerte", fehlt: "bezahltes Abo, noch nicht gebaut" },
  { name: "Anfragen von der Website", verbunden: false, wofuer: "Anfragen je Seite", fehlt: "keine Anbindung an das Auftragsformular. Bis dahin von Hand zählen" },
];

/* ---------- Ein Inhalt: Briefing → Text → Prüfung → eine Korrektur ---------- */

export async function bearbeiten(k, id, { nurBriefing = false, maengel = [] } = {}) {
  /* Erst hier laden: Diese Module braucht nur, wer schreiben lässt */
  const { briefingSchreiben } = await import("./module/briefing.mjs");
  const { seiteSchreiben } = await import("./module/schreiber.mjs");
  const { pruefen } = await import("./module/waechter.mjs");
  const i = inhalt(k.db, id);
  if (["Idee", "Recherche"].includes(i.status) || !letztesBriefing(k.db, id)) await briefingSchreiben(k, id);
  if (nurBriefing) return { status: inhalt(k.db, id).status };
  await seiteSchreiben(k, id, { maengel });
  let ergebnis = await pruefen(k, id);
  if (!ergebnis.bestanden) {
    await seiteSchreiben(k, id, { maengel: ergebnis.kritisch });
    ergebnis = await pruefen(k, id);
  }
  return { ...ergebnis, status: inhalt(k.db, id).status };
}

export async function nurPruefen(k, id) {
  const { pruefen } = await import("./module/waechter.mjs");
  return pruefen(k, id);
}

/* ---------- Veröffentlichen ---------- */

export async function veroeffentlichen(k, id, wer) {
  const { db } = k;
  const i = inhalt(db, id);
  if (!["Freigegeben", "Geplant"].includes(i.status)) throw new Verboten(`Veröffentlichen geht erst nach der Freigabe (jetzt: „${i.status}“).`);
  if (!gueltigeFreigabe(db, id)) throw new Verboten("Ohne Freigabe für genau diese Fassung wird nichts veröffentlicht.");
  const v = letzteVersion(db, id);
  if (!letzterPruefbericht(db, v.id)?.bestanden) throw new Verboten("Die Qualitätsprüfung für diese Fassung ist nicht bestanden.");
  if (!k.ablage) throw new Verboten("Veröffentlichen ist nicht eingerichtet (SEO_VEROEFFENTLICHUNG).");

  /* Die Website kann sich seit der Freigabe geändert haben: noch einmal gegen den jetzigen Stand prüfen
     (inhalte/ratgeber-regeln.mjs und die eigenen Regeln). Nur das Datum darf sich ändern, der Text bleibt
     genau der freigegebene. Ein Artikel, der schon online war, behält sein erstes Datum. */
  await k.website.aktualisieren?.({ erzwingen: true });
  const neu = !i.veroeffentlicht;
  const seite = { ...v.daten, ...(neu ? { datePublished: heute() } : {}), dateModified: heute() };
  const { kritisch } = feste(seite, k.website, { ausserPfad: i.pfad });
  if (kritisch.length) throw new Verboten(`Seit der Freigabe passt etwas nicht mehr: ${kritisch[0]}`);

  await k.ablage.ablegen(seite);
  const pfad = k.website.regeln.seitenPfad(seite);
  db.buchen(() => {
    setzeStatus(db, id, "Veröffentlicht", wer, `über ${k.ablage.name}`);
    db.tun("UPDATE inhalte SET veroeffentlicht = COALESCE(veroeffentlicht, ?), pfad = ?, geplant_fuer = NULL WHERE id = ?", heute(), pfad, id);
    if (i.keyword_id) db.tun("UPDATE keywords SET status = 'abgedeckt', ziel_seite = ? WHERE id = ?", pfad, i.keyword_id);
  });
  k.melden?.(`Veröffentlicht: ${pfad}. ${k.ablage.dauer ?? ""}`.trim());
  return { pfad, dauer: k.ablage.dauer ?? null };
}

/* Fällige Termine. AUTO_PUBLISH=false (Standard): nur erinnern, geklickt wird im SEO Center.
   AUTO_PUBLISH=true: zum Termin online stellen, aber auch dann nur mit Freigabe. */
async function geplantes(k) {
  const faellig = k.db.alle("SELECT * FROM inhalte WHERE status = 'Geplant' AND geplant_fuer <= ?", heute());
  const online = [];
  for (const i of faellig) {
    if (!k.einstellungen.autoPublish) {
      k.melden(`„${i.titel}“ ist für ${i.geplant_fuer} geplant und wartet auf „Veröffentlichen“.`, "hinweis");
      continue;
    }
    try {
      online.push((await veroeffentlichen(k, i.id, PROGRAMM)).pfad);
    } catch (e) {
      k.melden(`„${i.titel}“: ${e.message}`, "fehler");
    }
  }
  return { faellig: faellig.length, online };
}

/* Offene Ideen und Briefings abarbeiten, bis das Kostenlimit oder die Menge erreicht ist */
async function entwuerfe(k, { hoechstens = 2 } = {}) {
  if (!k.ki) {
    k.melden("Claude ist nicht verbunden, deshalb entstehen keine Briefings und Texte.", "hinweis");
    return { bearbeitet: [] };
  }
  const bearbeitet = [];
  for (const i of k.db.alle("SELECT id, titel FROM inhalte WHERE status IN ('Idee','Recherche','Briefing') ORDER BY id LIMIT ?", hoechstens)) {
    try {
      const e = await bearbeiten(k, i.id);
      bearbeitet.push({ id: i.id, status: e.status });
    } catch (e) {
      if (e instanceof LimitErreicht) {
        k.melden(e.message, "hinweis");
        break;
      }
      if (e instanceof KiAblehnung) setzeStatus(k.db, i.id, "Abgelehnt", PROGRAMM, e.message);
      k.melden(`„${i.titel}“: ${e.message}`, "fehler");
    }
  }
  return { bearbeitet };
}

async function bestandAbgleichen(k) {
  await k.website.aktualisieren?.();
  const neu = k.website.seiten().filter((s) => uebernehmen(k.db, s, k.website.regeln.seitenPfad(s))).length;
  if (neu) k.melden(`${neu} Ratgeber aus inhalte/ratgeber.json neu übernommen oder aktualisiert.`);
  return { neu };
}

async function wettbewerb(k) {
  const ergebnis = await beobachten(k);
  const offen = luecken(k).slice(0, 5);
  if (offen.length) k.melden(`Das haben mehrere Wettbewerber, kfz-zulassungsprofis.de noch nicht: ${offen.map((x) => `${x.begriff} (${x.anbieter})`).join(", ")}.`);
  return { ...ergebnis, luecken: offen.map((x) => x.begriff) };
}

function veraltetes(k) {
  const grenze = tageZurueck(270);
  let n = 0;
  for (const s of k.website.seiten())
    if ((s.dateModified ?? s.datePublished) < grenze)
      n += empfehlen(k.db, {
        art: "pruefen", schluessel: `alter:${s.slug}:${heute().slice(0, 4)}`, titel: `${s.title}: noch aktuell?`, seite: k.website.regeln.seitenPfad(s),
        text: "Seit neun Monaten unverändert. Durchlesen, amtliche Angaben gegen die Quellen prüfen und nur bei einer echten Änderung ein neues Datum setzen.", belege: { stand: s.dateModified ?? s.datePublished },
      });
  k.melden(`${n} Ratgeber zum Nachlesen vorgeschlagen.`);
  return { n };
}

/* ---------- Läufe ---------- */

const wochenSchluessel = (d = new Date()) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return `${t.getUTCFullYear()}-KW${Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86_400_000 + 1) / 7)}`;
};

export const LAEUFE = {
  taeglich: {
    schluessel: () => heute(),
    schritte: [
      ["Performance Analyst", (k) => zahlenHolen(k)],
      ["Technical SEO", (k) => technikPruefen(k)],
      ["KI-Suche", (k) => kiZahlenHolen(k)],
      ["Bestand der Website", (k) => bestandAbgleichen(k)],
      ["Veröffentlichungsplan", (k) => geplantes(k)],
      ["Empfehlungen", (k) => chancenFinden(k)],
      ["Kosten", (k) => kostenWarnung(k)],
    ],
  },
  woechentlich: {
    schluessel: () => wochenSchluessel(),
    schritte: [
      ["Performance Analyst", (k) => zahlenHolen(k)],
      ["Keyword Research", async (k) => ({ themen: themenEinlesen(k, k.website.themen()), google: ausSearchConsole(k), volumen: await suchvolumen(k) })],
      ["Competitor Intelligence", (k) => wettbewerb(k)],
      ["SEO Strategist", async (k) => (await k.website.aktualisieren?.(), { ...priorisieren(k), ...ideenAnlegen(k) })],
      ["Content Writer", (k) => entwuerfe(k)],
      ["Bericht", (k) => (berichtErstellen(k, "woche"), null)],
    ],
  },
  monatlich: {
    schluessel: () => heute().slice(0, 7),
    schritte: [
      ["Performance Analyst", (k) => zahlenHolen(k, 35)],
      ["Technical SEO", async (k) => ({ technik: await technikPruefen(k), ladezeiten: await ladezeiten(k) })],
      ["Aktualität", (k) => veraltetes(k)],
      [
        "Keyword Research",
        (k) => {
          if (!k.ki) return k.melden("Claude ist nicht verbunden, deshalb keine neuen Themenvorschläge.", "hinweis"), null;
          return vorschlagen(k);
        },
      ],
      ["SEO Strategist", (k) => priorisieren(k)],
      ["Bericht", (k) => (berichtErstellen(k, "monat"), null)],
    ],
  },
};

export function lauf(k, art, { ausloeser = "Hand", erzwingen = false } = {}) {
  const l = LAEUFE[art];
  if (!l) throw new Error(`Den Lauf „${art}“ gibt es nicht (${Object.keys(LAEUFE).join(", ")}).`);
  return starteLauf(k, { art, ausloeser, schluessel: erzwingen ? null : `${art}:${l.schluessel()}`, schritte: l.schritte });
}

/* Einzelne Aufgabe aus dem SEO Center, ebenfalls mit Protokoll und Sperre */
export const aufgabe = (k, name, modul, arbeit, ausloeser) => starteLauf(k, { art: name, ausloeser, schritte: [[modul, arbeit]] });
