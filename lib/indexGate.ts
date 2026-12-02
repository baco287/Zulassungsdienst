/**
 * Index-Gate für lokale Seiten (Behörden-, Stadt- und Kennzeichenseiten).
 *
 * Eine Seite wird nur indexiert und in Sitemap und /llms.txt aufgenommen, wenn
 * sie individuelle, aus offiziellen Quellen belegte Angaben hat. Alle anderen
 * bleiben erreichbar und intern verlinkt, tragen aber `noindex,follow` – so
 * entstehen keine Doorway Pages und keine 404-Fehler.
 *
 * Regelwerk und Herleitung: docs/seo/local-seo-audit.md, Abschnitt 5.
 */
import type { City } from "./staedte";
import { NOINDEX } from "./features";
import { getZulassungsstelle, type KennzeichenEintrag, type Zulassungsstelle } from "./zulassungsstellen";

/**
 * Inoffizielle Quellen. Muss mit BLOCKED_HOSTS in
 * scripts/verify-zulassungsstellen.mjs übereinstimmen.
 */
const BLOCKED_HOSTS: RegExp[] = [
  /wikipedia\.org$/, /wikimedia\.org$/, /11880\.com$/, /gelbeseiten\.de$/, /dasoertliche\.de$/,
  /meinestadt\.de$/, /golocal\.de$/, /cylex/, /yelp\./, /branchen/, /kennzeichen/, /zulassungsdienst/,
  /zulassung24/, /zulassung\.de$/, /bundeszulassung/, /kfzportal/, /ikfz\.net$/, /strassenverkehrsamt\.de$/,
  /verkehrsamt\.de$/, /zulassungsstelle\.de$/, /zulassungsstellen\.de$/, /google\./, /facebook\./,
  /tripadvisor\./, /check24/, /adac\.de$/,
];

/** Halbjährliche Neuprüfung: ältere Angaben verlieren automatisch den Index. */
const MAX_AGE_DAYS = 183;
/** Nur die gesetzliche Grundregel (§ 75 FZV) ersetzt keine lokale Zuständigkeitsangabe. */
const LEGAL_FALLBACK = "gesetze-im-internet.de";

/**
 * Die 20 Städte, deren Stadtseiten zuerst ausgebaut wurden (Stufe 1, November 2026). Seit Stufe 2
 * entscheidet GEPRUEFTE_STAEDTE über den Index; die Liste bleibt als Reihenfolge der Wichtigkeit.
 */
export const PRIORITAETSSTAEDTE = [
  "berlin", "hamburg", "muenchen", "koeln", "frankfurt", "stuttgart", "duesseldorf", "leipzig",
  "hannover", "nuernberg", "dortmund", "essen", "bremen", "dresden", "karlsruhe", "mannheim",
  "muenster", "bonn", "wiesbaden", "augsburg",
] as const;

/** Unbelegte Aussagen zu Terminlage oder Wartezeiten (dürfen auf Stadtseiten nicht stehen). */
export const WARTE_CLAIM =
  /(?<![A-Za-zÄÖÜäöüß])Wochen?(?![a-zäöüß])|wochenlang|ausgebucht|begehrt|Andrang|ausgelastet|erk[äa]mpft|vergriffen|\brar\b|schnell weg|gut gef[üu]llt|\bwarten\b|Wartezeit|schwerer zu bekommen|einreihen/i;

export const host = (u?: string | null) => {
  try {
    return new URL(u ?? "").hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export const isOfficial = (u?: string | null) =>
  Boolean(u) && host(u) !== "" && !BLOCKED_HOSTS.some((r) => r.test(host(u)));

/** Stichtag ist der Build: Der statische Export entsteht bei jedem Deploy neu. */
const today = new Date();
const isFresh = (iso?: string | null) =>
  Boolean(iso) && (today.getTime() - new Date(iso!).getTime()) / 86_400_000 <= MAX_AGE_DAYS;

/** B1–B8: Behördenseite mit offiziell belegten, aktuellen Pflichtangaben. */
export function stelleIndexable(z: Zulassungsstelle): boolean {
  return Boolean(
    z.behoerde?.wert && isOfficial(z.behoerde.quelle) &&
      z.website?.wert && isOfficial(z.website.wert) &&
      z.zustaendigkeit?.wert && isOfficial(z.zustaendigkeit.quelle) &&
      !host(z.zustaendigkeit.quelle).endsWith(LEGAL_FALLBACK) &&
      z.standorte.length > 0 && z.standorte.every((s) => isOfficial(s.quelle)) &&
      z.kuerzel.length > 0 &&
      (z.terminUrl || z.ikfzUrl || z.oeffnungszeiten) &&
      z.besonderheiten.some((b) => isOfficial(b.quelle)) &&
      isFresh(z.geprueftAm),
  );
}

/**
 * Stufe 2 (30.11.2026): Stadtseiten, deren Texte Satz für Satz gegen die geprüften Behördendaten
 * abgeglichen und von zwei unabhängigen Prüfern (Fakten, Regeln) bestätigt wurden. Eine Stadt kommt nur
 * nach einer solchen Prüfung auf diese Liste – nicht, weil es die Seite gibt.
 * Verfahren und Übernahme: scripts/uebernehme-stadtseiten.mjs.
 */
export const GEPRUEFTE_STAEDTE: readonly string[] = [
  "berlin", "hamburg", "muenchen", "koeln", "frankfurt", "stuttgart", "duesseldorf", "leipzig", "hannover", "nuernberg",
  "dortmund", "essen", "duisburg", "bochum", "wuppertal", "bielefeld", "bonn", "muenster", "moenchengladbach",
  "gelsenkirchen", "bremen", "dresden", "chemnitz", "kiel", "halle", "magdeburg", "luebeck", "rostock", "erfurt",
  "braunschweig", "mannheim", "karlsruhe", "augsburg", "wiesbaden", "aachen", "freiburg", "krefeld", "mainz", "kassel",
  "oberhausen",
];

/** Stufe 2: mindestens so viele Fragen muss eine indexierte Stadtseite beantworten. */
const MIN_STADT_FAQ = 3;

/**
 * Stadtseiten: im Index nur, wenn
 *  - die Texte geprüft sind (GEPRUEFTE_STAEDTE),
 *  - die Behördenseite derselben Stadt das Gate besteht (belegte, aktuelle Pflichtangaben),
 *  - kein unbelegter Satz zu Terminlage oder Wartezeit darin steht (WARTE_CLAIM) und
 *  - mindestens drei Fragen beantwortet werden.
 * Alle übrigen bleiben erreichbar und verlinkt, tragen aber noindex.
 */
export function cityIndexable(c: City): boolean {
  const z = getZulassungsstelle(c.slug);
  const text = [...c.intro, ...c.faq.map((f) => `${f.question} ${f.answer}`)].join(" ");
  return Boolean(
    GEPRUEFTE_STAEDTE.includes(c.slug) &&
      z && stelleIndexable(z) &&
      c.faq.length >= MIN_STADT_FAQ &&
      !WARTE_CLAIM.test(text),
  );
}

/**
 * Zählt eine Erläuterung aus inoffizieller Quelle als „eigener Mehrwert“ einer Kennzeichenseite (K3)?
 *
 * Seit 30.11.2026 ist die Zuordnung Kürzel → Zulassungsbezirk amtlich belegt (KBA-Verzeichnis). Die
 * Vorgeschichte vieler Kürzel („Altkennzeichen, seit 2012 wieder erhältlich“) stammt aber weiter aus
 * Wikipedia (`quelleErlaeuterung`). Mit `false` kommen nur Kennzeichenseiten in den Index, deren Mehrwert
 * sich amtlich belegen lässt (mehrere ausgebende Behörden oder eine Erläuterung aus offizieller Quelle).
 * `true` öffnet zusätzlich rund 210 Seiten, deren Mehrwert allein auf der Wikipedia-Erläuterung beruht –
 * das ist eine Entscheidung der Geschäftsführung (siehe docs/seo/local-seo-audit.md, Abschnitt 10 Nr. 5).
 *
 * Entscheidung: Sezer hat die Freigabe am 02.12.2026 erteilt („Ja, freigeben“). Die Seiten weisen die
 * Quelle der Erläuterung weiterhin offen aus. Zurücknehmen: hier wieder `false` setzen und veröffentlichen.
 */
export const ERLAEUTERUNG_INOFFIZIELL_ZAEHLT = true;

/** K1–K3: offizielle Kürzel-Quelle, gate-fähige Behörden, eigener Mehrwert. */
export function kennzeichenIndexable(k: KennzeichenEintrag): boolean {
  const erlaeuterungBelegt = !k.quelleErlaeuterung || isOfficial(k.quelleErlaeuterung) || ERLAEUTERUNG_INOFFIZIELL_ZAEHLT;
  const mehrwert =
    k.stellen.length >= 2 ||
    (erlaeuterungBelegt && /Altkennzeichen|wieder erhältlich|vergeben|auch im|und Landkreis/i.test(k.hinweis ?? ""));
  // Jede ausgebende Stelle muss die Zuordnung offiziell belegen – nicht nur die erste.
  return isOfficial(k.quelle) && k.quellen.every(isOfficial) && k.stellen.every(stelleIndexable) && mehrwert;
}

/**
 * Robots-Angabe für generateMetadata.
 *
 * In der Vorschau und auf Staging (NOINDEX) muss die Seite selbst noindex
 * setzen: Ein `robots: undefined` hier würde die Vorgabe aus dem Layout
 * aufheben, und die Seite wäre trotz Vorschau indexierbar.
 */
export const robotsFor = (indexable: boolean) =>
  NOINDEX
    ? ({ index: false, follow: false } as const)
    : indexable
      ? undefined
      : ({ index: false, follow: true } as const);
