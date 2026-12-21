/* Modul 1, SEO Strategist: Themenfelder, Bewertung und Reihenfolge.

   Die Punkte sind eine Rechenregel, keine Vorhersage. Jeder Teilwert trägt seine Herkunft:
   „gemessen“ (Google, DataForSEO), „Regel“ (aus dem Suchbegriff abgeleitet) oder
   „unbekannt“. Unbekanntes fließt nicht ein, es senkt stattdessen die Datenlage. */
import { jetzt } from "../kern/db.mjs";
import { UEBERSCHNEIDUNG_AB, aehnlich, slugAus } from "../kern/begriffe.mjs";
import { anlegen } from "../kern/inhalte.mjs";

export const PROGRAMM = { name: "SEO Center", art: "programm" };

const ABSICHT = { kauf: 1, vergleich: 0.7, information: 0.4, marke: 0.1 };

/* Das nächste Stück der Website, das dieselbe Suche schon bedient */
export function ueberschneidung(begriff, bestand, ausser = null) {
  let beste = null;
  for (const b of bestand) {
    if (ausser && b.pfad === ausser) continue;
    const wert = Math.max(0, ...b.begriffe.map((x) => aehnlich(begriff, x)));
    if (wert > (beste?.wert ?? 0)) beste = { pfad: b.pfad, titel: b.titel, wert: Math.round(wert * 100) / 100 };
  }
  return beste;
}

export function bewerten(kw, { messwerte, bestand, gewichte }) {
  const gemessen = (art) => messwerte.filter((m) => m.art === art);
  const teile = {};

  teile.kaufabsicht = kw.absicht in ABSICHT ? { wert: ABSICHT[kw.absicht], herkunft: "Regel", text: `Suchabsicht „${kw.absicht}“` } : { wert: null, herkunft: "unbekannt", text: "Suchabsicht nicht eingeordnet" };
  teile.relevanz = kw.angebot
    ? { wert: 1, herkunft: "Regel", text: `passt zu ${kw.angebot}` }
    : { wert: 0.3, herkunft: "Regel", text: "keiner Leistung zugeordnet" };

  /* Nachfrage: echtes Suchvolumen geht vor, sonst Impressionen der eigenen Website. Keine Zahl = unbekannt.
     Impressionen zeigen nur einen Ausschnitt (so weit vorn wurde die Seite gezeigt), deshalb höchstens 0,8. */
  const volumen = gemessen("suchvolumen").reduce((s, m) => s + m.wert, 0);
  const impressionen = gemessen("impressionen").reduce((s, m) => s + m.wert, 0);
  if (gemessen("suchvolumen").length)
    teile.nachfrage = { wert: Math.min(1, Math.log10(volumen + 1) / 3.5), herkunft: "gemessen", text: `Suchvolumen ${volumen} im Monat (${gemessen("suchvolumen")[0].quelle})` };
  else if (impressionen > 0)
    teile.nachfrage = { wert: Math.min(0.8, Math.log10(impressionen + 1) / 3), herkunft: "gemessen", text: `${impressionen} Impressionen in 28 Tagen (Search Console)` };
  else teile.nachfrage = { wert: null, herkunft: "unbekannt", text: "keine Messwerte" };

  const naechste = ueberschneidung(kw.begriff, bestand);
  const position = gemessen("position")[0]?.wert;
  if (naechste && naechste.wert >= UEBERSCHNEIDUNG_AB)
    teile.luecke = { wert: position > 20 ? 0.4 : 0, herkunft: "Regel", text: `${naechste.pfad} bedient diese Suche schon${position ? ` (Position ${position.toFixed(0)})` : ""}` };
  else teile.luecke = { wert: 1, herkunft: "Regel", text: "noch keine eigene Seite" };

  const schwierigkeit = gemessen("schwierigkeit")[0]?.wert;
  teile.wettbewerb = schwierigkeit === undefined ? { wert: null, herkunft: "unbekannt", text: "keine Messwerte" } : { wert: 1 - schwierigkeit / 100, herkunft: "gemessen", text: `Schwierigkeit ${schwierigkeit} von 100` };
  teile.aufwand = { wert: 0.8, herkunft: "Regel", text: "ein Ratgeber-Artikel" };

  let punkte = 0;
  let bekannt = 0;
  let gesamt = 0;
  for (const [name, gewicht] of Object.entries(gewichte)) {
    gesamt += gewicht;
    if (teile[name].wert === null) continue;
    bekannt += gewicht;
    punkte += gewicht * teile[name].wert;
  }
  return {
    punkte: bekannt ? Math.round((punkte / bekannt) * 100) : 0,
    datenlage: Math.round((bekannt / gesamt) * 100),
    teile,
    ueberschneidung: naechste && naechste.wert >= UEBERSCHNEIDUNG_AB ? naechste : null,
  };
}

/* Themenfelder: Jeder Suchbegriff gehört zur Leistung, die er stützt */
function clusterZuordnen(k) {
  const { db } = k;
  for (const a of k.website.angebote) {
    if (!db.eine("SELECT 1 FROM keywords WHERE angebot = ? AND cluster_id IS NULL", a.pfad)) continue;
    db.tun("INSERT INTO cluster (name, angebot) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET angebot = excluded.angebot", a.name, a.pfad);
    db.tun("UPDATE keywords SET cluster_id = (SELECT id FROM cluster WHERE name = ?) WHERE angebot = ? AND cluster_id IS NULL", a.name, a.pfad);
  }
}

/* Alle offenen Suchbegriffe neu bewerten */
export function priorisieren(k) {
  const { db, einstellungen } = k;
  const bestand = k.website.bestand();
  db.buchen(() => clusterZuordnen(k));
  let abgedeckt = 0;
  const offen = db.alle("SELECT * FROM keywords WHERE status IN ('offen','abgedeckt')");
  db.buchen(() => {
    for (const kw of offen) {
      const b = bewerten(kw, { messwerte: db.alle("SELECT * FROM keyword_messwerte WHERE keyword_id = ?", kw.id), bestand, gewichte: einstellungen.gewichte });
      if (b.ueberschneidung) abgedeckt++;
      db.tun(
        "UPDATE keywords SET punkte = ?, datenlage = ?, bewertung = ?, ueberschneidung = ?, status = ?, ziel_seite = COALESCE(?, ziel_seite), bewertet = ? WHERE id = ?",
        b.punkte, b.datenlage, JSON.stringify(b.teile), b.ueberschneidung && JSON.stringify(b.ueberschneidung),
        b.ueberschneidung ? "abgedeckt" : "offen", b.ueberschneidung?.pfad ?? null, jetzt(), kw.id
      );
    }
  });
  k.melden?.(`${offen.length} Suchbegriffe bewertet, ${abgedeckt} davon bedient schon eine Seite.`);
  return { bewertet: offen.length, abgedeckt };
}

/* Die besten offenen Suchbegriffe als Idee anlegen, aber nie mehr, als jemand prüfen kann.
   Sortiert wird nach Punkten mal Datenlage: Was kaum bekannt ist, soll nicht vor dem Gemessenen stehen. */
export function ideenAnlegen(k, { hoechstens = 2, hoechstensOffen = 6 } = {}) {
  const { db } = k;
  const offen = db.eine("SELECT COUNT(*) AS n FROM inhalte WHERE status NOT IN ('Veröffentlicht','Abgelehnt','Aktualisierung erforderlich')").n;
  const frei = Math.max(0, Math.min(hoechstens, hoechstensOffen - offen));
  if (!frei) {
    k.melden?.(`${offen} Inhalte warten schon auf Bearbeitung oder Freigabe. Es kommen keine neuen dazu.`, "hinweis");
    return { angelegt: [] };
  }
  const beste = db.alle("SELECT * FROM keywords WHERE status = 'offen' AND ziel_art IS NOT NULL AND absicht <> 'marke' ORDER BY punkte * datenlage DESC, id LIMIT ?", frei * 4);
  const vergeben = new Set([...k.website.seiten().map((s) => s.slug), ...k.website.belegteAdressen()]);
  const angelegt = [];
  for (const kw of beste) {
    if (angelegt.length >= frei) break;
    const slug = slugAus(kw.begriff);
    /* Zwei offene Inhalte für dieselbe Suche würden sich später gegenseitig im Weg stehen */
    const doppelt = db.alle("SELECT k.begriff FROM inhalte i JOIN keywords k ON k.id = i.keyword_id WHERE i.status <> 'Abgelehnt'").some((x) => aehnlich(x.begriff, kw.begriff) >= UEBERSCHNEIDUNG_AB);
    if (!slug || vergeben.has(slug) || doppelt || db.eine("SELECT 1 FROM inhalte WHERE slug = ?", slug)) continue;
    angelegt.push(anlegen(db, { slug, art: "ratgeber", titel: kw.begriff, keywordId: kw.id, kategorie: kw.kategorie, angebot: kw.angebot, notiz: kw.hinweis }, PROGRAMM));
  }
  k.melden?.(angelegt.length ? `Neue Ideen: ${angelegt.map((i) => i.titel).join(", ")}.` : "Keine neue Idee mit eigener Suchabsicht gefunden.");
  return { angelegt: angelegt.map((i) => i.id) };
}
