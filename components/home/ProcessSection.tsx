import Link from "next/link";
import { Car, ChevronRight, CircleCheck, Laptop, Upload, type LucideIcon } from "lucide-react";
import KennzeichenHinweis from "@/components/KennzeichenHinweis";
import SectionHeading from "@/components/ui/SectionHeading";
import { ablauf } from "@/lib/homepage";

/** Symbol je Schritt: wählen, hochladen, wir erledigen, Ergebnis. */
const SYMBOLE: LucideIcon[] = [Laptop, Upload, Car, CircleCheck];

/**
 * Ablauf in vier Schritten (Neugestaltung Dezember 2026): Abschnittskopf mit mintgrünem
 * Strich, darunter vier Karten mit Symbol, mintgrüner Nummer und Pfeilen dazwischen
 * (Pfeile nur, wenn die Karten in einer Reihe stehen). Anders als in der Vorlage steht der
 * Kopf über den Karten: Unsere Schritt-Texte sind länger, neben dem Kopf würden die Karten
 * zu schmal.
 */
export default function ProcessSection() {
  return (
    <section id="ablauf" className="bg-[var(--color-flaeche)] py-14 sm:py-20 lg:py-24" aria-labelledby="ablauf-title">
      <div className="container-page">
        <SectionHeading id="ablauf-title" title={ablauf.title} strich>
          {ablauf.lead}
        </SectionHeading>

        <ol className="sp-schritte mt-9 lg:mt-11">
          {ablauf.schritte.map(({ title, text }, i) => {
            const Symbol = SYMBOLE[i] ?? CircleCheck;
            return (
              <li key={title} className="sp-kachel p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <span className="sp-symbol" aria-hidden>
                    <Symbol className="h-6 w-6" strokeWidth={1.8} />
                  </span>
                  <span className="sp-nr" aria-hidden>
                    {i + 1}
                  </span>
                </div>
                <h3 className="mt-4 text-[1.125rem] font-bold leading-snug text-navy">
                  <span className="sr-only">Schritt {i + 1}: </span>
                  {title}
                </h3>
                <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-500">{text}</p>
                {i < ablauf.schritte.length - 1 && <ChevronRight className="sp-pfeil" strokeWidth={2.2} aria-hidden />}
              </li>
            );
          })}
        </ol>

        <KennzeichenHinweis className="mt-10 lg:mt-12" />
        <Link href={ablauf.mehr.href} className="link mt-6 inline-flex min-h-11 items-center">
          {ablauf.mehr.label}
        </Link>
      </div>
    </section>
  );
}
