import Link from "next/link";
import { ChevronRight, CircleCheckBig, FileCheck2, MousePointerClick, Upload, type LucideIcon } from "lucide-react";
import KennzeichenHinweis from "@/components/KennzeichenHinweis";
import SectionHeading from "@/components/ui/SectionHeading";
import { ablauf } from "@/lib/homepage";

/** Zeichen in der Reihenfolge der Schritte (lib/homepage.ts → ablauf.schritte). */
const ZEICHEN: LucideIcon[] = [MousePointerClick, Upload, FileCheck2, CircleCheckBig];

/** Ablauf in vier Karten mit Nummer und Zeichen, am Computer mit Pfeilen dazwischen. */
export default function ProcessSection() {
  return (
    <section id="ablauf" className="bg-canvas py-14 sm:py-16 lg:py-24" aria-labelledby="ablauf-title">
      <div className="container-page">
        <div data-ein>
          <SectionHeading id="ablauf-title" title={ablauf.title} strich>
            {ablauf.lead}
          </SectionHeading>
        </div>

        <ol className="ablauf mt-8 lg:mt-11">
          {ablauf.schritte.map(({ title, text }, i) => {
            const Zeichen = ZEICHEN[i] ?? CircleCheckBig;
            return (
              <li key={title} data-ein={i * 90}>
                <div className="kachel h-full max-sm:flex max-sm:gap-4">
                  <div className="flex shrink-0 items-center justify-between gap-2 max-sm:flex-col max-sm:justify-start max-sm:gap-3">
                    <span className="symbol">
                      <Zeichen strokeWidth={1.75} aria-hidden />
                    </span>
                    <span className="nummer" aria-hidden>
                      {i + 1}
                    </span>
                  </div>
                  <div className="min-w-0 sm:mt-4">
                    <h3 className="text-[1.125rem] font-bold leading-snug text-navy">
                      <span className="sr-only">Schritt {i + 1}: </span>
                      {title}
                    </h3>
                    <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-600">{text}</p>
                  </div>
                </div>
                {i < ablauf.schritte.length - 1 && <ChevronRight className="ablauf-pfeil" aria-hidden />}
              </li>
            );
          })}
        </ol>

        <div data-ein>
          <KennzeichenHinweis className="mt-5 lg:mt-8" />
          <Link href={ablauf.mehr.href} className="link mt-5 inline-flex min-h-11 items-center">
            {ablauf.mehr.label}
          </Link>
        </div>
      </div>
    </section>
  );
}
