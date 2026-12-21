/* ==================================================================
   Daten der Website kfz-zulassungsprofis.de: Leistungen, Ratgeber, alle Adressen.

   Anders als im Vorbild (SEO Center von qontex.de) liest der Agent hier keine TypeScript-Dateien
   der Website: Auf dem Server kann Node kein TypeScript, und dort liegen nur seo-center/,
   seo-intelligence/, inhalte/ und config/. Deshalb:
   - Welche Leistungen und Ratgeber es gibt, steht in der Sitemap der Live-Seite. Sie wird bei
     jedem Lauf gelesen und in daten/website-stand.json gemerkt.
   - Die Ratgeber aus dem SEO Center stehen in inhalte/ratgeber.json (Stand auf GitHub, main).
   - Geprüft wird mit inhalte/ratgeber-regeln.mjs, derselben Datei, mit der die Website beim
     Bauen prüft. Die Regeln stehen nur dort.
   ================================================================== */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { GRENZEN, pruefeRatgeber, texteVon } from "../../inhalte/ratgeber-regeln.mjs";
import { REPO } from "../kern/einstellungen.mjs";
import { LEISTUNGEN, betriebDatei, fakten as faktenLaden } from "../prompts/kfz.mjs";
import { KENNUNG, sitemapStand } from "../pruefung/pruefen.mjs";

const lesenJson = (datei) => {
  try {
    return JSON.parse(fs.readFileSync(datei, "utf8"));
  } catch {
    return null;
  }
};

export const ratgeberPfad = (e) => `/ratgeber/${e.slug}/`;

/* Wörter im Artikel (ohne Titel und Beschreibung) */
export const woerter = (e) =>
  texteVon(e)
    .filter(([wo]) => wo !== "Titel" && wo !== "Beschreibung")
    .map(([, t]) => t)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

/* Titel bei Google wie lib/seo.ts fitTitle: „ | KFZ-Zulassungsprofis“ nur, wenn es in 63 Zeichen passt */
export const TITEL_ZUSATZ = " | KFZ-Zulassungsprofis";
export const TITEL_MAX = 63;
export const titelBeiGoogle = (titel) => {
  const t = String(titel ?? "").trim();
  return t.length + TITEL_ZUSATZ.length <= TITEL_MAX ? `${t}${TITEL_ZUSATZ}` : t;
};

/* Ein Eintrag in inhalte/ratgeber.json: neu anhängen oder den mit demselben slug ersetzen */
export function eintragEinfuegen(liste, eintrag) {
  const neu = Array.isArray(liste) ? [...liste] : [];
  const stelle = neu.findIndex((e) => e?.slug === eintrag.slug);
  if (stelle === -1) neu.push(eintrag);
  else neu[stelle] = eintrag;
  return neu;
}
export const ratgeberText = (liste) => `${JSON.stringify(liste, null, 2)}\n`;

/* Felder eines Eintrags in der Reihenfolge der Datei. Mehr Felder gibt es nicht. */
export const FELDER = ["slug", "title", "description", "datePublished", "dateModified", "sections", "faq", "relatedServices", "relatedGuides", "keywords", "sources", "antwort", "suchbegriff", "quelle"];
export function nurFelder(e) {
  const aus = {};
  for (const f of FELDER) if (e?.[f] !== undefined) aus[f] = e[f];
  return aus;
}

/*
  einstellungen: aus ladeEinstellungen (daten = Ordner für website-stand.json)
  stand:         fester Stand für Tests ({ leistungen, ratgeber, seiten: [{ pfad, titel }] })
  ratgeberDatei: eigene Datei statt inhalte/ratgeber.json (Tests)
  holen:         fetch-Ersatz für Tests
*/
export function websiteLaden(einstellungen, { repo = REPO, stand = null, ratgeberDatei = null, holen = fetch, git = !ratgeberDatei && !stand } = {}) {
  const standDatei = path.join(einstellungen.daten, "website-stand.json");
  let s = stand ?? lesenJson(standDatei);
  let letzterGitAbruf = 0;
  let letzteSitemap = 0;
  const fakten = faktenLaden(betriebDatei(repo));

  /* Center-Ratgeber: der Stand auf GitHub (main), sonst die Datei im Arbeitsordner */
  function eintraege() {
    if (ratgeberDatei) return lesenJson(ratgeberDatei) ?? [];
    if (git) {
      try {
        if (Date.now() - letzterGitAbruf > 60_000) {
          letzterGitAbruf = Date.now();
          execFileSync("git", ["-C", repo, "fetch", "--quiet", "origin", "main"], { stdio: "ignore", timeout: 30_000 });
        }
        return JSON.parse(execFileSync("git", ["-C", repo, "show", "origin/main:inhalte/ratgeber.json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 30_000 }));
      } catch {
        /* Ohne Netz, ohne Git oder solange die Datei auf main noch fehlt: der lokale Stand */
      }
    }
    return lesenJson(path.join(repo, "inhalte", "ratgeber.json")) ?? [];
  }

  const leistungenSlugs = () => (s?.leistungen?.length ? s.leistungen : LEISTUNGEN.map((l) => l.slug));
  const angebote = () => {
    const live = new Set(leistungenSlugs());
    return [
      ...LEISTUNGEN.filter((l) => live.has(l.slug)),
      /* Leistungen, die es live gibt, aber hier noch nicht beschrieben sind: nur mit Namen aus der Adresse */
      ...[...live].filter((x) => !LEISTUNGEN.some((l) => l.slug === x)).map((x) => ({ slug: x, name: x.replace(/-/g, " "), kurz: "", suchbegriffe: [], pfad: `/leistungen/${x}/` })),
    ];
  };

  /* leistungen, ratgeber (fest und aus der Datei), vergeben (feste Artikel, die das Center nicht belegen darf) */
  function bekannt(zusaetzlich = []) {
    const json = eintraege().map((e) => e.slug);
    const live = s?.ratgeber ?? [];
    return {
      leistungen: leistungenSlugs(),
      ratgeber: [...new Set([...live, ...json, ...zusaetzlich])],
      vergeben: live.filter((x) => !json.includes(x)),
    };
  }

  /* Die Regeln der Website erwarten den richtigen Aufbau. Ein kaputter Entwurf darf die Prüfung nicht abstürzen lassen. */
  const KAPUTT = "Aufbau ungültig: Der Entwurf passt nicht zum Aufbau von inhalte/ratgeber.json.";
  const sicher = (f, ersatz) => {
    try {
      return f();
    } catch {
      return ersatz;
    }
  };

  /* Genau die Einträge aus inhalte/ratgeber.json */
  const seiten = () => eintraege().filter((e) => e && typeof e.slug === "string");

  const regeln = {
    GRENZEN,
    KATEGORIEN: {},
    istKategorie: () => false,
    /* Ohne bekannten Stand der Website geht nichts durch: Sonst könnte ein Entwurf einen festen Artikel überschreiben */
    pruefeSeite: (e, kontext = bekannt()) => [
      ...(s ? [] : ["Stand der Website unbekannt: Die Sitemap wurde noch nicht gelesen (Bereich „Technik“, „Jetzt prüfen“)."]),
      ...sicher(() => pruefeRatgeber(e, kontext), [KAPUTT]),
    ],
    alleTexte: (e) => sicher(() => texteVon(e).map(([, t]) => t), []),
    woerter,
    seitenPfad: ratgeberPfad,
  };

  function merken(neu) {
    s = { zeit: new Date().toISOString(), ...neu };
    if (!stand) {
      fs.mkdirSync(einstellungen.daten, { recursive: true, mode: 0o700 });
      fs.writeFileSync(standDatei, `${JSON.stringify(s)}\n`);
    }
  }

  return {
    name: "kfz-zulassungsprofis.de",
    basis: einstellungen.website,
    fakten,
    get angebote() {
      return angebote();
    },
    regeln,
    bekannt,
    pruefkontext: (andere = []) => bekannt(andere.map((x) => x.slug)),
    seiten,
    themen: () => lesenJson(path.join(repo, "seo-intelligence", "themen.json"))?.themen ?? [],
    belegteAdressen: () => bekannt().vergeben,
    stand: () => s,
    /* Alle Adressen der Website mit ihren Suchbegriffen (für den Abgleich auf Überschneidungen) */
    bestand: () => {
      const liste = new Map();
      for (const a of angebote()) liste.set(a.pfad, { pfad: a.pfad, titel: a.name, begriffe: [a.name, ...(a.suchbegriffe ?? [])], art: "leistung" });
      for (const x of s?.seiten ?? [])
        if (!liste.has(x.pfad)) liste.set(x.pfad, { pfad: x.pfad, titel: x.titel, begriffe: [x.titel || x.pfad.split("/").filter(Boolean).join(" ")], art: "seite" });
      for (const e of seiten()) liste.set(ratgeberPfad(e), { pfad: ratgeberPfad(e), titel: e.title, begriffe: [e.suchbegriff ?? e.title, e.title], art: "ratgeber" });
      return [...liste.values()];
    },
    /* Stand aus einem Prüfbericht übernehmen (er hat die Sitemap schon gelesen) */
    ausBericht(b) {
      if (!b?.sitemap) return false;
      merken({ ...b.sitemap, seiten: b.seiten.filter((x) => x.status === 200).map((x) => ({ pfad: x.pfad, titel: (x.titel ?? "").replace(/\s*\|\s*KFZ-Zulassungsprofis$/, "") })) });
      return true;
    },
    /* Nur die Sitemap lesen (eine Anfrage), höchstens alle zehn Minuten */
    async aktualisieren({ erzwingen = false } = {}) {
      if (stand) return s;
      if (!erzwingen && s && Date.now() - letzteSitemap < 10 * 60_000) return s;
      letzteSitemap = Date.now();
      try {
        const antwort = await holen(`${einstellungen.website}/sitemap.xml`, { headers: { "User-Agent": KENNUNG }, redirect: "manual", signal: AbortSignal.timeout(20_000) });
        if (antwort.status !== 200) throw new Error(`Status ${antwort.status}`);
        const pfade = [...(await antwort.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1].trim()).pathname);
        if (!pfade.length) throw new Error("leer");
        const alt = new Map((s?.seiten ?? []).map((x) => [x.pfad, x.titel]));
        merken({ ...sitemapStand(pfade), seiten: pfade.map((p) => ({ pfad: p, titel: alt.get(p) ?? "" })) });
      } catch (e) {
        if (!s) throw new Error(`Die Sitemap von ${einstellungen.website} ist nicht lesbar (${e.message}). Ohne sie ist unklar, welche Ratgeber es gibt.`);
      }
      return s;
    },
  };
}
