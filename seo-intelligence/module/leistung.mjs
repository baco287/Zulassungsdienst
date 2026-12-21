/* Modul 8, Performance Analyst: holt die Google-Zahlen, vergleicht Zeiträume, schreibt
   Berichte. Deutschland getrennt von den übrigen Ländern. Sind die Zahlen zu klein für eine Aussage,
   steht das im Bericht, statt aus drei Klicks einen Trend zu machen. */
import { heute, jetzt, tageZurueck } from "../kern/db.mjs";
import { verbrauchStand } from "../kern/ki.mjs";

/* Unter diesen Impressionen je Zeitraum ist ein Vergleich Zufall */
export const MINDEST_IMPRESSIONEN = 100;
const MINDEST_SEITE = 30;

export function empfehlen(db, { art, schluessel, titel, text, seite = null, belege = {} }) {
  return db.tun(
    `INSERT INTO empfehlungen (art, schluessel, titel, text, seite, belege, angelegt, geaendert) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (schluessel) DO UPDATE SET text = excluded.text, belege = excluded.belege, geaendert = excluded.geaendert WHERE empfehlungen.status = 'offen'`,
    art, schluessel, titel, text, seite, JSON.stringify(belege), jetzt(), jetzt()
  ).changes;
}

/* Google ändert die letzten Tage noch, deshalb wird jedes Mal ein Stück neu geholt */
export async function zahlenHolen(k, tage = 10) {
  const { db, gsc } = k;
  if (!gsc) {
    k.melden?.("Search Console ist nicht verbunden (Dienstkonto fehlt).", "hinweis");
    return { verbunden: false };
  }
  const erster = db.eine("SELECT MIN(datum) AS d FROM gsc_summen").d;
  const von = tageZurueck(erster ? tage : 480);
  const bis = heute();
  const [einzeln, summen] = [await gsc.einzeln(von, bis), await gsc.summen(von, bis)];
  db.buchen(() => {
    /* Nur ersetzen, was Google auch geliefert hat: Eine leere Antwort löscht keine Zahlen */
    for (const d of new Set(einzeln.map((z) => z.datum))) db.tun("DELETE FROM gsc WHERE datum = ?", d);
    for (const d of new Set(summen.map((z) => z.datum))) db.tun("DELETE FROM gsc_summen WHERE datum = ?", d);
    for (const z of einzeln) db.tun("INSERT OR REPLACE INTO gsc VALUES (?, ?, ?, ?, ?, ?, ?, ?)", z.datum, z.land, z.geraet, z.seite, z.anfrage, z.klicks, z.impressionen, z.position);
    for (const z of summen) db.tun("INSERT OR REPLACE INTO gsc_summen VALUES (?, ?, ?, ?, ?)", z.datum, z.land, z.klicks, z.impressionen, z.position);
  });
  const letzter = db.eine("SELECT MAX(datum) AS d FROM gsc_summen").d;
  k.melden?.(`Google-Zahlen von ${von} bis ${letzter ?? "(noch keine)"} gespeichert.`);
  return { verbunden: true, zeilen: einzeln.length, letzter };
}

const LAENDER = { DE: ["DEU"] };

export function summe(db, von, bis, markt = null) {
  const wo = markt ? `AND land IN (${LAENDER[markt].map(() => "?").join(",")})` : "";
  const r = db.eine(
    `SELECT COALESCE(SUM(klicks),0) AS klicks, COALESCE(SUM(impressionen),0) AS impressionen, SUM(position * impressionen) / NULLIF(SUM(impressionen),0) AS position, COUNT(DISTINCT datum) AS tage
     FROM gsc_summen WHERE datum BETWEEN ? AND ? ${wo}`,
    von, bis, ...(markt ? LAENDER[markt] : [])
  );
  return { ...r, ctr: r.impressionen ? r.klicks / r.impressionen : null };
}

const pfad = (url) => url.replace(/^https?:\/\/[^/]+/, "") || "/";
const jeFeld = (db, feld, von, bis) =>
  new Map(
    db
      .alle(`SELECT ${feld} AS name, SUM(klicks) AS klicks, SUM(impressionen) AS impressionen, SUM(position * impressionen) / SUM(impressionen) AS position FROM gsc WHERE datum BETWEEN ? AND ? GROUP BY ${feld}`, von, bis)
      .map((z) => [feld === "seite" ? pfad(z.name) : z.name, z])
  );

export function vergleich(db, tage, ende = null) {
  const bis = ende ?? db.eine("SELECT MAX(datum) AS d FROM gsc_summen").d;
  if (!bis) return null;
  const tag = (n) => heute(new Date(new Date(`${bis}T12:00:00Z`).getTime() - n * 86_400_000));
  const jetztVon = tag(tage - 1);
  const vorBis = tag(tage);
  const vorVon = tag(2 * tage - 1);
  const block = (markt) => {
    const a = summe(db, jetztVon, bis, markt);
    const b = summe(db, vorVon, vorBis, markt);
    return { jetzt: a, vorher: b, aussagekraeftig: a.impressionen >= MINDEST_IMPRESSIONEN && b.impressionen >= MINDEST_IMPRESSIONEN && b.tage >= tage * 0.8 };
  };
  const liste = (feld) => {
    const a = jeFeld(db, feld, jetztVon, bis);
    const b = jeFeld(db, feld, vorVon, vorBis);
    return [...a].map(([name, z]) => ({ name, klicks: z.klicks, impressionen: z.impressionen, position: z.position, vorher: b.get(name) ?? null })).sort((x, y) => y.klicks - x.klicks || y.impressionen - x.impressionen);
  };
  return { von: jetztVon, bis, vorVon, vorBis, gesamt: block(null), DE: block("DE"), seiten: liste("seite"), anfragen: liste("anfrage") };
}

/* Vorschläge aus den Zahlen. Jede Schwelle steht hier, die Belege hängen an der Empfehlung. */
export function chancenFinden(k) {
  const { db } = k;
  const v = vergleich(db, 28);
  if (!v) return { neu: 0 };
  let neu = 0;
  for (const s of v.seiten) {
    if (s.impressionen < MINDEST_SEITE) continue;
    const belege = { zeitraum: `${v.von} bis ${v.bis}`, impressionen: s.impressionen, klicks: s.klicks, position: s.position };
    if (s.position > 8 && s.position <= 20)
      neu += empfehlen(db, { art: "ausbauen", schluessel: `ausbauen:${s.name}`, titel: `${s.name} steht kurz vor Seite 1`, text: "Inhalt vertiefen, offene Fragen beantworten, von passenden Seiten aus verlinken.", seite: s.name, belege });
    if (s.position <= 8 && s.klicks / s.impressionen < 0.01 && s.impressionen >= MINDEST_IMPRESSIONEN)
      neu += empfehlen(db, { art: "titel", schluessel: `titel:${s.name}`, titel: `${s.name} wird gesehen, aber selten angeklickt`, text: "Titel und Beschreibung prüfen: Versprechen sie genau das, wonach gesucht wurde?", seite: s.name, belege });
    if (s.vorher && v.gesamt.aussagekraeftig && s.vorher.impressionen >= MINDEST_SEITE && s.klicks < s.vorher.klicks * 0.6 && s.vorher.klicks >= 5)
      neu += empfehlen(db, { art: "ruecklaeufig", schluessel: `ruecklaeufig:${s.name}:${v.bis.slice(0, 7)}`, titel: `${s.name} verliert Klicks`, text: "Prüfen, ob der Inhalt veraltet ist oder eine andere Seite dieselbe Suche bedient.", seite: s.name, belege: { ...belege, vorher: s.vorher.klicks } });
  }
  k.melden?.(`${v.seiten.length} Seiten ausgewertet, ${neu} Empfehlungen neu oder ergänzt.`);
  return { neu };
}

export function berichtErstellen(k, art) {
  const { db, einstellungen: e } = k;
  const v = vergleich(db, art === "woche" ? 7 : 28);
  if (!v) {
    k.melden?.("Noch keine Google-Zahlen, deshalb kein Bericht.", "hinweis");
    return null;
  }
  const seit = `${v.von}T00:00:00`;
  const zaehlen = (sql, ...w) => db.eine(sql, ...w).n;
  const daten = {
    vergleich: { ...v, seiten: v.seiten.slice(0, 25), anfragen: v.anfragen.slice(0, 40) },
    veroeffentlicht: db.alle("SELECT titel, pfad, veroeffentlicht FROM inhalte WHERE veroeffentlicht >= ? ORDER BY veroeffentlicht DESC", v.von),
    warten: zaehlen("SELECT COUNT(*) AS n FROM inhalte WHERE status = 'Bereit zur Freigabe'"),
    technik: { kritisch: zaehlen("SELECT COUNT(*) AS n FROM technik WHERE schwere = 'kritisch' AND behoben IS NULL"), behoben: zaehlen("SELECT COUNT(*) AS n FROM technik WHERE behoben >= ?", seit) },
    empfehlungen: db.alle("SELECT titel, text, seite FROM empfehlungen WHERE status = 'offen' ORDER BY geaendert DESC LIMIT 10"),
    anfragen: { DE: zaehlen("SELECT COUNT(*) AS n FROM anfragen WHERE markt = 'DE' AND datum BETWEEN ? AND ?", v.von, v.bis), andere: zaehlen("SELECT COUNT(*) AS n FROM anfragen WHERE markt = 'andere' AND datum BETWEEN ? AND ?", v.von, v.bis), herkunft: "von Hand gezählt" },
    kosten: { ...verbrauchStand(db), limit: e.kostenlimitDollar },
  };
  db.tun(
    "INSERT INTO berichte (art, von, bis, daten, zeit) VALUES (?, ?, ?, ?, ?) ON CONFLICT (art, von, bis) DO UPDATE SET daten = excluded.daten, zeit = excluded.zeit",
    art, v.von, v.bis, JSON.stringify(daten), jetzt()
  );
  k.melden?.(`${art === "woche" ? "Wochenbericht" : "Monatsbericht"} ${v.von} bis ${v.bis} gespeichert.`);
  return daten;
}

export function kostenWarnung(k) {
  const s = verbrauchStand(k.db);
  const l = k.einstellungen.kostenlimitDollar;
  for (const [stand, limit, name] of [[s.tag, l.jeTag, "Tageslimit"], [s.monat, l.jeMonat, "Monatslimit"]])
    if (limit && stand >= limit * 0.8) k.melden?.(`${name}: ${stand.toFixed(2)} von ${limit} Dollar verbraucht.`, "hinweis");
  return s;
}
