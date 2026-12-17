/**
 * Zahlungsarten – Vorbereitung für einen späteren Online-Checkout (Mollie).
 *
 * STAND: Es gibt KEINE aktive Online-Zahlung. Kunden zahlen per Überweisung,
 * nachdem sie die Festpreis-Bestätigung erhalten haben. Dieses Modul sorgt nur
 * dafür, dass die Oberfläche später ohne Umbau erweitert werden kann – und dass
 * bis dahin keine Zahlungsart angezeigt wird, die nicht wirklich funktioniert.
 *
 * Zwei Schalter müssen BEIDE gesetzt sein, bevor eine Methode erscheint:
 *   NEXT_PUBLIC_CHECKOUT=1                     Online-Zahlung grundsätzlich an
 *   NEXT_PUBLIC_PAYMENT_METHODS=paypal,klarna  beim Zahlungsanbieter freigeschaltete Methoden
 *
 * Geheime Schlüssel (Mollie-API-Key) gehören ausschließlich auf den Server
 * (PHP-Endpunkt bzw. dessen Konfiguration außerhalb des Webroots), niemals in
 * eine NEXT_PUBLIC_-Variable und niemals in dieses Repository.
 * Architektur und Einführungsschritte: docs/CHECKOUT-MOLLIE.md
 */

export type PaymentMethodId = "paypal" | "klarna" | "creditcard" | "applepay" | "googlepay";

export interface PaymentMethod {
  id: PaymentMethodId;
  /** Anzeigename. */
  label: string;
  /** Kurzer Zusatz, z. B. die Kartenmarken. */
  hint?: string;
  /** Methoden-Kennung bei Mollie (für den Server-Endpunkt). */
  mollieMethod: string;
}

/** Alle geplanten Methoden. Welche davon sichtbar sind, entscheidet `activePaymentMethods`. */
export const PAYMENT_METHODS: readonly PaymentMethod[] = [
  { id: "paypal", label: "PayPal", mollieMethod: "paypal" },
  { id: "klarna", label: "Klarna", hint: "Rechnung oder Ratenkauf", mollieMethod: "klarna" },
  { id: "creditcard", label: "Kreditkarte", hint: "Visa, Mastercard", mollieMethod: "creditcard" },
  { id: "applepay", label: "Apple Pay", mollieMethod: "applepay" },
  { id: "googlepay", label: "Google Pay", mollieMethod: "googlepay" },
] as const;

/** Online-Zahlung grundsätzlich eingeschaltet (Standard: aus). */
export const CHECKOUT_ENABLED = process.env.NEXT_PUBLIC_CHECKOUT === "1";

const requested = (process.env.NEXT_PUBLIC_PAYMENT_METHODS ?? "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);

/**
 * Tatsächlich nutzbare Zahlungsarten. Leer, solange der Checkout nicht
 * eingeschaltet ist oder keine Methode ausdrücklich freigeschaltet wurde.
 */
export const activePaymentMethods: readonly PaymentMethod[] = CHECKOUT_ENABLED
  ? PAYMENT_METHODS.filter((m) => requested.includes(m.id))
  : [];

/* ──────────────────────────────────────────────────────────────────────────
 * Stripe Checkout (seit 30.11.2026) – Bezahlung direkt bei der Bestellung.
 *
 * Ablauf: api/auftrag.php stellt die Anfrage zu, berechnet den Betrag selbst aus
 * config/preise.json und liefert die Adresse der Stripe-Zahlungsseite zurück.
 * Bezahlt ist ein Auftrag erst, wenn api/stripe-webhook.php die Zahlung meldet.
 * Architektur und Inbetriebnahme: docs/STRIPE-ZAHLUNG.md
 *
 * Eingeschaltet für alle Besucher nur mit NEXT_PUBLIC_STRIPE=1 (fest gesetzt in
 * .github/workflows/deploy.yml). Zum Testen vorher: /auftrag/?zahlungstest=1
 * schaltet die Online-Zahlung nur in diesem Browser-Tab ein (?zahlungstest=0 aus).
 * ────────────────────────────────────────────────────────────────────────── */

/** Für alle Besucher eingeschaltet (Build-Variable). */
export const STRIPE_ENABLED = process.env.NEXT_PUBLIC_STRIPE === "1";

/*
 * Seitentexte zum Zahlungsablauf. Mit STRIPE_ENABLED bezahlen Privatkunden im Online-Formular
 * direkt bei der Bestellung (Leistungen mit Festpreis aus config/preise.json). Autohäuser und
 * Gewerbe sowie Leistungen ohne festen Preis bleiben bei Anfrage, Festpreis-Bestätigung und
 * Rechnung. Ohne Schalter stehen hier wortgleich die bisherigen Texte. Weitere Stellen wechseln
 * den Text direkt mit `STRIPE_ENABLED ? neu : alt`.
 */

/** Satzende nach „Sie beauftragen über das Online-Formular oder per WhatsApp und …“. */
export const PREIS_VORAB = STRIPE_ENABLED
  ? "kennen den Festpreis schon vor der Bestellung"
  : "erhalten vorab eine verbindliche Festpreis-Bestätigung";

/** Eigenständiger Satz: wann der Kunde den verbindlichen Preis kennt. */
export const PREIS_VORAB_SATZ = STRIPE_ENABLED
  ? "Den Festpreis sehen Sie schon vor der Bestellung."
  : "Vorab erhalten Sie eine verbindliche Festpreis-Bestätigung.";

/**
 * Erstattung, wenn ein bezahlter Auftrag nicht ausgeführt werden kann (Entscheidung Mehmet, 03.12.2026):
 * voller Betrag aufs ursprüngliche Zahlungsmittel, Stripe-Gebühren tragen wir, keine Bearbeitungsgebühr.
 * Einzige Ausnahme: amtliche Gebühren, die die Behörde erhoben hat und nicht zurückzahlt.
 */
export const ERSTATTUNG_SATZ =
  "Kann ein Auftrag nicht ausgeführt werden, weil Unterlagen fehlen, das Fahrzeug nicht online zugelassen werden kann oder die Behörde den Antrag ablehnt oder nicht bearbeiten kann, erstatten wir Ihnen den vollen Betrag auf das ursprüngliche Zahlungsmittel. Wir ziehen weder Zahlungsgebühren noch einen Servicepreis ab. Ausgenommen sind nur amtliche Gebühren, die die Behörde bereits erhoben hat und nicht zurückzahlt. Die Erstattung veranlassen wir innerhalb von fünf Werktagen, sobald feststeht, dass der Auftrag nicht ausgeführt werden kann.";

/** Kurzfassung der Erstattung für Listen und Hinweise. */
export const ERSTATTUNG_KURZ =
  "Kann Ihr Auftrag nicht ausgeführt werden, erhalten Sie den vollen Betrag zurück, ohne Abzug von Gebühren für Zahlung oder Service. Ausgenommen sind nur amtliche Gebühren, die die Behörde bereits erhoben hat und nicht zurückzahlt.";

const ZAHLUNGSTEST_KEY = "kzp-zahlungstest";

/**
 * Ob im Formular „Zahlungspflichtig bestellen“ mit Online-Zahlung angeboten wird.
 * Nur im Browser aufrufen (useEffect) – liest Adresszeile und sessionStorage.
 */
export function onlineZahlungAktiv(): boolean {
  if (process.env.NEXT_PUBLIC_STAGING === "1") return false; // GitHub Pages: kein PHP
  if (STRIPE_ENABLED) return true;
  try {
    const test = new URLSearchParams(window.location.search).get("zahlungstest");
    if (test === "1") sessionStorage.setItem(ZAHLUNGSTEST_KEY, "1");
    if (test === "0") sessionStorage.removeItem(ZAHLUNGSTEST_KEY);
    return sessionStorage.getItem(ZAHLUNGSTEST_KEY) === "1";
  } catch {
    return false;
  }
}
