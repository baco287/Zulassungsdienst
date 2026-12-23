import { activePaymentMethods } from "@/lib/payment";

/**
 * Ein Satz unter dem Bestellknopf: wann und womit bezahlt wird.
 *
 * Solange keine Online-Zahlungsart eingerichtet und freigeschaltet ist
 * (lib/payment.ts), steht hier ausschließlich der tatsächliche Weg: Überweisung
 * nach der Festpreis-Bestätigung. Es werden keine Logos oder Methoden
 * angezeigt, die der Kunde nicht wirklich nutzen kann.
 */
export default function PaymentMethods({ online: stripe = false }: { online?: boolean } = {}) {
  const weitere = activePaymentMethods;

  // Stripe Checkout (lib/payment.ts → onlineZahlungAktiv): Bezahlung direkt bei der Bestellung.
  // Welche Zahlungsarten Stripe anbietet, steuert das Stripe-Dashboard – deshalb hier nur Beispiele.
  return (
    <p className="mt-3 text-[0.875rem] leading-snug text-ink-600">
      {stripe
        ? "Sie zahlen im nächsten Schritt sicher über Stripe: Karte, PayPal, Apple Pay, Google Pay, Klarna."
        : weitere.length > 0
          ? `Mit dem Absenden entstehen keine Kosten. Sie zahlen erst nach unserer Festpreis-Bestätigung, per Überweisung oder online mit ${weitere
              .map((m) => (m.hint ? `${m.label} (${m.hint})` : m.label))
              .join(", ")}.`
          : "Mit dem Absenden entstehen keine Kosten. Der Auftrag entsteht erst, wenn Sie unsere Festpreis-Bestätigung annehmen. Danach zahlen Sie bequem per Überweisung."}
    </p>
  );
}
