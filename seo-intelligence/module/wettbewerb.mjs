/* Modul 3, Competitor Intelligence: was Wettbewerber öffentlich anbieten.
   Gelesen werden nur die Sitemap und die Struktur einzelner Seiten (Titel, Überschriften),
   so wie robots.txt es erlaubt. Texte werden weder gespeichert noch übernommen.
   Eine Liste der Wettbewerber ist nicht vorgegeben: Wer beobachtet werden soll, trägt die Redaktion
   selbst ein (lauf.mjs wettbewerber <datei>). */
import { NichtErlaubt, struktur } from "../kern/abruf.mjs";
import { jetzt } from "../kern/db.mjs";
import { UEBERSCHNEIDUNG_AB, aehnlich } from "../kern/begriffe.mjs";

const JE_WETTBEWERBER = 12;
/* Adressen, die ein Thema im Namen tragen. Rechtstexte, Personen und Medien bleiben außen vor. */
const THEMA = /\/(leistung|service|ratgeber|blog|magazin|wissen|faq|zulassung|anmeld|ummeld|abmeld|umschreib|halterwechsel|kennzeichen|evb|kurzzeit|saison|wunsch)/i;

async function sitemapAdressen(abruf, domain) {
  const lesen = async (url) => {
    const a = await abruf.lesen(url);
    return a.status === 200 ? [...a.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&")) : [];
  };
  let adressen = await lesen(`https://${domain}/sitemap.xml`);
  if (adressen.length && adressen.every((u) => /\.xml/i.test(u))) {
    const teile = adressen.filter((u) => /page|post|seite|leistung|service/i.test(u)).slice(0, 2);
    adressen = (await Promise.all((teile.length ? teile : adressen.slice(0, 2)).map(lesen))).flat();
  }
  return adressen.filter((u) => {
    try {
      const h = new URL(u).hostname;
      return h === domain || h === `www.${domain}` || domain === `www.${h}`;
    } catch {
      return false;
    }
  });
}

export async function beobachten(k) {
  const { db, abruf } = k;
  const liste = db.alle("SELECT * FROM wettbewerber WHERE aktiv = 1");
  if (!liste.length) {
    k.melden?.("Keine Wettbewerber eingetragen.", "hinweis");
    return { gelesen: 0 };
  }
  let gelesen = 0;
  let neu = 0;
  for (const w of liste) {
    try {
      const adressen = (await sitemapAdressen(abruf, w.domain)).filter((u) => THEMA.test(u));
      const bekannt = new Set(db.alle("SELECT url FROM wettbewerb_seiten WHERE wettbewerber_id = ?", w.id).map((x) => x.url));
      /* Neues zuerst, damit jede Woche andere Seiten drankommen */
      for (const url of [...adressen.filter((u) => !bekannt.has(u)), ...adressen.filter((u) => bekannt.has(u))].slice(0, JE_WETTBEWERBER)) {
        const a = await abruf.lesen(url);
        if (a.status !== 200) continue;
        const s = struktur(a.text);
        db.tun(
          `INSERT INTO wettbewerb_seiten (wettbewerber_id, url, titel, ueberschriften, zuerst, zuletzt) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (wettbewerber_id, url) DO UPDATE SET titel = excluded.titel, ueberschriften = excluded.ueberschriften, zuletzt = excluded.zuletzt`,
          w.id, url, s.titel, JSON.stringify(s.ueberschriften.slice(0, 15)), jetzt(), jetzt()
        );
        gelesen++;
        if (!bekannt.has(url)) neu++;
      }
    } catch (e) {
      k.melden?.(`${w.domain}: ${e.message}`, e instanceof NichtErlaubt ? "info" : "hinweis");
    }
  }
  k.melden?.(`${gelesen} Seiten von ${liste.length} Wettbewerbern angesehen, ${neu} neu.`);
  return { gelesen, neu };
}

/* Überschriften der Konkurrenz, die zu einem Suchbegriff passen (nur Struktur, als Material fürs Briefing) */
export const passendeSeiten = (db, begriff, hoechstens = 6) =>
  db
    .alle("SELECT w.name, s.url, s.titel, s.ueberschriften FROM wettbewerb_seiten s JOIN wettbewerber w ON w.id = s.wettbewerber_id")
    .map((s) => ({ ...s, ueberschriften: JSON.parse(s.ueberschriften), naehe: aehnlich(begriff, s.titel) }))
    .filter((s) => s.naehe > 0.2)
    .sort((a, b) => b.naehe - a.naehe)
    .slice(0, hoechstens);

/* Themen, die mehrere Wettbewerber haben und kfz-zulassungsprofis.de nicht */
export function luecken(k) {
  const bestand = k.website.bestand().flatMap((b) => b.begriffe);
  const offen = k.db.alle("SELECT id, begriff FROM keywords WHERE status = 'offen'");
  const titel = k.db.alle("SELECT s.titel, s.wettbewerber_id FROM wettbewerb_seiten s");
  return offen
    .filter((kw) => !bestand.some((b) => aehnlich(kw.begriff, b) >= UEBERSCHNEIDUNG_AB))
    .map((kw) => ({ ...kw, anbieter: new Set(titel.filter((t) => aehnlich(kw.begriff, t.titel) >= 0.34).map((t) => t.wettbewerber_id)).size }))
    .filter((kw) => kw.anbieter >= 2)
    .sort((a, b) => b.anbieter - a.anbieter);
}
