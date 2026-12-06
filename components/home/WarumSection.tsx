import { Rocket, ShieldCheck, UsersRound, type LucideIcon } from "lucide-react";
import SectionHeading from "@/components/ui/SectionHeading";
import { warum } from "@/lib/homepage";

const SYMBOLE: Record<(typeof warum.gruende)[number]["key"], LucideIcon> = {
  einfach: Rocket,
  sicher: ShieldCheck,
  persoenlich: UsersRound,
};

/** Den Markennamen nicht am Bindestrich umbrechen („KFZ-“ / „Zulassungsprofis“). */
function MarkeZusammen({ text }: { text: string }) {
  const i = text.indexOf("KFZ-Zulassungsprofis");
  if (i < 0) return <>{text}</>;
  const ende = text.indexOf(" ", i);
  const marke = ende < 0 ? text.slice(i) : text.slice(i, ende);
  return (
    <>
      {text.slice(0, i)}
      <span className="min-[400px]:whitespace-nowrap">{marke}</span>
      {ende < 0 ? "" : text.slice(ende)}
    </>
  );
}

/**
 * „Warum die KFZ-Zulassungsprofis?“ (Neugestaltung Dezember 2026): Überschrift links,
 * drei Vorteilskarten rechts. Texte und Belege stehen in lib/homepage.ts (warum).
 */
export default function WarumSection() {
  return (
    <section className="bg-gradient-to-b from-[var(--color-hellblau)] to-[var(--color-flaeche)] py-14 sm:py-20" aria-labelledby="warum-title">
      <div className="container-page grid gap-x-10 gap-y-8 min-[1280px]:grid-cols-[23rem_minmax(0,1fr)] min-[1280px]:items-center">
        <SectionHeading id="warum-title" title={<MarkeZusammen text={warum.title} />} strich className="sp-kopf-links" />
        <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
          {warum.gruende.map(({ key, title, text }) => {
            const Symbol = SYMBOLE[key];
            return (
              <li key={key} className="sp-kachel flex gap-4 p-5 sm:p-6 md:flex-col md:gap-3.5">
                <span className="sp-symbol sp-symbol-mint" aria-hidden>
                  <Symbol className="h-6 w-6" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-[1.125rem] font-bold leading-snug text-navy">{title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-500">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
