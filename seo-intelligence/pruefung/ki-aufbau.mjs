/* ==================================================================
   Kann ein KI-Dienst eine Seite von kfz-zulassungsprofis.de lesen und gut zitieren?

   Übernommen aus dem Vorbild (SEO Center von qontex.de, scripts/seo-pilot/ki-aufbau.mjs) und an
   den Aufbau der Zulassungs-Website angepasst. Arbeitet nur mit dem HTML und der robots.txt, die
   pruefen.mjs ohnehin abruft: kurze Antwort, Fragen, Quellen je Seite, dazu gesperrte KI-Dienste.
   Absichtlich ohne Abhängigkeiten.
   ================================================================== */

/* antwort: öffnet eine Seite, weil gerade jemand fragt. suche: baut den Suchindex des Dienstes auf.
   training: sammelt Texte zum Lernen. */
export const DIENSTE = [
  { id: "ChatGPT-User", anbieter: "ChatGPT", art: "antwort" },
  { id: "OAI-SearchBot", anbieter: "ChatGPT", art: "suche" },
  { id: "GPTBot", anbieter: "ChatGPT", art: "training" },
  { id: "Claude-User", anbieter: "Claude", art: "antwort" },
  { id: "Claude-SearchBot", anbieter: "Claude", art: "suche" },
  { id: "ClaudeBot", anbieter: "Claude", art: "training" },
  { id: "Perplexity-User", anbieter: "Perplexity", art: "antwort" },
  { id: "PerplexityBot", anbieter: "Perplexity", art: "suche" },
];

const ZEICHEN = { amp: "&", quot: '"', lt: "<", gt: ">", nbsp: " ", apos: "'" };
const nurText = (html) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (alles, hex, dez, name) => (hex || dez ? String.fromCodePoint(parseInt(hex ?? dez, hex ? 16 : 10)) : (ZEICHEN[name.toLowerCase()] ?? alles)))
    .replace(/\s+/g, " ")
    .trim();

/* Eine Antwort, die sich ohne den Rest der Seite zitieren lässt: 10 bis 60 Wörter, höchstens drei Sätze */
export function kurzeAntwort(text) {
  const t = String(text ?? "").trim().replace(/\b(\d{1,2})\. (?=Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/g, "$1 ");
  const woerter = t ? t.split(/\s+/).length : 0;
  const saetze = (t.match(/[.!?](?=\s+[A-ZÄÖÜ„]|$)/g) ?? []).length;
  return woerter >= 10 && woerter <= 60 && saetze >= 1 && saetze <= 3;
}

/* Netzwerke und Messenger in der Fußzeile sind keine Quellen */
const SOZIAL = /(^|\.)(facebook|instagram|linkedin|twitter|x|youtube|tiktok|whatsapp)\.com$|^wa\.me$|(^|\.)kfz-zulassungsprofis\.de$/i;

/* Was auf einer Seite steht, noch ohne Vergleich mit den anderen.
   Ratgeber der Zulassungs-Website: Die Einleitung unter der Überschrift ist die Beschreibung und holt nur ab.
   Die kurze Antwort steht im Kasten „Kurz gesagt“ (section aria-labelledby="kurz-gesagt"), den die Website
   zeigt, sobald ein Artikel eine kurze Antwort hat. Andere Seiten: der erste längere Absatz unter h1. */
export function lesen(pfad, html) {
  const sichtbar = html.replace(/<(script|style|template|noscript)[\s\S]*?<\/\1>/gi, " ");
  const nachH1 = sichtbar.split(/<\/h1>/i)[1]?.split(/<h2[\s>]/i)[0] ?? "";
  const absaetze = [...nachH1.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => nurText(m[1]));
  const lead = absaetze.find((t) => t.split(" ").length >= 8) ?? "";
  const ratgeberText = /^\/ratgeber\/[^/]+\/$/.test(pfad) && /<article[\s>]/i.test(sichtbar);
  const kasten = sichtbar.match(/<section[^>]*aria-labelledby="kurz-gesagt"[^>]*>([\s\S]*?)<\/section>/i)?.[1];
  const kurzGesagt = kasten ? [...kasten.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => nurText(m[1])).join(" ") : "";
  const woerter = kurzGesagt ? kurzGesagt.split(" ").length : 0;
  const fremde = [...sichtbar.matchAll(/<a[^>]+href="https?:\/\/([^/"?#]+)/gi)].map((m) => m[1].toLowerCase().replace(/^www\./, "")).filter((h) => !SOZIAL.test(h));
  return {
    ratgeber: ratgeberText,
    antwort: ratgeberText ? woerter >= 10 && woerter <= 90 : kurzeAntwort(lead),
    faq: (html.match(/"@type":\s*"Question"/g) ?? []).length,
    fragen: [...new Set([...sichtbar.matchAll(/<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>/gi)].map((m) => nurText(m[1])).filter((t) => t.endsWith("?")))],
    /* Eine Quelle ist es nur, wenn die Seite sie auch so nennt (Kasten „Offizielle Quellen“) */
    quellen: /\bQuellen?\b/.test(nurText(sichtbar)) ? new Set(fremde).size : 0,
  };
}

/* Fragen, die auf fast jeder Seite stehen (Anfrage-Kasten), gehören nicht zu dieser Seite. Eine einzelne Frage
   als Überschrift ist noch kein Teil mit Fragen und Antworten. */
export function aufbau(gelesen) {
  const oft = new Map();
  for (const g of gelesen.values()) for (const f of g.fragen) oft.set(f, (oft.get(f) ?? 0) + 1);
  const grenze = Math.max(gelesen.size * 0.4, 1);
  return new Map(
    [...gelesen].map(([pfad, g]) => {
      const fragen = Math.max(g.faq, g.fragen.filter((f) => oft.get(f) <= grenze).length);
      return [pfad, { antwort: g.antwort, fragen: fragen > 1 ? fragen : 0, quellen: g.quellen, ratgeber: g.ratgeber }];
    })
  );
}

export const ohneZitat = (robotsMeta) => /nosnippet|max-snippet:\s*0\b/i.test(robotsMeta ?? "");

/* robots.txt: Es gilt die Gruppe mit dem eigenen Namen, sonst die mit *. Der längste passende Pfad entscheidet. */
export function darf(robots, dienst, pfad) {
  const gruppen = [];
  let offen = null;
  for (const zeile of String(robots).split(/\r?\n/)) {
    const [, feld, wert] = zeile.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!feld) continue;
    if (/^user-agent$/i.test(feld)) {
      if (!offen || offen.regeln.length) gruppen.push((offen = { namen: [], regeln: [] }));
      offen.namen.push(wert.toLowerCase());
    } else if (offen && /^(dis)?allow$/i.test(feld)) offen.regeln.push({ erlaubt: /^allow$/i.test(feld), muster: wert });
  }
  const eigene = gruppen.filter((g) => g.namen.includes(dienst.toLowerCase()));
  const regeln = (eigene.length ? eigene : gruppen.filter((g) => g.namen.includes("*"))).flatMap((g) => g.regeln).filter((r) => r.muster);
  const passt = (muster) => new RegExp(`^${muster.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}`).test(pfad);
  const treffer = regeln.filter((r) => passt(r.muster)).sort((a, b) => b.muster.length - a.muster.length || b.erlaubt - a.erlaubt)[0];
  return treffer ? treffer.erlaubt : true;
}

/* Wer Antworten gibt oder sucht, muss die Seiten lesen dürfen. Reines Lernmaterial zu sperren ist eine Entscheidung, kein Fehler. */
export const gesperrteDienste = (robots, pfade) =>
  DIENSTE.filter((d) => d.art !== "training")
    .map((d) => ({ id: d.id, anbieter: d.anbieter, pfade: pfade.filter((p) => !darf(robots, d.id, p)) }))
    .filter((d) => d.pfade.length);
