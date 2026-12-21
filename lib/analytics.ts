/**
 * Datenschutzfreundliche Webanalyse und Conversion-Ereignisse.
 *
 * Standard: AUS. Aktiviert wird per Umgebungsvariable beim Build:
 *
 *   NEXT_PUBLIC_ANALYTICS_PROVIDER = "plausible" | "matomo"
 *   NEXT_PUBLIC_PLAUSIBLE_DOMAIN   = "kfz-zulassungsprofis.de"
 *   NEXT_PUBLIC_PLAUSIBLE_SRC      = "https://plausible.io/js/script.js" (oder selbst gehostet)
 *   NEXT_PUBLIC_MATOMO_URL         = "https://kfz-zulassungsprofis.de/matomo/" (selbst gehostet)
 *   NEXT_PUBLIC_MATOMO_SITE_ID     = "1"
 *
 * Beide Anbieter laufen ohne Cookies (Plausible grundsätzlich, Matomo mit
 * `disableCookies`) und brauchen daher keinen Einwilligungsbanner. Sie
 * müssen trotzdem in der Datenschutzerklärung genannt werden (Abschnitt
 * "Webanalyse" – Textbaustein in docs/TRACKING.md).
 *
 * Google Ads Conversion-Tracking (setzt Cookies) wird NUR nach aktiver
 * Einwilligung im Banner geladen und ist vorbereitet, aber inaktiv:
 *
 *   NEXT_PUBLIC_GADS_ID                 = "AW-XXXXXXXXX"
 *   NEXT_PUBLIC_GADS_LABEL_ORDER        = Conversion-Label "Auftrag gesendet" (gesetzt in deploy.yml)
 *
 * WICHTIG: Ereignisse tragen niemals personenbezogene Daten. Erlaubt sind nur
 * die Schlüssel in ALLOWED_PROPS mit kurzen, festen Werten.
 */

import { eigenesEreignis } from "@/lib/eigeneAnalyse";

export type AnalyticsEvent =
  | "cta_click"
  | "whatsapp_click"
  | "phone_click"
  | "email_click"
  | "order_start"
  | "service_selected"
  | "order_step"
  | "order_abandon"
  | "order_submitted"
  | "contact_form_submit"
  | "documents_uploaded"
  /** Preisbox einer Leistung war mindestens zur Hälfte sichtbar. */
  | "price_box_view"
  /** Anfrage eines Gewerbekunden (Formular mit Kundentyp Gewerbe oder B2B-Kontakt). */
  | "b2b_inquiry"
  /** Ein Rechner oder Werkzeug wurde benutzt (Ergebnis berechnet, Suche ausgeführt). */
  | "tool_used"
  /**
   * Assistent: Pflichtangaben eines Schritts fehlen (Eigenschaften: step, fields) – oder eine
   * gewählte Datei ließ sich nicht einlesen (reason: datei_unlesbar, files, mb, msg).
   */
  | "order_step_error"
  /** Assistent: „Absenden“ geklickt, alle Angaben vollständig (files, mb: was angehängt war). */
  | "order_submit_attempt"
  /**
   * Absenden gescheitert (reason: server | netz | antwort | vorschau | unbestaetigt, fields).
   * Dazu die technischen Angaben aus lib/order.ts (SubmitDiagnose): files, mb, ms, code, msg.
   */
  | "order_error"
  /** Online-Zahlung: Weiterleitung zur Stripe-Zahlungsseite nach zugestellter Bestellung. */
  | "payment_redirect"
  /** Rückkehr von Stripe nach abgeschlossener Zahlung (/auftrag/bezahlt/). Kein Zahlungsbeweis. */
  | "payment_returned"
  /** Rückkehr von Stripe ohne Zahlung (Kunde hat die Zahlungsseite verlassen). */
  | "payment_cancelled";

export type AnalyticsProps = Partial<Record<(typeof ALLOWED_PROPS)[number], string | number>>;

/**
 * files/mb/ms/code/msg: Diagnose eines gescheiterten Versands – Anzahl und Größe der Dateien,
 * Dauer bis zum Fehler, HTTP-Status und Meldung des Browsers. Nie Dateinamen oder Inhalte.
 * Muss zu KZP_META_KEYS in public/api/analytics-lib.php passen.
 */
const ALLOWED_PROPS = [
  "position", "service", "step", "value", "method", "page", "tool", "reason", "fields",
  "files", "mb", "ms", "code", "msg",
] as const;

/** Höchstlänge von Textwerten; alles andere 40 Zeichen. */
const MAX_LAENGE: Partial<Record<(typeof ALLOWED_PROPS)[number], number>> = { fields: 120, msg: 140 };

export const analyticsProvider = (process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER ?? "") as "" | "plausible" | "matomo";
export const gadsId = process.env.NEXT_PUBLIC_GADS_ID ?? "";
export const CONSENT_KEY = "kzp-consent-v1";

declare global {
  interface Window {
    plausible?: (event: string, options?: { props?: Record<string, string | number> }) => void;
    _paq?: unknown[][];
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

/**
 * E-Mail, lange Ziffernfolgen (Telefon/IBAN) oder FIN. Als FIN zählt nur eine 17-stellige
 * Folge mit Ziffer – sonst fiele schon „zulassungsstellen“ (17 Buchstaben ohne I/O/Q) darunter.
 */
function suspicious(s: string): boolean {
  if (/@|\d{6,}/.test(s)) return true;
  return (s.match(/\b[A-HJ-NPR-Z0-9]{17}\b/gi) ?? []).some((k) => /\d/.test(k));
}

function sanitize(props?: AnalyticsProps): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!props) return out;
  for (const key of ALLOWED_PROPS) {
    const v = props[key];
    if (v === undefined) continue;
    if (typeof v === "number") out[key] = v;
    else {
      const s = String(v).slice(0, MAX_LAENGE[key] ?? 40);
      if (!suspicious(s)) out[key] = s;
    }
  }
  return out;
}

export function hasAdsConsent(): boolean {
  try {
    return typeof window !== "undefined" && window.localStorage.getItem(CONSENT_KEY) === "granted";
  } catch {
    return false;
  }
}

const ADS_LABELS: Partial<Record<AnalyticsEvent, string>> = {
  order_submitted: process.env.NEXT_PUBLIC_GADS_LABEL_ORDER ?? "",
};

/**
 * Kontakt-Klicks erfasst die eigene Analyse selbst an jedem WhatsApp-/Telefon-/Mail-Link
 * (lib/eigeneAnalyse.ts, contact_click) – sonst würden sie doppelt gezählt.
 */
const NICHT_IN_EIGENE_ANALYSE = new Set<AnalyticsEvent>(["whatsapp_click", "phone_click", "email_click"]);

/** An eigene Analyse (lib/eigeneAnalyse.ts) und – falls konfiguriert – Plausible/Matomo/Google Ads. */
export function track(event: AnalyticsEvent, props?: AnalyticsProps): void {
  if (typeof window === "undefined") return;
  const clean = sanitize(props);
  try {
    if (!NICHT_IN_EIGENE_ANALYSE.has(event)) {
      const { service, step, ...rest } = clean;
      eigenesEreignis(
        event,
        {
          service: typeof service === "string" ? service : undefined,
          step: event === "order_start" ? 1 : typeof step === "number" ? step : undefined,
          meta: rest,
        },
        // Abbruch feuert beim Verlassen der Seite – nur sendBeacon kommt dann sicher an.
        event === "order_abandon",
      );
    }
  } catch {
    // Analyse darf nie die Seite stören.
  }
  try {
    if (analyticsProvider === "plausible" && window.plausible) {
      window.plausible(event, { props: clean });
    } else if (analyticsProvider === "matomo" && window._paq) {
      window._paq.push(["trackEvent", "conversion", event, clean.service ? String(clean.service) : undefined, typeof clean.value === "number" ? clean.value : undefined]);
    }
    const label = ADS_LABELS[event];
    if (gadsId && label && window.gtag && hasAdsConsent()) {
      window.gtag("event", "conversion", {
        send_to: `${gadsId}/${label}`,
        ...(typeof clean.value === "number" ? { value: clean.value, currency: "EUR" } : {}),
      });
    }
  } catch {
    // Analyse darf nie die Seite stören.
  }
}
