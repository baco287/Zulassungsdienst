import { MessagesSquare, Rocket, ShieldCheck } from "lucide-react";
import SectionHeading from "@/components/ui/SectionHeading";
import Titel from "@/components/ui/Titel";
import { warum } from "@/lib/homepage";

const ZEICHEN = { einfach: Rocket, sicher: ShieldCheck, persoenlich: MessagesSquare } as const;

/** „Warum die KFZ-Zulassungsprofis?“ mit drei Karten. Texte und Belege stehen in lib/homepage.ts (warum). */
export default function WarumSection() {
  return (
    <section className="bg-white pt-14 sm:pt-16 lg:pt-24" aria-labelledby="warum-title">
      <div className="container-page">
        <div data-ein>
          <SectionHeading id="warum-title" title={<Titel text={warum.title.replace("KFZ-", "KFZ‑")} />} strich />
        </div>
        <ul className="mt-8 grid gap-4 md:grid-cols-3 lg:mt-10 lg:gap-6">
          {warum.gruende.map(({ key, title, text }, i) => {
            const Zeichen = ZEICHEN[key];
            return (
              <li key={key} data-ein={i * 90} className="kachel max-sm:flex max-sm:gap-4">
                <span className="symbol symbol-mint">
                  <Zeichen strokeWidth={1.75} aria-hidden />
                </span>
                <div className="min-w-0 sm:mt-4">
                  <h3 className="text-[1.125rem] font-bold leading-snug text-navy">{title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-600">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
