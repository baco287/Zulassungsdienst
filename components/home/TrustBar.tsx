import Link from "next/link";
import { BadgeEuro, FileCheck2, Headset, MapPin, ShieldCheck, type LucideIcon } from "lucide-react";
import { vertrauen } from "@/lib/homepage";

/** Ein schlichtes Linien-Symbol je Eigenschaft, in der Reihenfolge von vertrauen.items. */
const SYMBOLE: LucideIcon[] = [MapPin, FileCheck2, BadgeEuro, Headset, ShieldCheck];

/**
 * Vertrauensleiste direkt unter dem Kopf (Neugestaltung Dezember 2026): fünf belegbare
 * Eigenschaften mit Linien-Symbol, Titel und Kurztext, auf breiten Bildschirmen in einer
 * Reihe mit Trennlinien. Darunter die Betreiberangabe. Bewusst ohne Sterne, Siegel oder Zahlen.
 */
export default function TrustBar() {
  return (
    <section className="border-b border-[var(--sp-linie)] bg-white" aria-labelledby="trust-title">
      <div className="container-page py-8 lg:py-9">
        <h2 id="trust-title" className="sr-only">
          Darauf können Sie sich verlassen
        </h2>
        <ul className="sp-vertrauen-liste">
          {vertrauen.items.map(({ title, text }, i) => {
            const Symbol = SYMBOLE[i] ?? ShieldCheck;
            return (
              <li key={title} className="flex items-start gap-3.5">
                <Symbol className="mt-0.5 h-7 w-7 shrink-0 text-navy" strokeWidth={1.6} aria-hidden />
                <p className="text-[0.90625rem] leading-snug text-ink-500">
                  <strong className="block hyphens-auto text-[0.96875rem] font-semibold leading-snug text-navy">
                    {title}
                  </strong>
                  {text}
                </p>
              </li>
            );
          })}
        </ul>

        <p className="mt-7 max-w-[62em] border-t border-[var(--sp-linie)] pt-5 text-[0.875rem] leading-relaxed text-ink-500">
          {vertrauen.betreiber}{" "}
          <Link href="/ueber-uns/" className="link inline-block py-0.5">
            Über uns
          </Link>
        </p>
      </div>
    </section>
  );
}
