/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Läufe, Protokoll und Sperre.

   - Es läuft immer nur ein Lauf gleichzeitig (Sperre in der Datenbank, verfällt von
     selbst, falls das Programm abstürzt).
   - Jeder geplante Lauf hat einen Schlüssel („taeglich:2026-12-18“). Ist er schon
     durchgelaufen, passiert beim zweiten Start nichts.
   - Fällt ein Modul aus, laufen die anderen weiter. Der Lauf gilt dann als „teilweise“.
   ================================================================== */
import crypto from "node:crypto";
import { jetzt } from "./db.mjs";

const SPERRE_MINUTEN = 45;

export class SchonBelegt extends Error {}

export function sperreNehmen(db, name = "lauf", minuten = SPERRE_MINUTEN) {
  const inhaber = crypto.randomUUID();
  const bis = Date.now() + minuten * 60_000;
  const frei = db.tun(
    `INSERT INTO sperren (name, inhaber, bis) VALUES (?, ?, ?)
     ON CONFLICT (name) DO UPDATE SET inhaber = excluded.inhaber, bis = excluded.bis WHERE sperren.bis < ?`,
    name, inhaber, bis, Date.now()
  );
  if (!frei.changes) throw new SchonBelegt("Es läuft gerade schon ein Lauf. Bitte warten, bis er fertig ist.");
  return {
    verlaengern: () => db.tun("UPDATE sperren SET bis = ? WHERE name = ? AND inhaber = ?", Date.now() + minuten * 60_000, name, inhaber),
    freigeben: () => db.tun("DELETE FROM sperren WHERE name = ? AND inhaber = ?", name, inhaber),
  };
}

export const laeuftGerade = (db, name = "lauf") =>
  Boolean(db.eine("SELECT 1 FROM sperren WHERE name = ? AND bis >= ?", name, Date.now()));

/* Fehlertext ohne Schlüssel: Was wie ein Zugang aussieht, kommt nie ins Protokoll */
export const ohneGeheimnisse = (text) =>
  String(text)
    .replace(/sk-ant-[\w-]+/g, "[Schlüssel entfernt]")
    .replace(/gh[pousr]_\w{20,}|github_pat_\w+/g, "[Schlüssel entfernt]")
    .replace(/ya29\.[\w-]+/g, "[Schlüssel entfernt]")
    .replace(/(Bearer|Basic)\s+[\w.+/=-]{12,}/gi, "$1 [entfernt]")
    .replace(/-----BEGIN[\s\S]+?-----END[^-]+-----/g, "[Schlüssel entfernt]")
    .slice(0, 1500);

export async function starteLauf(k, { art, schluessel = null, ausloeser = "Hand", schritte }) {
  const { db } = k;
  const fertig = schluessel && db.eine("SELECT id, status FROM laeufe WHERE schluessel = ? AND status IN ('fertig','teilweise')", schluessel);
  if (fertig) return { laufId: fertig.id, status: "uebersprungen", ergebnis: {}, fehler: [] };

  const sperre = sperreNehmen(db);
  let laufId;
  try {
    laufId = db.buchen(() => {
      /* Reste eines abgestürzten Laufs: Die Sperre ist verfallen, also läuft er nicht mehr */
      db.tun("UPDATE laeufe SET status = 'abgebrochen', ende = ? WHERE status = 'laeuft'", jetzt());
      /* Ein gescheiterter Lauf mit demselben Schlüssel darf wiederholt werden, der alte bleibt im Verlauf */
      if (schluessel) db.tun("UPDATE laeufe SET schluessel = schluessel || '#' || id WHERE schluessel = ?", schluessel);
      return Number(
        db.tun("INSERT INTO laeufe (art, schluessel, ausloeser, status, start) VALUES (?, ?, ?, 'laeuft', ?)", art, schluessel, ausloeser, jetzt()).lastInsertRowid
      );
    });

    const ergebnis = {};
    const fehler = [];
    for (const [modul, arbeit] of schritte) {
      sperre.verlaengern();
      const melden = (text, stufe = "info") =>
        db.tun("INSERT INTO protokoll (lauf_id, modul, stufe, text, zeit) VALUES (?, ?, ?, ?, ?)", laufId, modul, stufe, ohneGeheimnisse(text), jetzt());
      try {
        ergebnis[modul] = (await arbeit({ ...k, laufId, modul, melden, bisher: ergebnis })) ?? null;
      } catch (e) {
        const text = ohneGeheimnisse(e?.message ?? e);
        fehler.push(`${modul}: ${text}`);
        melden(text, "fehler");
      }
    }
    const status = !fehler.length ? "fertig" : fehler.length === schritte.length ? "fehler" : "teilweise";
    db.tun("UPDATE laeufe SET status = ?, ende = ?, ergebnis = ? WHERE id = ?", status, jetzt(), JSON.stringify({ ergebnis, fehler }), laufId);
    return { laufId, status, ergebnis, fehler };
  } catch (e) {
    if (laufId) db.tun("UPDATE laeufe SET status = 'fehler', ende = ?, ergebnis = ? WHERE id = ?", jetzt(), JSON.stringify({ fehler: [ohneGeheimnisse(e.message)] }), laufId);
    throw e;
  } finally {
    sperre.freigeben();
  }
}

/* Wiederholen mit wachsender Pause. „endgueltig“ entscheidet, welche Fehler sofort durchgehen. */
export async function mitWiederholung(arbeit, { versuche = 3, pauseMs = 1500, endgueltig = () => false } = {}) {
  for (let n = 1; ; n++) {
    try {
      return await arbeit(n);
    } catch (e) {
      if (n >= versuche || endgueltig(e)) throw e;
      const warten = e?.warteMs ?? pauseMs * 2 ** (n - 1);
      await new Promise((r) => setTimeout(r, warten + Math.random() * pauseMs * 0.3));
    }
  }
}
