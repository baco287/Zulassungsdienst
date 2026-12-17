import type { Metadata } from "next";
import Link from "next/link";
import WiderrufFormular from "@/components/WiderrufFormular";
import { WIDERRUFSFUNKTION_AN } from "@/lib/features";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Vertrag widerrufen",
  robots: { index: false, follow: true },
};

/**
 * Elektronische Widerrufsfunktion (§ 356a BGB), ohne Kundenkonto. Schalter: lib/features.ts.
 * Ausgeschaltet ist die Seite nirgends verlinkt und nennt nur den Weg per E-Mail.
 */
export default function WiderrufErklaerenPage() {
  return (
    <section className="bg-canvas pb-16 pt-8 sm:pb-20 sm:pt-12">
      <div className="container-page">
        <div className="mx-auto max-w-[40rem]">
          <h1 className="h-seite text-navy">Vertrag widerrufen</h1>
          {WIDERRUFSFUNKTION_AN ? (
            <>
              <p className="mt-3 leading-relaxed text-ink-700">
                Füllen Sie die drei Felder aus und bestätigen Sie den Widerruf. Sie bekommen sofort eine E-Mail mit Datum und
                Uhrzeit. Ihre Rechte stehen in der{" "}
                <Link href="/widerruf/" className="link">
                  Widerrufsbelehrung
                </Link>
                .
              </p>
              <div className="mt-6 rounded-2xl border border-ink-200 bg-white p-4 sm:p-7">
                <WiderrufFormular />
              </div>
            </>
          ) : (
            <p className="mt-3 leading-relaxed text-ink-700">
              Schicken Sie Ihren Widerruf bitte per E-Mail an{" "}
              <a href={`mailto:${site.contact.email}`} className="link">
                {site.contact.email}
              </a>
              . Ihre Rechte und ein Muster finden Sie in der{" "}
              <Link href="/widerruf/" className="link">
                Widerrufsbelehrung
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
