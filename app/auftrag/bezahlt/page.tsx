import type { Metadata } from "next";
import ZahlungStatus from "@/components/checkout/ZahlungStatus";

export const metadata: Metadata = {
  title: "Zahlung",
  description: "Rückkehr von der Zahlungsseite: Status Ihrer Online-Zahlung bei KFZ-Zulassungsprofis.",
  // Nur Ziel der Weiterleitung von Stripe, kein Inhalt für Suchmaschinen.
  robots: { index: false, follow: true },
};

/**
 * Hierher schickt Stripe den Kunden nach der Zahlung zurück:
 *   /auftrag/bezahlt/?ref=KZP-…&session_id=cs_…   Zahlung abgeschlossen
 *   /auftrag/bezahlt/?ref=KZP-…&abgebrochen=1      Kunde hat die Zahlungsseite verlassen
 *
 * Den Stand holt sich die Seite vom Server (api/zahlung.php), der bei Stripe nachsieht. Für das
 * Team zählt weiterhin die Meldung von Stripe an api/stripe-webhook.php (docs/STRIPE-ZAHLUNG.md).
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
