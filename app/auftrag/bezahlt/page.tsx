import type { Metadata } from "next";
import ZahlungStatus from "@/components/checkout/ZahlungStatus";

export const metadata: Metadata = {
  title: "Zahlung",
  description: "Rückkehr von der Zahlungsseite: Status Ihrer Online-Zahlung bei KFZ-Zulassungsprofis.",
  // Nur Ziel der Weiterleitung von Stripe, kein Inhalt für Suchmaschinen.
  robots: { index: false, follow: false },
};

/**
 * Hierher schickt Stripe den Kunden nach der Zahlung zurück:
 *   /auftrag/bezahlt/?ref=KZP-…&session_id=cs_…   Zahlung abgeschlossen
 *   /auftrag/bezahlt/?ref=KZP-…&abgebrochen=1      Kunde hat die Zahlungsseite verlassen
 *
 * Die Seite zeigt nur an, was der Kunde getan hat. Ob wirklich bezahlt ist, entscheidet allein
 * die Meldung von Stripe an api/stripe-webhook.php (siehe docs/STRIPE-ZAHLUNG.md).
 */
export default function BezahltPage() {
  return (
    <section className="bg-canvas pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="container-page">
        <ZahlungStatus />
      </div>
    </section>
  );
}
