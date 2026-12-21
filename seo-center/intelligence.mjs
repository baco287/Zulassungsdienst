/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Anschluss an den Agenten (seo-intelligence/).

   Jede Adresse steht unten mit der Rolle, die sie braucht. Lange Aufgaben (Briefing,
   Text, Läufe) starten im Hintergrund, die Oberfläche fragt den Stand ab.
   ================================================================== */
import { STATUS, heute, jetzt, tageZurueck } from "../seo-intelligence/kern/db.mjs";
import { slugAus } from "../seo-intelligence/kern/begriffe.mjs";
import * as inhalte from "../seo-intelligence/kern/inhalte.mjs";
import { verbrauchStand } from "../seo-intelligence/kern/ki.mjs";
import { FELDER, nurFelder } from "../seo-intelligence/anbindungen/website.mjs";
import { SchonBelegt, laeuftGerade } from "../seo-intelligence/kern/lauf.mjs";
import { naechsteLaeufe } from "../seo-intelligence/kern/zeitplan.mjs";
import { ZEITRAEUME, kiUebersicht, warnungen } from "../seo-intelligence/module/ki-suche.mjs";
import { merken } from "../seo-intelligence/module/keywords.mjs";
import { MINDEST_IMPRESSIONEN, vergleich } from "../seo-intelligence/module/leistung.mjs";
import { priorisieren } from "../seo-intelligence/module/strategie.mjs";
import { LAEUFE, anbindungen, aufgabe, bearbeiten, lauf, nurPruefen, veroeffentlichen } from "../seo-intelligence/orchester.mjs";

const { Verboten } = inhalte;
const text = (w, max = 400) => String(w ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const pflicht = (w, name, max) => {
  const t = text(w, max);
  if (!t) throw new Verboten(`${name} fehlt.`);
  return t;
};
const json = (t) => (t ? JSON.parse(t) : null);

/* Die Module, wie sie im Protokoll heißen */
const MODULE = [
  ["SEO Strategist", "bewertet Suchbegriffe und legt Ideen an"],
  ["Keyword Research", "sammelt Suchbegriffe aus Google und der Themenliste"],
  ["Competitor Intelligence", "sieht sich Aufbau und Themen anderer Anbieter an"],
  ["Content Strategist", "schreibt Briefings"],
  ["Content Writer", "schreibt Entwürfe"],
  ["Technical SEO", "prüft die Live-Seite"],
  ["Quality Guardian", "hält fehlerhafte Entwürfe auf"],
  ["Performance Analyst", "holt Google-Zahlen und schreibt Berichte"],
  ["KI-Suche", "zählt, wie oft Googles KI-Antworten die Website zeigen, und prüft den Aufbau der Seiten"],
];

export function intelligence(k, { zeitplanAktiv = false } = {}) {
  const { db } = k;

  /* Startet im Hintergrund. Was sofort feststeht (läuft schon), kommt gleich als Antwort. */
  const imHintergrund = (arbeit) => {
    if (laeuftGerade(db)) throw new SchonBelegt("Es läuft gerade schon eine Aufgabe. Bitte warten, bis sie fertig ist.");
    arbeit().catch((e) => console.error("Aufgabe fehlgeschlagen:", e.message));
    return { gestartet: true };
  };
  const mitInhalt = (id) => inhalte.inhalt(db, id);
  const kiNoetig = () => {
    if (!k.ki) throw new Verboten("Claude ist nicht verbunden (ANTHROPIC_API_KEY fehlt). Briefing und Text lassen sich von Hand eintragen.");
  };

  const routen = [
    ["GET", "/uebersicht", "ansicht", () => {
      const v = vergleich(db, 28);
      const n = (sql, ...w) => db.eine(sql, ...w).n;
      return {
        laeuft: laeuftGerade(db),
        autoPublish: k.einstellungen.autoPublish,
        zeitplanAktiv,
        naechste: naechsteLaeufe(k.einstellungen.zeitplan),
        anbindungen: anbindungen(k),
        kosten: { ...verbrauchStand(db), limit: k.einstellungen.kostenlimitDollar },
        mindestImpressionen: MINDEST_IMPRESSIONEN,
        google: v && { von: v.von, bis: v.bis, gesamt: v.gesamt, DE: v.DE, seiten: v.seiten.slice(0, 12), anfragen: v.anfragen.slice(0, 15) },
        tage: db.alle("SELECT datum, SUM(klicks) AS klicks, SUM(impressionen) AS impressionen, SUM(CASE WHEN land = 'DEU' THEN impressionen ELSE 0 END) AS de FROM gsc_summen GROUP BY datum ORDER BY datum DESC LIMIT 14"),
        warten: db.alle("SELECT id, titel, art FROM inhalte WHERE status = 'Bereit zur Freigabe' ORDER BY geaendert"),
        faellig: db.alle("SELECT id, titel, geplant_fuer FROM inhalte WHERE status = 'Geplant' AND geplant_fuer <= ?", heute()),
        status: Object.fromEntries(STATUS.map((s) => [s, n("SELECT COUNT(*) AS n FROM inhalte WHERE status = ?", s)])),
        kiWarnungen: warnungen(db, { protokoll: Boolean(k.kiProtokoll) }),
        technik: db.alle("SELECT schwere, text, zuerst FROM technik WHERE behoben IS NULL ORDER BY schwere DESC, zuletzt DESC"),
        empfehlungen: db.alle("SELECT * FROM empfehlungen WHERE status = 'offen' ORDER BY geaendert DESC LIMIT 20").map((e) => ({ ...e, belege: json(e.belege) })),
        anfragen: { DE: n("SELECT COUNT(*) AS n FROM anfragen WHERE markt = 'DE' AND datum >= ?", tageZurueck(28)), andere: n("SELECT COUNT(*) AS n FROM anfragen WHERE markt = 'andere' AND datum >= ?", tageZurueck(28)) },
      };
    }],

    /* ---------- KI-Suche ---------- */
    ["GET", "/ki/:id", "ansicht", (_, tage) => {
      if (!ZEITRAEUME.includes(tage)) throw new Verboten("Diesen Zeitraum gibt es nicht.");
      return { laeuft: laeuftGerade(db), mindestImpressionen: MINDEST_IMPRESSIONEN, ...kiUebersicht(k, tage) };
    }],

    /* ---------- Suchbegriffe ---------- */
    ["GET", "/keywords", "ansicht", () => ({
      keywords: db
        .alle("SELECT k.*, c.name AS cluster, i.id AS inhalt_id, i.status AS inhalt_status FROM keywords k LEFT JOIN cluster c ON c.id = k.cluster_id LEFT JOIN inhalte i ON i.keyword_id = k.id AND i.status <> 'Abgelehnt' ORDER BY CASE k.status WHEN 'offen' THEN 0 WHEN 'in-arbeit' THEN 1 WHEN 'abgedeckt' THEN 2 ELSE 3 END, k.punkte * k.datenlage DESC, k.id LIMIT 600")
        .map((x) => ({ ...x, bewertung: json(x.bewertung), ueberschneidung: json(x.ueberschneidung), messwerte: db.alle("SELECT art, wert, markt, quelle, gemessen FROM keyword_messwerte WHERE keyword_id = ?", x.id) })),
      gewichte: k.einstellungen.gewichte,
      angebote: k.website.angebote.map((a) => ({ pfad: a.pfad, name: a.name })),
    })],
    ["POST", "/keywords", "redaktion", (d) => {
      const angebot = d.angebot || null;
      if (angebot && !k.website.angebote.some((a) => a.pfad === angebot)) throw new Verboten("Diese Leistung gibt es nicht.");
      /* Es gibt nur Ratgeber: Jeder Suchbegriff von Hand darf eine Idee werden */
      const kw = merken(db, { begriff: pflicht(d.begriff, "Der Suchbegriff", 120), herkunft: "Hand", angebot, zielArt: "ratgeber", hinweis: text(d.hinweis, 600) });
      if (!kw) throw new Verboten("Der Suchbegriff ist zu kurz.");
      priorisieren(k);
      return { id: kw.id };
    }],
    ["POST", "/keywords/:id", "redaktion", (d, id) => {
      if (!["offen", "verworfen"].includes(d.status)) throw new Verboten("Diesen Status gibt es nicht.");
      db.tun("UPDATE keywords SET status = ? WHERE id = ?", d.status, id);
      if (d.status === "offen") priorisieren(k);
      return { ok: true };
    }],
    ["POST", "/keywords/:id/idee", "redaktion", (_, id, ich) => {
      const kw = db.eine("SELECT * FROM keywords WHERE id = ?", id);
      if (!kw) throw new Verboten("Diesen Suchbegriff gibt es nicht.");
      const slug = slugAus(kw.begriff);
      if (k.website.belegteAdressen().includes(slug)) throw new Verboten(`Den Ratgeber /ratgeber/${slug}/ gibt es schon auf der Website.`);
      db.tun("UPDATE keywords SET ziel_art = 'ratgeber' WHERE id = ? AND ziel_art IS NULL", id);
      return { id: inhalte.anlegen(db, { slug, art: "ratgeber", titel: kw.begriff, keywordId: kw.id, angebot: kw.angebot, notiz: kw.hinweis }, ich).id };
    }],

    /* ---------- Inhalte ---------- */
    ["GET", "/inhalte", "ansicht", () => ({
      stufen: STATUS,
      inhalte: db.alle("SELECT i.*, k.begriff, k.punkte, (SELECT MAX(version) FROM versionen v WHERE v.inhalt_id = i.id) AS version FROM inhalte i LEFT JOIN keywords k ON k.id = i.keyword_id ORDER BY i.geaendert DESC"),
    })],
    ["GET", "/inhalte/:id", "ansicht", (_, id) => {
      const i = mitInhalt(id);
      const v = inhalte.letzteVersion(db, id);
      return {
        inhalt: i,
        suchbegriff: i.keyword_id ? db.eine("SELECT begriff, absicht, punkte, datenlage FROM keywords WHERE id = ?", i.keyword_id) : null,
        briefing: inhalte.letztesBriefing(db, id) ?? null,
        fassung: v ? { ...v, woerter: k.website.regeln.woerter(v.daten) } : null,
        pruefbericht: v ? (inhalte.letzterPruefbericht(db, v.id) ?? null) : null,
        quellen: v ? db.alle("SELECT * FROM quellen WHERE version_id = ?", v.id) : [],
        versionen: db.alle("SELECT id, version, von, grund, zeit FROM versionen WHERE inhalt_id = ? ORDER BY version DESC", id),
        verlauf: db.alle("SELECT von, nach, wer, grund, zeit FROM status_verlauf WHERE inhalt_id = ? ORDER BY id DESC", id),
        freigaben: db.alle("SELECT f.*, v.version FROM freigaben f JOIN versionen v ON v.id = f.version_id WHERE f.inhalt_id = ? ORDER BY f.id DESC", id),
        freigegeben: Boolean(inhalte.gueltigeFreigabe(db, id)),
      };
    }],
    ["GET", "/inhalte/:id/fassung/:nr", "ansicht", (_, id, ich, nr) => {
      const v = db.eine("SELECT * FROM versionen WHERE inhalt_id = ? AND version = ?", id, nr);
      if (!v) throw new Verboten("Diese Fassung gibt es nicht.");
      return { ...v, daten: JSON.parse(v.daten) };
    }],
    ["POST", "/inhalte/:id/briefing", "redaktion", (_, id, ich) => {
      mitInhalt(id);
      kiNoetig();
      return imHintergrund(() => aufgabe(k, "briefing", "Content Strategist", (x) => bearbeiten(x, id, { nurBriefing: true }), ich.name));
    }],
    /* Beleg, den ein Mensch geprüft hat. Claude darf nur diese Quellen nennen. */
    ["POST", "/inhalte/:id/beleg", "redaktion", (d, id, ich) => {
      const b = inhalte.letztesBriefing(db, id);
      if (!b) throw new Verboten("Es gibt noch kein Briefing.");
      const url = pflicht(d.url, "Die Adresse", 500);
      if (!/^https:\/\/[^\s<>"{}]+$/.test(url)) throw new Verboten("Die Adresse der Quelle muss mit https beginnen.");
      const beleg = { titel: pflicht(d.titel, "Der Titel", 160), herausgeber: pflicht(d.herausgeber, "Der Herausgeber", 100), url, aussage: pflicht(d.aussage, "Was die Quelle sagt", 600), abgerufen: heute() };
      inhalte.neuesBriefing(db, id, { ...b.daten, belege: [...(b.daten.belege ?? []), beleg] }, ich);
      return { ok: true };
    }],
    ["POST", "/inhalte/:id/schreiben", "redaktion", (d, id, ich) => {
      mitInhalt(id);
      kiNoetig();
      const wunsch = text(d.wunsch, 1500);
      return imHintergrund(() => aufgabe(k, "entwurf", "Content Writer", (x) => bearbeiten(x, id, { maengel: wunsch ? [wunsch] : [] }), ich.name));
    }],
    ["POST", "/inhalte/:id/text", "redaktion", (d, id, ich) => {
      const i = mitInhalt(id);
      if (!d.daten || typeof d.daten !== "object" || Array.isArray(d.daten)) throw new Verboten("Der Text ist nicht lesbar.");
      /* Aufbau wie in inhalte/ratgeber.json. Was es dort nicht gibt, wird nicht still verworfen. */
      const fremd = Object.keys(d.daten).filter((f) => !FELDER.includes(f));
      if (fremd.length) throw new Verboten(`Diese Felder gibt es in inhalte/ratgeber.json nicht: ${fremd.join(", ")}.`);
      /* Adresse und Herkunft gehören zum Inhalt und lassen sich nicht über den Text ändern */
      const begriff = i.keyword_id ? db.eine("SELECT begriff FROM keywords WHERE id = ?", i.keyword_id)?.begriff : null;
      /* Was das Dashboard schon weiß, muss niemand abtippen */
      const leistung = i.angebot?.match(/^\/leistungen\/([^/]+)\/$/)?.[1];
      const bekannt = { suchbegriff: begriff ?? i.titel, ...(leistung ? { relatedServices: [leistung] } : {}), datePublished: heute(), dateModified: heute() };
      const ausgefuellt = Object.fromEntries(Object.entries(d.daten).filter(([, wert]) => wert !== ""));
      const daten = nurFelder({ ...bekannt, ...ausgefuellt, slug: i.slug, quelle: "seo-center" });
      return db.buchen(() => {
        for (const schritt of { Idee: ["Briefing", "In Bearbeitung"], Recherche: ["Briefing", "In Bearbeitung"] }[i.status] ?? (i.status === "In Bearbeitung" ? [] : ["In Bearbeitung"]))
          inhalte.setzeStatus(db, id, schritt, ich, "Text von Hand");
        return { version: inhalte.neueVersion(db, id, daten, ich, text(d.grund, 200) || "von Hand geändert").version };
      });
    }],
    ["POST", "/inhalte/:id/pruefen", "redaktion", (_, id, ich) => {
      mitInhalt(id);
      return imHintergrund(() => aufgabe(k, "pruefung", "Quality Guardian", (x) => nurPruefen(x, id), ich.name));
    }],
    ["POST", "/inhalte/:id/zurueck", "redaktion", (d, id, ich) => (inhalte.setzeStatus(db, id, "In Bearbeitung", ich, text(d.grund, 300)), { ok: true })],
    ["POST", "/inhalte/:id/wieder", "redaktion", (d, id, ich) => (inhalte.setzeStatus(db, id, mitInhalt(id).status === "Abgelehnt" ? "Idee" : "Aktualisierung erforderlich", ich, text(d.grund, 300)), { ok: true })],
    ["POST", "/inhalte/:id/freigeben", "freigabe", (d, id, ich) => {
      if (!d.version) throw new Verboten("Es fehlt, welche Fassung freigegeben wird.");
      inhalte.entscheiden(db, id, "freigegeben", { ...ich, art: "mensch" }, text(d.kommentar, 500), d.version);
      return { ok: true };
    }],
    ["POST", "/inhalte/:id/ablehnen", "freigabe", (d, id, ich) => {
      if (inhalte.letzteVersion(db, id)) inhalte.entscheiden(db, id, "abgelehnt", { ...ich, art: "mensch" }, text(d.kommentar, 500));
      else inhalte.setzeStatus(db, id, "Abgelehnt", ich, text(d.kommentar, 500));
      const { keyword_id } = mitInhalt(id);
      if (keyword_id) db.tun("UPDATE keywords SET status = 'verworfen' WHERE id = ?", keyword_id);
      return { ok: true };
    }],
    ["POST", "/inhalte/:id/planen", "freigabe", (d, id, ich) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.tag ?? "") || d.tag < heute()) throw new Verboten("Bitte einen Tag ab heute wählen.");
      if (!inhalte.gueltigeFreigabe(db, id)) throw new Verboten("Planen geht erst nach der Freigabe.");
      inhalte.setzeStatus(db, id, "Geplant", { ...ich, art: "mensch" }, `für ${d.tag}`);
      db.tun("UPDATE inhalte SET geplant_fuer = ? WHERE id = ?", d.tag, id);
      return { ok: true };
    }],
    ["POST", "/inhalte/:id/veroeffentlichen", "freigabe", async (_, id, ich) => veroeffentlichen(k, id, { ...ich, art: "mensch" })],

    /* ---------- Agent, Berichte, Rest ---------- */
    ["GET", "/agent", "ansicht", () => ({
      laeuft: laeuftGerade(db),
      module: MODULE.map(([name, was]) => ({ name, was, zuletzt: db.eine("SELECT p.zeit, p.stufe, p.text FROM protokoll p WHERE p.modul = ? ORDER BY p.id DESC LIMIT 1", name) ?? null })),
      laeufe: db.alle("SELECT id, art, ausloeser, status, start, ende, (SELECT COALESCE(SUM(dollar),0) FROM verbrauch v WHERE v.lauf_id = l.id) AS dollar FROM laeufe l ORDER BY id DESC LIMIT 40"),
      verbrauch: db.alle("SELECT modul, dienst, modell, SUM(eingabe) AS eingabe, SUM(ausgabe) AS ausgabe, SUM(dollar) AS dollar, COUNT(*) AS n FROM verbrauch WHERE zeit >= ? GROUP BY modul, dienst, modell ORDER BY dollar DESC LIMIT 40", `${tageZurueck(30)}T00:00:00`),
      kosten: { ...verbrauchStand(db), limit: k.einstellungen.kostenlimitDollar },
      naechste: naechsteLaeufe(k.einstellungen.zeitplan),
      zeitplanAktiv,
    })],
    ["GET", "/laeufe/:id", "ansicht", (_, id) => ({ protokoll: db.alle("SELECT modul, stufe, text, zeit FROM protokoll WHERE lauf_id = ? ORDER BY id", id) })],
    ["POST", "/lauf", "redaktion", (d, _, ich) => {
      if (!Object.hasOwn(LAEUFE, d.art)) throw new Verboten("Diesen Lauf gibt es nicht.");
      return imHintergrund(() => lauf(k, d.art, { ausloeser: ich.name, erzwingen: true }));
    }],
    ["GET", "/berichte", "ansicht", () => ({ berichte: db.alle("SELECT * FROM berichte ORDER BY bis DESC, art LIMIT 24").map((b) => ({ ...b, daten: json(b.daten) })), mindestImpressionen: MINDEST_IMPRESSIONEN })],
    ["POST", "/empfehlungen/:id", "redaktion", (d, id) => {
      if (!["erledigt", "verworfen", "offen"].includes(d.status)) throw new Verboten("Diesen Status gibt es nicht.");
      db.tun("UPDATE empfehlungen SET status = ?, geaendert = ? WHERE id = ?", d.status, jetzt(), id);
      return { ok: true };
    }],
    ["POST", "/anfragen", "redaktion", (d, _, ich) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.datum ?? "") || d.datum > heute()) throw new Verboten("Bitte ein Datum bis heute wählen.");
      if (!["DE", "andere"].includes(d.markt)) throw new Verboten("Bitte das Land wählen.");
      db.tun("INSERT INTO anfragen (datum, markt, weg, leistung, seite, wer) VALUES (?, ?, ?, ?, ?, ?)", d.datum, d.markt, pflicht(d.weg, "Der Weg", 40), text(d.leistung, 80), text(d.seite, 120), ich.name);
      return { ok: true };
    }],
  ].map(([methode, muster, rolle, tun]) => ({ methode, rolle, tun, regex: new RegExp(`^/api/si${muster.replace(/:(id|nr)/g, "(\\d{1,12})")}$`) }));

  return {
    finden(methode, pfad) {
      for (const r of routen) {
        const treffer = r.methode === methode && pfad.match(r.regex);
        if (treffer) return { rolle: r.rolle, tun: (d, ich) => r.tun(d, treffer[1] && Number(treffer[1]), ich, treffer[2] && Number(treffer[2])) };
      }
      return null;
    },
    routen,
  };
}
