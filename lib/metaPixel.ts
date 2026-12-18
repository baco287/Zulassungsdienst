/**
 * Meta-Pixel (Facebook/Instagram-Werbung) – lädt NUR nach Einwilligung im Banner
 * (components/Analytics.tsx, gemeinsamer Schlüssel CONSENT_KEY mit Google Ads).
 *
 * Mit leerer NEXT_PUBLIC_META_PIXEL_ID passiert nichts: kein Banner für Meta, kein Skript.
 * Die Pixel-ID ist öffentlich (steht ohnehin im Seitenquelltext), deshalb steht der
 * Standardwert hier im Code und nicht in einem Secret.
 *
 * Ereignisse an Meta (nie personenbezogene Daten, kein Advanced Matching):
 *   PageView  – jeder Seitenaufruf, auch beim Wechsel ohne Neuladen
 *   Contact   – Tipp auf einen WhatsApp- oder Telefon-Link (content_name: whatsapp | telefon)
 *   Lead      – Auftrag oder Anfrage erfolgreich abgeschickt (order_submitted)
 *   Purchase  – Rückkehr von Stripe nach Zahlung, mit Betrag; eventID = Auftragsreferenz
 *
 * Noch keine Antwort im Banner? Dann merkt sich der Tab Lead und Purchase (nur Referenz,
 * Leistung, Betrag; nichts Personenbezogenes) und meldet sie erst, wenn der Kunde danach,
 * z. B. auf der Danke-Seite, einwilligt. Bei „Ablehnen“ wird die Liste gelöscht, nichts geht raus.
 */

import { CONSENT_KEY } from "@/lib/analytics";

/** Datensatz „KFZ-Zulassungsprofis Website“ (1571156301730079) im KFZ-Portfolio, erstellt 17.12.2026. NEXT_PUBLIC_META_PIXEL_ID="" schaltet das Pixel aus. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "1571156301730079";

/** Merkt sich Referenz und Betrag zwischen Weiterleitung zu Stripe und Rückkehr. */
const ZAHLUNG_KEY = "kzp-meta-zahlung";

/** Lead/Purchase, die vor einer Antwort im Banner passiert sind (nur in diesem Tab). */
const OFFEN_KEY = "kzp-meta-offen";

/** Fensterereignis bei jeder Entscheidung im Banner, damit alle Stellen sie sofort sehen. */
export const EINWILLIGUNG_EVENT = "kzp-einwilligung";

/** Fensterereignis: Danke-Ansicht nach dem Absenden ist sichtbar (true) oder weg (false). */
export const DANKE_EVENT = "kzp-danke";

type Offen = { name: string; daten: Record<string, string | number>; eventId: string };

type Fbq = ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean };

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

export function einwilligungStand(): "granted" | "denied" | null {
  try {
    const v = typeof window !== "undefined" ? window.localStorage.getItem(CONSENT_KEY) : null;
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return "denied";
  }
}

export function hatMarketingEinwilligung(): boolean {
  return einwilligungStand() === "granted";
}

/** Entscheidung aus dem Banner speichern und allen Stellen der Seite mitteilen. */
export function einwilligungSetzen(wert: "granted" | "denied"): void {
  try {
    window.localStorage.setItem(CONSENT_KEY, wert);
  } catch {
    // ohne Speicher gilt die Entscheidung nur für diesen Seitenaufruf
  }
  if (wert === "denied") {
    try {
      window.sessionStorage.removeItem(OFFEN_KEY);
      window.sessionStorage.removeItem(ZAHLUNG_KEY);
    } catch {
      /* nichts */
    }
  }
  window.dispatchEvent(new CustomEvent(EINWILLIGUNG_EVENT, { detail: wert }));
}

/** Danke-Ansicht ein- oder ausblenden melden (für die zweite Frage im Banner). */
export function dankeSeite(aktiv: boolean): void {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(DANKE_EVENT, { detail: aktiv }));
}

function offenLesen(): Offen[] {
  try {
    const roh = window.sessionStorage.getItem(OFFEN_KEY);
    const liste = roh ? (JSON.parse(roh) as Offen[]) : [];
    return Array.isArray(liste) ? liste : [];
  } catch {
    return [];
  }
}

/** Lead/Purchase ohne Antwort im Banner vormerken (je Ereignis und Referenz nur einmal). */
function offenMerken(eintrag: Offen): void {
  try {
    const liste = offenLesen().filter((e) => !(e.name === eintrag.name && e.eventId === eintrag.eventId));
    liste.push(eintrag);
    window.sessionStorage.setItem(OFFEN_KEY, JSON.stringify(liste.slice(-5)));
  } catch {
    /* ohne Speicher geht das Ereignis verloren */
  }
}

/** Nach „Einverstanden“: vorgemerkte Lead/Purchase jetzt an Meta melden. */
export function offeneMelden(): void {
  const liste = offenLesen();
  try {
    window.sessionStorage.removeItem(OFFEN_KEY);
  } catch {
    /* nichts */
  }
  for (const e of liste) metaEreignis(e.name, e.daten, e.eventId);
}

/**
 * Standardereignis an Meta melden – nur mit Pixel-ID und Einwilligung. Direkt nach dem
 * Laden einer Seite (z. B. Rückkehr von Stripe) ist der Basiscode oft noch nicht da:
 * dann bis zu 10 Sekunden warten, statt das Ereignis zu verlieren.
 */
export function metaEreignis(
  name: string,
  daten: Record<string, string | number> = {},
  eventId?: string,
  versuch = 0,
): void {
  if (!META_PIXEL_ID || typeof window === "undefined") return;
  const stand = einwilligungStand();
  if (stand !== "granted") {
    // Noch keine Antwort: Bestellung und Zahlung für eine spätere Einwilligung vormerken.
    if (stand === null && eventId && (name === "Lead" || name === "Purchase")) offenMerken({ name, daten, eventId });
    return;
  }
  if (typeof window.fbq !== "function") {
    if (versuch < 40) setTimeout(() => metaEreignis(name, daten, eventId, versuch + 1), 250);
    return;
  }
  try {
    if (eventId) window.fbq("track", name, daten, { eventID: eventId });
    else window.fbq("track", name, daten);
  } catch {
    // Werbe-Messung darf nie die Seite stören.
  }
}

/**
 * Basiscode von Meta, ohne automatische Erfassung von Knöpfen und Seiteninhalten
 * (autoConfig aus): Gemeldet wird nur, was wir ausdrücklich senden.
 */
export function metaBasisCode(id: string): string {
  return `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('set','autoConfig',false,${JSON.stringify(id)});
fbq('init',${JSON.stringify(id)});
fbq('track','PageView');`;
}

/** Vor der Weiterleitung zu Stripe: Referenz und Betrag für das Purchase-Ereignis merken. */
export function zahlungMerken(reference: string, euro: number): void {
  try {
    if (reference && euro > 0) window.sessionStorage.setItem(ZAHLUNG_KEY, JSON.stringify({ reference, euro }));
  } catch {
    /* ohne Speicher kein Purchase-Ereignis */
  }
}

/** Nach der Rückkehr von Stripe: Purchase einmal melden, nur für die gemerkte Referenz. */
export function zahlungMelden(reference: string): void {
  try {
    const roh = window.sessionStorage.getItem(ZAHLUNG_KEY);
    if (!roh) return;
    const z = JSON.parse(roh) as { reference?: string; euro?: number };
    if (!reference || z.reference !== reference || typeof z.euro !== "number") return;
    window.sessionStorage.removeItem(ZAHLUNG_KEY);
    metaEreignis("Purchase", { value: z.euro, currency: "EUR" }, reference);
  } catch {
    /* nichts */
  }
}

/** WhatsApp- oder Telefon-Link? Für das Contact-Ereignis. */
export function kontaktArt(href: string): "whatsapp" | "telefon" | "" {
  if (/^tel:/i.test(href)) return "telefon";
  if (/(^https?:\/\/)?(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|web\.whatsapp\.com)\b|^whatsapp:/i.test(href)) return "whatsapp";
  return "";
}
