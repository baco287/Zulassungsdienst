/**
 * Google Ads: Einwilligungssignale, Meldung „Auftrag bezahlt“ und Klick-Kennung.
 *
 * Alles hier lädt und meldet NUR nach Einwilligung im Hinweisfenster (components/Analytics.tsx).
 * Ohne Einwilligung geht nichts an Google, und im Browser wird nichts gespeichert.
 *
 * Schalter beim Build (beide im Auslieferungszustand AUS):
 *
 *   NEXT_PUBLIC_GADS_LABEL_PAID = Conversion-Label der Aktion „Auftrag bezahlt“ aus dem Ads-Konto.
 *                                 Leer: Es wird keine Zahlung an Google gemeldet.
 *   NEXT_PUBLIC_GADS_KLICK      = "1": Klick-Kennung der Anzeige nach Einwilligung merken und mit
 *                                 dem Auftrag an den eigenen Server geben. Sonst: aus.
 *
 * An Google gehen bei „Auftrag bezahlt“ nur Betrag, Währung und Auftragsnummer (damit dieselbe
 * Zahlung nie doppelt zählt). Nie Namen, Kontakt-, Ausweis-, Fahrzeugdaten oder Sicherheitscodes.
 */

import { gadsId } from "@/lib/analytics";
import { EINWILLIGUNG_EVENT, einwilligungStand } from "@/lib/metaPixel";

export const GADS_LABEL_BEZAHLT = process.env.NEXT_PUBLIC_GADS_LABEL_PAID ?? "";
export const KLICK_AN = process.env.NEXT_PUBLIC_GADS_KLICK === "1";

/** Aufträge, deren Zahlung schon gemeldet ist (Gerätespeicher, erst nach Einwilligung beschrieben). */
const GEMELDET_KEY = "kzp-gads-bezahlt";
/** Klick-Kennung der Anzeige (Gerätespeicher, erst nach Einwilligung beschrieben). */
const KLICK_KEY = "kzp-klick";
/** So lange darf Google einen Klick einer Zahlung zuordnen. */
const KLICK_TAGE = 90;

/**
 * Start des Google-Tags mit Einwilligungsmodus Version 2, einfache Variante: Das Skript läuft erst
 * nach „Einverstanden“. Es setzt zuerst alles auf „abgelehnt“ und gibt dann genau das frei, wonach
 * das Hinweisfenster fragt: Messung der Werbung. Personalisierte Werbung (Remarketing) bleibt aus,
 * danach fragt das Fenster nicht.
 */
export function gadsStartCode(id: string): string {
  return `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
gtag('consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted' });
gtag('js', new Date());
gtag('config', ${JSON.stringify(id)}, { 'anonymize_ip': true });`;
}

// -- Meldung „Auftrag bezahlt“ ------------------------------------------------

/** Betrag, wie ihn der Server liefert (deutsche Schreibweise mit Eurozeichen), als Zahl. Unlesbares ergibt 0. */
export function betragZahl(text: string): number {
  const zahl = Number.parseFloat(text.replace(/[^\d,]/g, "").replace(",", "."));
  return Number.isFinite(zahl) && zahl > 0 ? Math.round(zahl * 100) / 100 : 0;
}

function gemeldet(): string[] {
  try {
    const liste = JSON.parse(window.localStorage.getItem(GEMELDET_KEY) ?? "[]") as unknown;
    return Array.isArray(liste) ? liste.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Zahlung ohne Antwort im Hinweisfenster: nur im Arbeitsspeicher dieser Seite vormerken. */
let offen: { reference: string; betrag: string } | null = null;

/**
 * Bestätigte Zahlung einmal an Google Ads melden. Aufrufen erst, wenn der eigene Server die Zahlung
 * bei Stripe bestätigt hat (components/checkout/ZahlungStatus.tsx).
 */
export function adsBezahlt(reference: string, betrag: string, versuch = 0): void {
  if (!gadsId || !GADS_LABEL_BEZAHLT || typeof window === "undefined" || !reference) return;
  const stand = einwilligungStand();
  if (stand === "denied") return;
  if (stand === null) {
    offen = { reference, betrag };
    return;
  }
  if (gemeldet().includes(reference)) return;
  if (typeof window.gtag !== "function") {
    // Direkt nach der Rückkehr von Stripe ist das Google-Tag oft noch nicht geladen: bis zu 10 Sekunden warten.
    if (versuch < 40) setTimeout(() => adsBezahlt(reference, betrag, versuch + 1), 250);
    return;
  }
  try {
    const euro = betragZahl(betrag);
    window.gtag("event", "conversion", {
      send_to: `${gadsId}/${GADS_LABEL_BEZAHLT}`,
      transaction_id: reference,
      ...(euro > 0 ? { value: euro, currency: "EUR" } : {}),
    });
    window.localStorage.setItem(GEMELDET_KEY, JSON.stringify([...gemeldet(), reference].slice(-10)));
  } catch {
    // Werbe-Messung darf nie die Seite stören.
  }
}

/** Nach „Einverstanden“ auf der Danke-Seite: die vorgemerkte Zahlung jetzt melden. */
export function adsOffeneMelden(): void {
  const o = offen;
  offen = null;
  if (o) adsBezahlt(o.reference, o.betrag);
}

// -- Klick-Kennung der Anzeige -----------------------------------------------

export interface Klick {
  art: "gclid" | "gbraid" | "wbraid";
  id: string;
  /** Kennungen aus der Zieladresse der Anzeige: Kampagne, Anzeigengruppe, Keyword. */
  kampagne: string;
  gruppe: string;
  keyword: string;
  /** Zeitpunkt des Klicks in Millisekunden. */
  zeit: number;
}

/** Klick aus der Adresse dieses Seitenaufrufs. Bleibt im Arbeitsspeicher, bis eine Einwilligung vorliegt. */
let klickImSpeicher: Klick | null = null;

const KENNUNG = /^[A-Za-z0-9_-]{10,250}$/;
const kurz = (wert: string | null): string => (wert ?? "").replace(/[^\p{L}\p{N} _.+-]/gu, "").slice(0, 80);

function klickAusAdresse(): Klick | null {
  try {
    const qs = new URLSearchParams(window.location.search);
    for (const art of ["gclid", "gbraid", "wbraid"] as const) {
      const id = qs.get(art) ?? "";
      if (KENNUNG.test(id)) {
        return {
          art,
          id,
          kampagne: kurz(qs.get("utm_campaign")),
          gruppe: kurz(qs.get("utm_content")),
          keyword: kurz(qs.get("utm_term")),
          zeit: Date.now(),
        };
      }
    }
  } catch {
    /* ohne Kennung */
  }
  return null;
}

function klickSpeichern(): void {
  if (!klickImSpeicher) return;
  try {
    window.localStorage.setItem(KLICK_KEY, JSON.stringify(klickImSpeicher));
  } catch {
    /* ohne Speicher gilt die Kennung nur für diesen Seitenaufruf */
  }
}

function klickLoeschen(): void {
  klickImSpeicher = null;
  try {
    window.localStorage.removeItem(KLICK_KEY);
  } catch {
    /* nichts */
  }
}

let klickGestartet = false;

/**
 * Einmal je Seitenladung aufrufen (components/Analytics.tsx). Liest die Klick-Kennung aus der
 * Adresse und schreibt sie erst in den Gerätespeicher, wenn die Einwilligung vorliegt. Bei
 * „Ablehnen“ wird sie verworfen und eine früher gespeicherte gelöscht.
 */
export function klickErfassen(): void {
  if (!KLICK_AN || !gadsId || typeof window === "undefined" || klickGestartet) return;
  klickGestartet = true;
  klickImSpeicher = klickAusAdresse();
  const stand = einwilligungStand();
  if (stand === "granted") klickSpeichern();
  else if (stand === "denied") klickLoeschen();
  window.addEventListener(EINWILLIGUNG_EVENT, (e) => {
    if ((e as CustomEvent<"granted" | "denied">).detail === "granted") klickSpeichern();
    else klickLoeschen();
  });
}

/** Klick-Kennung für den Auftrag: nur mit Einwilligung und nur, wenn der Klick höchstens 90 Tage alt ist. */
export function klickKennung(): Klick | null {
  if (!KLICK_AN || !gadsId || typeof window === "undefined" || einwilligungStand() !== "granted") return null;
  try {
    const k = klickImSpeicher ?? (JSON.parse(window.localStorage.getItem(KLICK_KEY) ?? "null") as Klick | null);
    if (!k || !KENNUNG.test(String(k.id)) || !["gclid", "gbraid", "wbraid"].includes(k.art)) return null;
    if (typeof k.zeit !== "number" || Date.now() - k.zeit > KLICK_TAGE * 86400_000) {
      klickLoeschen();
      return null;
    }
    return { art: k.art, id: k.id, kampagne: kurz(k.kampagne), gruppe: kurz(k.gruppe), keyword: kurz(k.keyword), zeit: k.zeit };
  } catch {
    return null;
  }
}
