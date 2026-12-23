import Link from "next/link";
import Haken from "@/components/ui/Haken";
import Preistafel from "@/components/ui/Preistafel";
import SectionHeading from "@/components/ui/SectionHeading";
import { hero, preise } from "@/lib/homepage";
import { PRICE_DATE } from "@/lib/pricing";

const stand = new Date(`${PRICE_DATE}T12:00:00`).toLocaleDateString("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

/**
 * Festpreise: die vollständige Preistafel mit allen sechs Leistungen (Kurztext,
 * Bearbeitungszeit, Preis, Start), darunter was enthalten, optional oder ein
 * Sonderfall ist. Im Kopf der Seite steht die schnelle Auswahl.
 */
export default function PricingSection() {
  return (
    <section id="preise" className="bg-white py-14 sm:py-16 lg:py-24" aria-labelledby="preise-title">
      <div className="container-page">
        <div data-ein className="flex flex-col gap-x-12 gap-y-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading id="preise-title" title={preise.title}>
            {preise.lead}
          </SectionHeading>
          <Link href={preise.cta.href} className="btn btn-secondary shrink-0 self-start lg:self-end">
            {preise.cta.label}
          </Link>
        </div>

        <Preistafel title={hero.auswahl.title} cta={hero.auswahl.cta} position="preise" className="mt-9 lg:mt-11" />
        <p className="mt-4 max-w-[62em] text-[0.90625rem] leading-relaxed text-ink-600">
          {preise.fussnote} Stand der Preise: {stand}.
        </p>

        <dl className="mt-10 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3">
          {preise.hinweise.map(({ title, text }) => (
            <div key={title} data-ein>
              <dt className="flex items-center gap-2.5 font-semibold leading-snug text-navy">
                <Haken />
                {title}
              </dt>
              <dd className="mt-1.5 pl-[1.875rem] text-[0.9375rem] leading-relaxed text-ink-600">{text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
