/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Datenbank (SQLite, eine Datei, ohne Zusatzpaket).

   Liegt außerhalb von Git (seo-intelligence/daten/ oder SEO_DATEN), weil hier
   Entwürfe, Google-Zahlen und Protokolle stehen und das Repo öffentlich ist.
   Neue Spalten oder Tabellen: unten in STUFEN ergänzen, nie eine alte Stufe ändern.
   ================================================================== */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export const STATUS = [
  "Idee",
  "Recherche",
  "Briefing",
  "In Bearbeitung",
  "Qualitätsprüfung",
  "Bereit zur Freigabe",
  "Freigegeben",
  "Geplant",
  "Veröffentlicht",
  "Aktualisierung erforderlich",
  "Abgelehnt",
];

const STUFEN = [
  `
  CREATE TABLE cluster (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, angebot TEXT, kategorie TEXT, beschreibung TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE keywords (
    id INTEGER PRIMARY KEY,
    begriff TEXT NOT NULL, schluessel TEXT NOT NULL, markt TEXT NOT NULL DEFAULT 'DE',
    cluster_id INTEGER REFERENCES cluster(id), angebot TEXT, kategorie TEXT,
    absicht TEXT NOT NULL DEFAULT 'unbekannt' CHECK (absicht IN ('kauf','vergleich','information','marke','unbekannt')),
    ziel_art TEXT CHECK (ziel_art IN ('ratgeber')), ziel_seite TEXT, hinweis TEXT NOT NULL DEFAULT '',
    herkunft TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen','abgedeckt','in-arbeit','verworfen')),
    punkte REAL, datenlage REAL, bewertung TEXT, ueberschneidung TEXT,
    angelegt TEXT NOT NULL, bewertet TEXT,
    UNIQUE (schluessel, markt)
  );
  /* Messwerte immer mit Quelle und Zeitpunkt. Fehlt ein Wert, gibt es keine Zeile (= unbekannt). */
  CREATE TABLE keyword_messwerte (
    id INTEGER PRIMARY KEY, keyword_id INTEGER NOT NULL REFERENCES keywords(id) ON DELETE CASCADE,
    art TEXT NOT NULL, wert REAL NOT NULL, markt TEXT NOT NULL, quelle TEXT NOT NULL, zeitraum TEXT NOT NULL DEFAULT '', gemessen TEXT NOT NULL,
    UNIQUE (keyword_id, art, markt, quelle)
  );
  CREATE TABLE inhalte (
    id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, art TEXT NOT NULL CHECK (art IN ('ratgeber')),
    titel TEXT NOT NULL, status TEXT NOT NULL, keyword_id INTEGER REFERENCES keywords(id), kategorie TEXT, angebot TEXT,
    geplant_fuer TEXT, veroeffentlicht TEXT, pfad TEXT, notiz TEXT NOT NULL DEFAULT '',
    angelegt TEXT NOT NULL, geaendert TEXT NOT NULL
  );
  CREATE TABLE status_verlauf (
    id INTEGER PRIMARY KEY, inhalt_id INTEGER NOT NULL REFERENCES inhalte(id) ON DELETE CASCADE,
    von TEXT, nach TEXT NOT NULL, wer TEXT NOT NULL, grund TEXT NOT NULL DEFAULT '', zeit TEXT NOT NULL
  );
  CREATE TABLE briefings (
    id INTEGER PRIMARY KEY, inhalt_id INTEGER NOT NULL REFERENCES inhalte(id) ON DELETE CASCADE,
    version INTEGER NOT NULL, daten TEXT NOT NULL, von TEXT NOT NULL, zeit TEXT NOT NULL, UNIQUE (inhalt_id, version)
  );
  CREATE TABLE versionen (
    id INTEGER PRIMARY KEY, inhalt_id INTEGER NOT NULL REFERENCES inhalte(id) ON DELETE CASCADE,
    version INTEGER NOT NULL, daten TEXT NOT NULL, pruefsumme TEXT NOT NULL, von TEXT NOT NULL, grund TEXT NOT NULL, zeit TEXT NOT NULL,
    UNIQUE (inhalt_id, version)
  );
  CREATE TABLE quellen (
    id INTEGER PRIMARY KEY, version_id INTEGER NOT NULL REFERENCES versionen(id) ON DELETE CASCADE,
    url TEXT NOT NULL, titel TEXT NOT NULL, herausgeber TEXT NOT NULL, abgerufen TEXT NOT NULL,
    erreichbar INTEGER, geprueft TEXT, UNIQUE (version_id, url)
  );
  CREATE TABLE pruefberichte (
    id INTEGER PRIMARY KEY, version_id INTEGER NOT NULL REFERENCES versionen(id) ON DELETE CASCADE,
    bestanden INTEGER NOT NULL, kritisch TEXT NOT NULL, hinweise TEXT NOT NULL, faktencheck TEXT, zeit TEXT NOT NULL
  );
  CREATE TABLE freigaben (
    id INTEGER PRIMARY KEY, inhalt_id INTEGER NOT NULL REFERENCES inhalte(id) ON DELETE CASCADE,
    version_id INTEGER NOT NULL REFERENCES versionen(id), entscheidung TEXT NOT NULL CHECK (entscheidung IN ('freigegeben','abgelehnt')),
    wer TEXT NOT NULL, kommentar TEXT NOT NULL DEFAULT '', zeit TEXT NOT NULL
  );
  CREATE TABLE laeufe (
    id INTEGER PRIMARY KEY, art TEXT NOT NULL, schluessel TEXT UNIQUE, ausloeser TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('laeuft','fertig','teilweise','fehler','abgebrochen')),
    start TEXT NOT NULL, ende TEXT, ergebnis TEXT
  );
  CREATE TABLE protokoll (
    id INTEGER PRIMARY KEY, lauf_id INTEGER REFERENCES laeufe(id) ON DELETE CASCADE,
    modul TEXT NOT NULL, stufe TEXT NOT NULL CHECK (stufe IN ('info','hinweis','fehler')), text TEXT NOT NULL, zeit TEXT NOT NULL
  );
  CREATE TABLE verbrauch (
    id INTEGER PRIMARY KEY, lauf_id INTEGER REFERENCES laeufe(id) ON DELETE SET NULL, modul TEXT NOT NULL, dienst TEXT NOT NULL,
    modell TEXT NOT NULL, eingabe INTEGER NOT NULL DEFAULT 0, ausgabe INTEGER NOT NULL DEFAULT 0, dollar REAL NOT NULL, zeit TEXT NOT NULL
  );
  CREATE TABLE gsc (
    datum TEXT NOT NULL, land TEXT NOT NULL, geraet TEXT NOT NULL, seite TEXT NOT NULL, anfrage TEXT NOT NULL,
    klicks INTEGER NOT NULL, impressionen INTEGER NOT NULL, position REAL NOT NULL,
    PRIMARY KEY (datum, land, geraet, seite, anfrage)
  ) WITHOUT ROWID;
  /* Summen je Tag und Land. Google lässt seltene Suchbegriffe weg, deshalb sind diese Zahlen höher. */
  CREATE TABLE gsc_summen (
    datum TEXT NOT NULL, land TEXT NOT NULL, klicks INTEGER NOT NULL, impressionen INTEGER NOT NULL, position REAL NOT NULL,
    PRIMARY KEY (datum, land)
  ) WITHOUT ROWID;
  CREATE TABLE wettbewerber (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, domain TEXT NOT NULL UNIQUE, markt TEXT NOT NULL, notiz TEXT NOT NULL DEFAULT '', aktiv INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE wettbewerb_seiten (
    id INTEGER PRIMARY KEY, wettbewerber_id INTEGER NOT NULL REFERENCES wettbewerber(id) ON DELETE CASCADE,
    url TEXT NOT NULL, titel TEXT NOT NULL DEFAULT '', ueberschriften TEXT NOT NULL DEFAULT '[]',
    zuerst TEXT NOT NULL, zuletzt TEXT NOT NULL, UNIQUE (wettbewerber_id, url)
  );
  CREATE TABLE technik (
    id INTEGER PRIMARY KEY, schwere TEXT NOT NULL CHECK (schwere IN ('kritisch','hinweis')), text TEXT NOT NULL UNIQUE,
    zuerst TEXT NOT NULL, zuletzt TEXT NOT NULL, behoben TEXT
  );
  CREATE TABLE empfehlungen (
    id INTEGER PRIMARY KEY, art TEXT NOT NULL, schluessel TEXT NOT NULL UNIQUE, titel TEXT NOT NULL, text TEXT NOT NULL,
    seite TEXT, belege TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'offen' CHECK (status IN ('offen','erledigt','verworfen')),
    angelegt TEXT NOT NULL, geaendert TEXT NOT NULL
  );
  CREATE TABLE berichte (
    id INTEGER PRIMARY KEY, art TEXT NOT NULL, von TEXT NOT NULL, bis TEXT NOT NULL, daten TEXT NOT NULL, zeit TEXT NOT NULL, UNIQUE (art, von, bis)
  );
  /* Anfragen von Hand gezählt, ohne Namen und Kontaktdaten */
  CREATE TABLE anfragen (
    id INTEGER PRIMARY KEY, datum TEXT NOT NULL, markt TEXT NOT NULL CHECK (markt IN ('DE','andere')), weg TEXT NOT NULL, leistung TEXT NOT NULL DEFAULT '', seite TEXT NOT NULL DEFAULT '', wer TEXT NOT NULL
  );
  CREATE TABLE sperren (name TEXT PRIMARY KEY, inhaber TEXT NOT NULL, bis INTEGER NOT NULL);
  CREATE INDEX inhalte_status ON inhalte(status);
  CREATE INDEX protokoll_lauf ON protokoll(lauf_id);
  CREATE INDEX verbrauch_zeit ON verbrauch(zeit);
  CREATE INDEX keywords_status ON keywords(status, punkte);
  `,
  /* KI-Suche (module/ki-suche.mjs) */
  `
  /* Googles KI-Antworten. seite = '' ist die Summe des Tages. */
  CREATE TABLE ki_google (
    datum TEXT NOT NULL, seite TEXT NOT NULL, klicks INTEGER NOT NULL, impressionen INTEGER NOT NULL, PRIMARY KEY (datum, seite)
  ) WITHOUT ROWID;
  /* Zähler aus dem Zugriffsprotokoll, ohne IP-Adressen */
  CREATE TABLE ki_abrufe (
    datum TEXT NOT NULL, dienst TEXT NOT NULL, seite TEXT NOT NULL, gelesen INTEGER NOT NULL, abgewiesen INTEGER NOT NULL, PRIMARY KEY (datum, dienst, seite)
  ) WITHOUT ROWID;
  CREATE TABLE ki_besuche (
    datum TEXT NOT NULL, von TEXT NOT NULL, seite TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (datum, von, seite)
  ) WITHOUT ROWID;
  CREATE TABLE ki_seiten (
    seite TEXT PRIMARY KEY, titel TEXT NOT NULL, antwort INTEGER NOT NULL, fragen INTEGER NOT NULL, quellen INTEGER NOT NULL, ratgeber INTEGER NOT NULL
  );
  /* Wann eine Quelle zuletzt gelesen wurde, was dabei schiefging und was sonst noch aufgefallen ist */
  CREATE TABLE ki_stand (
    quelle TEXT PRIMARY KEY CHECK (quelle IN ('google','protokoll','seiten')), zeit TEXT, seit TEXT, fehler TEXT, fehler_zeit TEXT, daten TEXT NOT NULL DEFAULT '{}'
  );
  `,
];

export const jetzt = () => new Date().toISOString();
export const heute = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
export const tageZurueck = (tage, ab = new Date()) => heute(new Date(ab.getTime() - tage * 86_400_000));

export function oeffneDb(ordnerOderSpeicher) {
  const speicher = ordnerOderSpeicher === ":memory:";
  if (!speicher) fs.mkdirSync(ordnerOderSpeicher, { recursive: true, mode: 0o700 });
  const datei = speicher ? ":memory:" : path.join(ordnerOderSpeicher, "seo.db");
  const roh = new DatabaseSync(datei);
  if (!speicher) fs.chmodSync(datei, 0o600);
  /* Zuerst die Wartezeit: Dashboard und Zeitplan können im selben Augenblick öffnen. Das Umschalten
     auf WAL wartet bei SQLite nicht immer von selbst, deshalb wird es bei Bedarf wiederholt. */
  roh.exec("PRAGMA busy_timeout = 8000; PRAGMA foreign_keys = ON;");
  for (let versuch = 1; roh.prepare("PRAGMA journal_mode").get().journal_mode !== "wal" && !speicher; versuch++) {
    try {
      roh.exec("PRAGMA journal_mode = WAL");
    } catch (e) {
      if (e.errcode !== 5 || versuch >= 40) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }

  const db = {
    roh,
    datei,
    alle: (sql, ...werte) => roh.prepare(sql).all(...werte),
    eine: (sql, ...werte) => roh.prepare(sql).get(...werte),
    tun: (sql, ...werte) => roh.prepare(sql).run(...werte),
    /* Alles oder nichts. Läuft schon eine Buchung, gehört der Aufruf dazu. */
    buchen(arbeit) {
      if (roh.isTransaction) return arbeit();
      roh.exec("BEGIN IMMEDIATE");
      try {
        const ergebnis = arbeit();
        roh.exec("COMMIT");
        return ergebnis;
      } catch (e) {
        roh.exec("ROLLBACK");
        throw e;
      }
    },
    schliessen: () => roh.close(),
  };

  db.buchen(() => {
    const stand = roh.prepare("PRAGMA user_version").get().user_version;
    if (stand > STUFEN.length) throw new Error(`Die Datenbank ist neuer als dieses Programm (Stufe ${stand}). Bitte das Programm aktualisieren.`);
    for (let i = stand; i < STUFEN.length; i++) roh.exec(STUFEN[i]);
    roh.exec(`PRAGMA user_version = ${STUFEN.length}`);
  });
  return db;
}

/* Sicherung als eigene Datei (für die nächtliche Kopie auf dem Server) */
export function sichern(db, ziel) {
  fs.mkdirSync(path.dirname(ziel), { recursive: true, mode: 0o700 });
  if (fs.existsSync(ziel)) fs.rmSync(ziel);
  db.tun("VACUUM INTO ?", ziel);
  fs.chmodSync(ziel, 0o600);
}
