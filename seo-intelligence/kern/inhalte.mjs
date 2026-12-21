/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Weg eines Inhalts von der Idee bis zur Website.

   Die Übergänge stehen hier an einer Stelle. Das Programm darf bis „Bereit zur
   Freigabe“ gehen, alles danach entscheidet ein Mensch. Eine Freigabe gilt genau
   für eine Textfassung: Wird der Text danach geändert, ist sie hinfällig.
   ================================================================== */
import crypto from "node:crypto";
import { STATUS, jetzt } from "./db.mjs";

const WEGE = {
  Idee: ["Recherche", "Briefing", "Abgelehnt"],
  Recherche: ["Briefing", "Idee", "Abgelehnt"],
  Briefing: ["In Bearbeitung", "Recherche", "Abgelehnt"],
  "In Bearbeitung": ["Qualitätsprüfung", "Briefing", "Abgelehnt"],
  Qualitätsprüfung: ["Bereit zur Freigabe", "In Bearbeitung", "Abgelehnt"],
  "Bereit zur Freigabe": ["Freigegeben", "In Bearbeitung", "Qualitätsprüfung", "Abgelehnt"],
  Freigegeben: ["Geplant", "Veröffentlicht", "In Bearbeitung", "Abgelehnt"],
  Geplant: ["Veröffentlicht", "Freigegeben", "In Bearbeitung", "Abgelehnt"],
  Veröffentlicht: ["Aktualisierung erforderlich"],
  "Aktualisierung erforderlich": ["Briefing", "In Bearbeitung", "Veröffentlicht"],
  Abgelehnt: ["Idee"],
};
const NUR_MENSCH = new Set(["Freigegeben", "Geplant"]);

export class Verboten extends Error {}

export const inhalt = (db, id) => {
  const i = db.eine("SELECT * FROM inhalte WHERE id = ?", Number(id));
  if (!i) throw new Verboten("Diesen Inhalt gibt es nicht.");
  return i;
};

/* wer: { name, art: „mensch“ | „programm“ } */
export function setzeStatus(db, id, nach, wer, grund = "") {
  return db.buchen(() => {
    const i = inhalt(db, id);
    if (i.status === nach) return i;
    if (!STATUS.includes(nach)) throw new Verboten(`Den Status „${nach}“ gibt es nicht.`);
    if (!WEGE[i.status].includes(nach)) throw new Verboten(`Von „${i.status}“ geht es nicht direkt zu „${nach}“.`);
    if (NUR_MENSCH.has(nach) && wer.art !== "mensch") throw new Verboten(`„${nach}“ darf nur ein Mensch setzen.`);
    if (nach === "Veröffentlicht" && i.status !== "Aktualisierung erforderlich" && !gueltigeFreigabe(db, id))
      throw new Verboten("Ohne Freigabe für genau diese Fassung wird nichts veröffentlicht.");
    db.tun("UPDATE inhalte SET status = ?, geaendert = ? WHERE id = ?", nach, jetzt(), i.id);
    db.tun("INSERT INTO status_verlauf (inhalt_id, von, nach, wer, grund, zeit) VALUES (?, ?, ?, ?, ?, ?)", i.id, i.status, nach, wer.name, grund, jetzt());
    return inhalt(db, id);
  });
}

export function anlegen(db, { slug, art, titel, keywordId = null, kategorie = null, angebot = null, notiz = "" }, wer) {
  return db.buchen(() => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Verboten(`Die Adresse „${slug}“ ist ungültig (nur Kleinbuchstaben, Ziffern, Bindestriche).`);
    if (db.eine("SELECT 1 FROM inhalte WHERE slug = ?", slug)) throw new Verboten(`Die Adresse „${slug}“ ist schon vergeben.`);
    const id = Number(
      db.tun(
        "INSERT INTO inhalte (slug, art, titel, status, keyword_id, kategorie, angebot, notiz, angelegt, geaendert) VALUES (?, ?, ?, 'Idee', ?, ?, ?, ?, ?, ?)",
        slug, art, titel, keywordId, kategorie, angebot, notiz, jetzt(), jetzt()
      ).lastInsertRowid
    );
    db.tun("INSERT INTO status_verlauf (inhalt_id, von, nach, wer, zeit) VALUES (?, NULL, 'Idee', ?, ?)", id, wer.name, jetzt());
    if (keywordId) db.tun("UPDATE keywords SET status = 'in-arbeit' WHERE id = ?", keywordId);
    return inhalt(db, id);
  });
}

/* Was schon auf der Website steht, in die Verwaltung übernehmen. Nur der Stand wird
   abgebildet: Eine laufende Überarbeitung bleibt unangetastet. */
/* seite: ein Eintrag aus inhalte/ratgeber.json (title, datePublished, …), so wie er auf der Website steht */
export function uebernehmen(db, seite, pfad) {
  return db.buchen(() => {
    const wer = { name: "Website", art: "programm" };
    let i = db.eine("SELECT * FROM inhalte WHERE slug = ?", seite.slug);
    if (i && i.status !== "Veröffentlicht") return false;
    if (!i) {
      const id = Number(
        db.tun(
          "INSERT INTO inhalte (slug, art, titel, status, kategorie, angebot, veroeffentlicht, pfad, notiz, angelegt, geaendert) VALUES (?, ?, ?, 'Veröffentlicht', ?, ?, ?, ?, '', ?, ?)",
          seite.slug, "ratgeber", seite.title, null, seite.relatedServices?.[0] ? `/leistungen/${seite.relatedServices[0]}/` : null, seite.datePublished, pfad, jetzt(), jetzt()
        ).lastInsertRowid
      );
      db.tun("INSERT INTO status_verlauf (inhalt_id, von, nach, wer, grund, zeit) VALUES (?, NULL, 'Veröffentlicht', ?, 'stand schon auf der Website', ?)", id, wer.name, jetzt());
      i = inhalt(db, id);
    }
    const vorher = letzteVersion(db, i.id)?.version;
    return neueVersion(db, i.id, seite, wer, "Stand auf der Website").version !== vorher;
  });
}

const naechsteVersion = (db, tabelle, id) => db.eine(`SELECT COALESCE(MAX(version), 0) + 1 AS n FROM ${tabelle} WHERE inhalt_id = ?`, id).n;

export function neuesBriefing(db, id, daten, wer) {
  return db.buchen(() => {
    const version = naechsteVersion(db, "briefings", id);
    db.tun("INSERT INTO briefings (inhalt_id, version, daten, von, zeit) VALUES (?, ?, ?, ?, ?)", id, version, JSON.stringify(daten), wer.name, jetzt());
    return version;
  });
}
export const letztesBriefing = (db, id) => {
  const b = db.eine("SELECT * FROM briefings WHERE inhalt_id = ? ORDER BY version DESC LIMIT 1", Number(id));
  return b && { ...b, daten: JSON.parse(b.daten) };
};

const pruefsumme = (daten) => crypto.createHash("sha256").update(JSON.stringify(daten)).digest("hex");

/* Quellen einer Fassung: aus den Belegen des Briefings (mit Herausgeber und Abrufdatum), sonst aus „sources“ */
export const quellenVon = (daten, belege = []) =>
  (daten.sources ?? []).map((q) => {
    const b = belege.find((x) => x.url === q.href);
    let host = "";
    try {
      host = new URL(q.href).hostname.replace(/^www\./, "");
    } catch {
      host = "unbekannt";
    }
    return { url: q.href, titel: q.label, herausgeber: b?.herausgeber ?? host, abgerufen: b?.abgerufen ?? jetzt().slice(0, 10) };
  });

/* daten ist genau der Eintrag für inhalte/ratgeber.json, ohne zusätzliche Felder */
export function neueVersion(db, id, daten, wer, grund, { belege = [] } = {}) {
  return db.buchen(() => {
    const summe = pruefsumme(daten);
    const alt = letzteVersion(db, id);
    if (alt?.pruefsumme === summe) return alt;
    const version = naechsteVersion(db, "versionen", id);
    const vId = Number(
      db.tun(
        "INSERT INTO versionen (inhalt_id, version, daten, pruefsumme, von, grund, zeit) VALUES (?, ?, ?, ?, ?, ?, ?)",
        id, version, JSON.stringify(daten), summe, wer.name, grund, jetzt()
      ).lastInsertRowid
    );
    for (const q of quellenVon(daten, belege))
      db.tun("INSERT OR IGNORE INTO quellen (version_id, url, titel, herausgeber, abgerufen) VALUES (?, ?, ?, ?, ?)", vId, q.url, q.titel, q.herausgeber, q.abgerufen);
    db.tun("UPDATE inhalte SET titel = ?, geaendert = ? WHERE id = ?", String(daten.title ?? inhalt(db, id).titel), jetzt(), id);
    return letzteVersion(db, id);
  });
}
export const letzteVersion = (db, id) => {
  const v = db.eine("SELECT * FROM versionen WHERE inhalt_id = ? ORDER BY version DESC LIMIT 1", Number(id));
  return v && { ...v, daten: JSON.parse(v.daten) };
};
export const letzterPruefbericht = (db, versionId) => {
  const p = db.eine("SELECT * FROM pruefberichte WHERE version_id = ? ORDER BY id DESC LIMIT 1", versionId);
  return p && { ...p, bestanden: Boolean(p.bestanden), kritisch: JSON.parse(p.kritisch), hinweise: JSON.parse(p.hinweise), faktencheck: p.faktencheck && JSON.parse(p.faktencheck) };
};

/* Die letzte Entscheidung zur neuesten Fassung muss „freigegeben“ sein */
export function gueltigeFreigabe(db, id) {
  const v = letzteVersion(db, id);
  if (!v) return null;
  const f = db.eine("SELECT * FROM freigaben WHERE inhalt_id = ? AND version_id = ? ORDER BY id DESC LIMIT 1", Number(id), v.id);
  return f?.entscheidung === "freigegeben" ? f : null;
}

export function entscheiden(db, id, entscheidung, wer, kommentar = "", erwarteteVersion = null) {
  if (wer.art !== "mensch") throw new Verboten("Freigeben darf nur ein Mensch.");
  return db.buchen(() => {
    const i = inhalt(db, id);
    const v = letzteVersion(db, id);
    if (!v) throw new Verboten("Es gibt noch keinen Text.");
    /* Schutz vor dem Klick auf eine alte Ansicht: Freigegeben wird nur, was auch zu sehen war */
    if (erwarteteVersion !== null && Number(erwarteteVersion) !== v.version) throw new Verboten("Der Text wurde inzwischen geändert. Bitte neu laden und noch einmal lesen.");
    if (entscheidung === "freigegeben") {
      if (i.status !== "Bereit zur Freigabe") throw new Verboten(`Freigeben geht nur aus „Bereit zur Freigabe“ (jetzt: „${i.status}“).`);
      const p = letzterPruefbericht(db, v.id);
      if (!p?.bestanden) throw new Verboten("Die Qualitätsprüfung für diese Fassung ist nicht bestanden.");
    }
    db.tun("INSERT INTO freigaben (inhalt_id, version_id, entscheidung, wer, kommentar, zeit) VALUES (?, ?, ?, ?, ?, ?)", i.id, v.id, entscheidung, wer.name, kommentar, jetzt());
    return setzeStatus(db, id, entscheidung === "freigegeben" ? "Freigegeben" : "Abgelehnt", wer, kommentar);
  });
}
