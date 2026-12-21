/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Websites sicher abrufen.

   Schutz gegen Anfragen ins eigene Netz (SSRF): nur https auf Port 443, keine
   Zugangsdaten in der Adresse, keine IP-Adressen, jede aufgelöste Adresse muss
   öffentlich sein. Die Verbindung geht an genau die geprüfte Adresse (kein zweites
   Auflösen), und jede Weiterleitung wird von vorn geprüft. Dazu Grenzen für Größe,
   Zeit und Abstand, und robots.txt wird beachtet.
   ================================================================== */
import dns from "node:dns";
import https from "node:https";
import net from "node:net";
import zlib from "node:zlib";

const KENNUNG = "KFZ-Zulassungsprofis-SEO-Center/1.0 (+https://kfz-zulassungsprofis.de/)";
const MAX_WEITERLEITUNGEN = 4;

const gesperrt = new net.BlockList();
for (const [netz, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
])
  gesperrt.addSubnet(netz, bits, "ipv4");
/* Bei IPv6 ist nur 2000::/3 öffentlich, davon gehen Übergangsnetze und Beispieladressen ab */
const oeffentlich6 = new net.BlockList();
oeffentlich6.addSubnet("2000::", 3, "ipv6");
const gesperrt6 = new net.BlockList();
for (const [netz, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]]) gesperrt6.addSubnet(netz, bits, "ipv6");

export function istOeffentlich(ip) {
  const art = net.isIP(ip);
  if (art === 4) return !gesperrt.check(ip, "ipv4");
  if (art === 6) return oeffentlich6.check(ip, "ipv6") && !gesperrt6.check(ip, "ipv6");
  return false;
}

export class NichtErlaubt extends Error {}

export function pruefeAdresse(text) {
  let url;
  try {
    url = new URL(text);
  } catch {
    throw new NichtErlaubt("Das ist keine gültige Adresse.");
  }
  if (url.protocol !== "https:") throw new NichtErlaubt("Nur Adressen mit https sind erlaubt.");
  if (url.port) throw new NichtErlaubt("Adressen mit eigenem Port sind nicht erlaubt.");
  if (url.username || url.password) throw new NichtErlaubt("Adressen mit Zugangsdaten sind nicht erlaubt.");
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (net.isIP(host)) throw new NichtErlaubt("IP-Adressen sind nicht erlaubt.");
  if (!host.includes(".") || /\.(local|localhost|internal|intranet|lan|home|corp|test|example|invalid|onion|arpa)$/i.test(host))
    throw new NichtErlaubt("Interne Adressen sind nicht erlaubt.");
  url.hash = "";
  return url;
}

/* Auflösen und prüfen. Eine einzige nicht öffentliche Adresse reicht zum Ablehnen. */
const sicheresLookup = (aufloesen) => (host, optionen, fertig) =>
  aufloesen(host, { all: true, verbatim: true }, (fehler, adressen) => {
    if (fehler) return fertig(fehler);
    if (!adressen.length || adressen.some((a) => !istOeffentlich(a.address)))
      return fertig(new NichtErlaubt(`${host} zeigt auf eine interne Adresse.`));
    return optionen?.all ? fertig(null, adressen) : fertig(null, adressen[0].address, adressen[0].family);
  });

function einmal(url, { zeitlimitMs, maxGroesseBytes, aufloesen, methode }) {
  return new Promise((gut, schlecht) => {
    const signal = AbortSignal.timeout(zeitlimitMs);
    const anfrage = https.request(
      url,
      {
        method: methode,
        agent: false,
        signal,
        lookup: sicheresLookup(aufloesen),
        headers: { "User-Agent": KENNUNG, Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8", "Accept-Encoding": "gzip, br", "Accept-Language": "de" },
      },
      (antwort) => {
        const kopf = antwort.headers;
        if (antwort.statusCode >= 300 && antwort.statusCode < 400 && kopf.location) {
          antwort.resume();
          return gut({ status: antwort.statusCode, ort: kopf.location, kopf, text: "" });
        }
        const entpacker = { gzip: zlib.createGunzip, br: zlib.createBrotliDecompress }[kopf["content-encoding"]]?.();
        const strom = entpacker ? antwort.pipe(entpacker) : antwort;
        const teile = [];
        let groesse = 0;
        strom.on("data", (teil) => {
          /* Gezählt wird nach dem Entpacken, sonst hilft die Grenze nicht gegen aufgeblähte Archive */
          groesse += teil.length;
          if (groesse > maxGroesseBytes) {
            anfrage.destroy();
            strom.destroy();
            return schlecht(new NichtErlaubt("Die Seite ist zu groß."));
          }
          teile.push(teil);
        });
        strom.on("end", () => gut({ status: antwort.statusCode, kopf, text: Buffer.concat(teile).toString("utf8") }));
        strom.on("error", schlecht);
        antwort.on("error", schlecht);
      }
    );
    anfrage.on("error", (e) => schlecht(e.name === "TimeoutError" || e.name === "AbortError" ? new Error("Die Website antwortet nicht rechtzeitig.") : e));
    anfrage.end();
  });
}

export function abrufer(grenzen, { aufloesen = dns.lookup } = {}) {
  const zuletzt = new Map();
  const robots = new Map();

  async function roh(adresse, methode = "GET") {
    let url = pruefeAdresse(adresse);
    for (let n = 0; n <= MAX_WEITERLEITUNGEN; n++) {
      const warten = (zuletzt.get(url.hostname) ?? 0) + grenzen.mindestabstandMs - Date.now();
      if (warten > 0) await new Promise((r) => setTimeout(r, warten));
      zuletzt.set(url.hostname, Date.now());
      const a = await einmal(url, { ...grenzen, aufloesen, methode });
      if (!a.ort) return { ...a, url: url.href };
      url = pruefeAdresse(new URL(a.ort, url).href);
    }
    throw new Error("Zu viele Weiterleitungen.");
  }

  async function erlaubt(url) {
    const basis = url.origin;
    if (!robots.has(basis)) {
      const a = await roh(`${basis}/robots.txt`).catch(() => null);
      /* 5xx heißt: im Zweifel nicht lesen. Fehlt die Datei, ist alles erlaubt. */
      robots.set(basis, !a || a.status >= 500 ? null : a.status === 200 ? robotsRegeln(a.text) : []);
    }
    const regeln = robots.get(basis);
    return regeln !== null && robotsErlaubt(regeln, url.pathname + url.search);
  }

  return {
    /* Seite lesen, robots.txt beachten */
    async lesen(adresse) {
      const url = pruefeAdresse(adresse);
      if (!(await erlaubt(url))) throw new NichtErlaubt(`${url.hostname} möchte nicht, dass Programme diese Seite lesen (robots.txt).`);
      return roh(url.href);
    },
    /* Nur prüfen, ob eine Adresse antwortet (für Quellen) */
    async erreichbar(adresse) {
      const a = await roh(adresse);
      return a.status >= 200 && a.status < 400;
    },
  };
}

/* ---------- robots.txt (Regeln für „*“ und unsere Kennung) ---------- */

export function robotsRegeln(text) {
  const gruppen = [];
  let gruppe = null;
  for (const zeile of text.split(/\r?\n/)) {
    const [, feld, wert] = zeile.replace(/#.*/, "").match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? [];
    if (!feld) continue;
    const name = feld.toLowerCase();
    if (name === "user-agent") {
      if (!gruppe || gruppe.regeln.length) gruppen.push((gruppe = { wer: [], regeln: [] }));
      gruppe.wer.push(wert.toLowerCase());
    } else if (gruppe && (name === "allow" || name === "disallow") && wert) gruppe.regeln.push({ erlaubt: name === "allow", muster: wert });
  }
  const eigene = gruppen.filter((g) => g.wer.some((w) => w !== "*" && w && "kfz-zulassungsprofis-seo-center".startsWith(w)));
  return (eigene.length ? eigene : gruppen.filter((g) => g.wer.includes("*"))).flatMap((g) => g.regeln);
}

export function robotsErlaubt(regeln, pfad) {
  const passt = (muster) => {
    const teile = muster.replace(/\$$/, "").split("*").map((t) => t.replace(/[.+?^${}()|[\]\\]/g, "\\$&"));
    return new RegExp(`^${teile.join(".*")}${muster.endsWith("$") ? "$" : ""}`).test(pfad);
  };
  const treffer = regeln.filter((r) => passt(r.muster)).sort((a, b) => b.muster.length - a.muster.length || Number(b.erlaubt) - Number(a.erlaubt));
  return treffer[0]?.erlaubt ?? true;
}

/* ---------- Titel und Überschriften aus HTML (nur Struktur, kein Fließtext) ---------- */

const entschaerfen = (t) =>
  t
    .replace(/<[^>]+>/g, " ")
    .replace(/&(amp|quot|lt|gt|nbsp|auml|ouml|uuml|Auml|Ouml|Uuml|szlig|#x?[\da-f]+);/gi, (ganz, n) => {
      const fest = { amp: "&", quot: '"', lt: "‹", gt: "›", nbsp: " ", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß" };
      if (fest[n]) return fest[n];
      const code = /^#x/i.test(n) ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10);
      return code > 31 && code < 0x10ffff ? String.fromCodePoint(code) : " ";
    })
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);

export function struktur(html) {
  const sauber = html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ");
  return {
    titel: entschaerfen(sauber.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ""),
    ueberschriften: [...sauber.matchAll(/<h([123])\b[^>]*>([\s\S]*?)<\/h\1>/gi)]
      .map((m) => ({ ebene: Number(m[1]), text: entschaerfen(m[2]) }))
      .filter((h) => h.text)
      .slice(0, 40),
  };
}
