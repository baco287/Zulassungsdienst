import Link from "next/link";
import StellenFinder from "@/components/StellenFinder";
import SectionHeading from "@/components/ui/SectionHeading";
import { finder } from "@/lib/homepage";
import { cityIndexable } from "@/lib/indexGate";
import { cities } from "@/lib/staedte";
import { kennzeichen, publishedStellen } from "@/lib/zulassungsstellen";

const zahlen = {
  stellen: String(publishedStellen.length),
  laender: String(new Set(publishedStellen.map((z) => z.bundesland)).size),
  kuerzel: String(kennzeichen.length),
};
const einsetzen = (text: string) => text.replace(/\{(stellen|laender|kuerzel)\}/g, (_, k: keyof typeof zahlen) => zahlen[k]);

/** Stadtseiten, auf die ein Treffer zusätzlich verlinkt – nur die indexierten. */
export const finderStadtSeiten = cities.filter(cityIndexable).map((c) => c.slug);

/**
 * „Wo möchten Sie Ihr Fahrzeug zulassen?“ – der Zulassungsstellen-Finder auf der Startseite.
 * Beantwortet die Frage „Geht das auch bei meiner Behörde?“ und führt vom Ort direkt zum Auftrag.
 * Die Zahlen rechts stammen aus den geprüften Behördendaten (lib/data/zulassungsstellen.json).
 */
export default function StellenFinderSection() {
  return (
    <section id="zulassungsstelle-finden" className="scroll-mt-24 border-b border-[var(--sp-linie)] bg-[var(--color-flaeche)] py-12 lg:py-16" aria-labelledby="finder-title">
      <div className="container-page grid gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:items-start">
        <div>
          <SectionHeading id="finder-title" title={finder.title}>
            {finder.lead}
          </SectionHeading>
          <div className="mt-6 max-w-[40rem]">
            <StellenFinder frageVersteckt stadtSeiten={finderStadtSeiten} position="home_finder" />
          </div>
        </div>
        <div className="lg:pt-2">
          <dl className="grid gap-0">
            {finder.fakten.map((f) => (
              <div key={f.text} className="flex items-baseline gap-4 border-t border-line py-3.5 first:border-t-2 first:border-navy">
                <dt className="order-2 text-[1rem] leading-snug text-ink-600">{einsetzen(f.text)}</dt>
                <dd className="order-1 w-[6.25rem] shrink-0 font-display text-[1.5rem] font-bold leading-none text-navy">
                  {einsetzen(f.wert)}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[0.9375rem]">
            <Link href={finder.alle.href} className="link">
              {finder.alle.label}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}
