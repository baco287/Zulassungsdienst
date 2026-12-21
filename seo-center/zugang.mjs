/* ==================================================================
   SEO Center kfz-zulassungsprofis.de: Wer darf was.

   lokal   (Standard, Mac): nur über 127.0.0.1 erreichbar. Wer am Mac sitzt, darf alles.
   server  (online): nginx prüft Benutzer und Passwort und reicht den Namen weiter. Damit
           niemand den Namen fälschen kann, muss nginx dazu ein gemeinsames Geheimnis
           mitschicken (SEO_PROXY_SCHLUESSEL). Die Rolle kommt aus SEO_ROLLEN.
   ansicht (SEO_NUR_LESEN=1): jeder, der durch nginx kommt, darf nur lesen.

   Rollen bauen aufeinander auf: ansicht < redaktion < freigabe.
   ================================================================== */
import crypto from "node:crypto";
import os from "node:os";

export const RANG = { ansicht: 1, redaktion: 2, freigabe: 3 };

export function modus(umgebung = process.env) {
  if (umgebung.SEO_NUR_LESEN === "1") return "ansicht";
  const m = umgebung.SEO_MODUS || "lokal";
  if (!["lokal", "server"].includes(m)) throw new Error(`SEO_MODUS „${m}“ gibt es nicht (lokal, server).`);
  if (m === "server" && (umgebung.SEO_PROXY_SCHLUESSEL ?? "").length < 32) throw new Error("SEO_MODUS=server braucht SEO_PROXY_SCHLUESSEL (mindestens 32 Zeichen).");
  return m;
}

const gleich = (a, b) => {
  const h = (t) => crypto.createHash("sha256").update(String(t)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};

/* „chef=freigabe,team=redaktion,gast=ansicht“ */
const rollen = (text = "") => new Map(text.split(",").map((t) => t.split("=").map((x) => x.trim())).filter(([n, r]) => n && RANG[r]));

/* → { name, rolle } oder null (keine gültige Anmeldung) */
export function wer(req, umgebung = process.env) {
  const m = modus(umgebung);
  if (m === "ansicht") return { name: "Gast", rolle: "ansicht" };
  if (m === "lokal") {
    /* Schutz vor fremden Websites, die ihren Namen auf 127.0.0.1 zeigen lassen */
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? "")) return null;
    return { name: umgebung.SEO_NAME || os.userInfo().username, rolle: "freigabe" };
  }
  const name = req.headers["x-remote-user"];
  if (!name || !gleich(req.headers["x-seo-proxy"] ?? "", umgebung.SEO_PROXY_SCHLUESSEL)) return null;
  return { name: String(name).slice(0, 60), rolle: rollen(umgebung.SEO_ROLLEN).get(name) ?? "ansicht" };
}

/* Online läuft das SEO Center unter einer eigenen Adresse */
export const ADRESSE = "https://seo.kfz-zulassungsprofis.de";

/* Änderungen nur von der eigenen Seite aus, nie von fremden Websites im selben Browser */
export function eigeneSeite(req, umgebung = process.env) {
  if (req.headers["x-seo-center"] !== "1") return false;
  const herkunft = req.headers.origin;
  if (!herkunft) return true;
  return modus(umgebung) === "lokal" ? /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(herkunft) : herkunft === ADRESSE;
}
