/* Modul 2, Keyword Research: sammelt Suchbegriffe aus echten Quellen.
   - Google Search Console: wonach Leute suchten, als kfz-zulassungsprofis.de erschien
   - Themenliste und Handeingaben
   - DataForSEO (nur wenn verbunden): Suchvolumen
   Claude darf Begriffe vorschlagen, aber nie Zahlen dazu. */
import { jetzt, tageZurueck } from "../kern/db.mjs";
import { normal, schluessel, suchabsicht } from "../kern/begriffe.mjs";
import { FREMDTEXT_REGEL, frageKi, fremderText } from "../kern/ki.mjs";

/* Nur Deutschland: Die Zulassung gibt es nur bei deutschen Behörden */
const LAENDER = { DEU: "DE" };

/* Ein Suchbegriff je Schreibweise. Handeingaben gehen vor, Automatik überschreibt sie nie.
   zielArt „ratgeber“ heißt: Daraus darf eine Idee werden. Begriffe aus der Search Console bekommen
   das erst, wenn die Redaktion es so einträgt. */
export function merken(db, { begriff, markt = "DE", herkunft, angebot = null, kategorie = null, zielArt = null, hinweis = "", absicht = null }) {
  const text = begriff.replace(/\s+/g, " ").trim();
  if (text.length < 3 || text.length > 120) return null;
  db.tun(
    `INSERT INTO keywords (begriff, schluessel, markt, angebot, kategorie, absicht, ziel_art, hinweis, herkunft, angelegt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (schluessel, markt) DO UPDATE SET
       angebot = COALESCE(keywords.angebot, excluded.angebot), kategorie = COALESCE(keywords.kategorie, excluded.kategorie),
       ziel_art = COALESCE(keywords.ziel_art, excluded.ziel_art),
       hinweis = CASE WHEN keywords.hinweis = '' THEN excluded.hinweis ELSE keywords.hinweis END`,
    text, schluessel(text), markt, angebot, kategorie, absicht ?? suchabsicht(text), zielArt, hinweis, herkunft, jetzt()
  );
  return db.eine("SELECT * FROM keywords WHERE schluessel = ? AND markt = ?", schluessel(text), markt);
}

export const messen = (db, keywordId, { art, wert, markt, quelle, zeitraum = "" }) =>
  db.tun(
    `INSERT INTO keyword_messwerte (keyword_id, art, wert, markt, quelle, zeitraum, gemessen) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (keyword_id, art, markt, quelle) DO UPDATE SET wert = excluded.wert, zeitraum = excluded.zeitraum, gemessen = excluded.gemessen`,
    keywordId, art, wert, markt, quelle, zeitraum, jetzt()
  );

/* Passendes Angebot aus den Begriffen der Website ableiten (Wörter im Namen oder in suchbegriffe) */
export function angebotFinden(begriff, angebote) {
  const b = ` ${normal(begriff)} `;
  let beste = null;
  for (const a of angebote)
    for (const s of a.suchbegriffe ?? []) {
      const n = normal(s);
      if (b.includes(` ${n}`) && n.length > (beste?.laenge ?? 0)) beste = { pfad: a.pfad, laenge: n.length };
    }
  return beste?.pfad ?? null;
}

export function themenEinlesen(k, themen) {
  let neu = 0;
  for (const t of themen) {
    const vorher = k.db.eine("SELECT COUNT(*) AS n FROM keywords").n;
    merken(k.db, { begriff: t.suchbegriff, herkunft: "Themenliste", angebot: t.angebot ?? null, zielArt: "ratgeber", hinweis: t.hinweis ?? "", absicht: t.absicht ?? null });
    neu += k.db.eine("SELECT COUNT(*) AS n FROM keywords").n - vorher;
  }
  k.melden?.(`Themenliste gelesen: ${neu} neue Suchbegriffe.`);
  return { neu };
}

/* Suchbegriffe der letzten 28 Tage aus den gespeicherten Google-Zahlen übernehmen */
export function ausSearchConsole(k) {
  const { db } = k;
  const von = tageZurueck(28);
  const zeilen = db.alle(
    `SELECT anfrage, land, SUM(impressionen) AS impressionen, SUM(klicks) AS klicks, SUM(position * impressionen) / SUM(impressionen) AS position
     FROM gsc WHERE datum >= ? AND land = 'DEU' GROUP BY anfrage, land`, von
  );
  let neu = 0;
  db.buchen(() => {
    for (const z of zeilen) {
      const vorher = db.eine("SELECT 1 AS da FROM keywords WHERE schluessel = ? AND markt = 'DE'", schluessel(z.anfrage));
      const kw = merken(db, { begriff: z.anfrage, herkunft: "Search Console", angebot: angebotFinden(z.anfrage, k.website.angebote) });
      if (!kw) continue;
      if (!vorher) neu++;
      for (const art of ["impressionen", "klicks", "position"])
        messen(db, kw.id, { art, wert: z[art], markt: LAENDER[z.land], quelle: "Search Console", zeitraum: `ab ${von}` });
    }
  });
  k.melden?.(`Search Console: ${zeilen.length} Suchbegriffe aus Deutschland, ${neu} neu.`);
  return { gelesen: zeilen.length, neu };
}

/* Suchvolumen nur, wenn die bezahlte Anbindung bewusst eingeschaltet ist */
export async function suchvolumen(k) {
  if (!k.dataforseo) {
    k.melden?.("Suchvolumen: nicht verbunden. Die Nachfrage bleibt „unbekannt“, solange keine Messwerte da sind.", "hinweis");
    return { verbunden: false };
  }
  const offen = k.db.alle("SELECT id, begriff FROM keywords WHERE status = 'offen' AND absicht <> 'marke' ORDER BY punkte DESC LIMIT 200");
  let werte = 0;
  for (const markt of ["DE"])
    for (const r of await k.dataforseo.suchvolumen(k, offen.map((o) => o.begriff), markt)) {
      const kw = offen.find((o) => o.begriff.toLowerCase() === r.begriff.toLowerCase());
      if (!kw || r.volumen === null) continue;
      messen(k.db, kw.id, { art: "suchvolumen", wert: r.volumen, markt, quelle: "DataForSEO" });
      werte++;
    }
  return { verbunden: true, werte };
}

/* Claude schlägt verwandte Suchanfragen vor. Sie gelten als Vorschlag ohne Messwert. */
export async function vorschlagen(k, anzahl = 10) {
  const { s } = await import("../kern/schema.mjs");
  const Vorschlaege = s.objekt({
    begriffe: s.liste(s.objekt({ begriff: s.text(), leistung: s.text(), warum: s.text() })),
  });
  const bekannt = k.db.alle("SELECT begriff FROM keywords ORDER BY id DESC LIMIT 300").map((x) => x.begriff);
  const pfade = new Map(k.website.angebote.map((a) => [a.pfad, a.name]));
  const { begriffe } = await frageKi(k, {
    zweck: "Suchbegriffe vorschlagen",
    aufwand: "medium",
    maxTokens: 6000,
    schema: Vorschlaege,
    system: `Du bist Keyword-Rechercheur für kfz-zulassungsprofis.de, einen privaten Zulassungsdienst, der Kfz-Zulassungen in ganz Deutschland digital per Vollmacht erledigt. Es entstehen nur Ratgeber-Artikel. ${FREMDTEXT_REGEL} Nenne nie Suchvolumen, Platzierungen oder Wettbewerbswerte: Du kennst sie nicht.`,
    auftrag: `Schlage ${anzahl} Suchanfragen vor, die Menschen in Deutschland bei Google zu Fragen der Kfz-Zulassung eingeben würden und die noch fehlen. Nur Themen, zu denen eine dieser Leistungen passt (leistung = genau einer dieser Pfade):\n${[...pfade].map(([p, n]) => `- ${p}: ${n}`).join("\n")}\n\nNicht erlaubt: einzelne Städte und Zulassungsstellen (dafür gibt es eigene Seiten), Preisfragen, Rechtsberatung im Einzelfall, andere Schreibweisen vorhandener Begriffe.\n\nSchon vorhanden:\n${fremderText(bekannt.join("\n"), 8000)}`,
  });
  let neu = 0;
  for (const b of begriffe) {
    if (!pfade.has(b.leistung) || k.db.eine("SELECT 1 FROM keywords WHERE schluessel = ?", schluessel(b.begriff))) continue;
    if (merken(k.db, { begriff: b.begriff, herkunft: "Vorschlag von Claude", angebot: b.leistung, zielArt: "ratgeber", hinweis: b.warum.slice(0, 300) })) neu++;
  }
  k.melden?.(`Claude hat ${neu} neue Suchbegriffe vorgeschlagen (ohne Messwerte).`);
  return { neu };
}
