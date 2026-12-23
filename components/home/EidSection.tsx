import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Haken from "@/components/ui/Haken";
import SectionHeading from "@/components/ui/SectionHeading";
import { ohneEid } from "@/lib/homepage";

/**
 * „Keine eID? Kein Problem.“ – der wichtigste Unterschied als zwei Karten: links i-Kfz selbst
 * nutzen, rechts der Auftrag an uns. Fair formuliert: i-Kfz wird nicht schlechtgeredet.
 */
export default function EidSection() {
  return (
    <section id="ohne-eid" className="bg-canvas py-14 sm:py-16 lg:py-24" aria-labelledby="eid-title">
      <div className="container-page">
        <div data-ein>
          <SectionHeading id="eid-title" title={ohneEid.title}>
            {ohneEid.intro}
          </SectionHeading>
        </div>

        <div className="mt-8 grid gap-5 lg:mt-11 lg:grid-cols-2 lg:gap-7">
          {ohneEid.wege.map((weg, i) => {
            const wir = weg.hervorgehoben;
            return (
              <article
                key={weg.key}
                data-ein={i * 120}
                className={`card flex flex-col p-6 sm:p-8 ${wir ? "!border-brand-600 shadow-elevated outline outline-1 -outline-offset-1 outline-brand-600" : ""}`}
              >
                <h3 className="text-[1.375rem] font-bold leading-snug text-navy">{weg.title}</h3>
                <p className="mt-1 text-[0.96875rem] text-ink-600">{weg.untertitel}</p>
                <ul className="mt-5 grid gap-3.5">
                  {weg.punkte.map((p) => (
                    <li key={p.text} className="flex items-start gap-3 text-[1rem] leading-snug text-ink-700">
                      {p.positiv ? (
                        <Haken className="mt-px h-5 w-5" />
                      ) : (
                        <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink-100" aria-hidden>
                          <span className="h-[2px] w-2 rounded-full bg-ink-500" />
                        </span>
                      )}
                      <span>
                        <span className="sr-only">{p.positiv ? "Vorteil: " : "Voraussetzung: "}</span>
                        {p.text}
                      </span>
                    </li>
                  ))}
                </ul>
                {wir && (
                  <p className="mt-auto pt-7">
                    <Link href={ohneEid.cta.href} className="btn btn-primary">
                      {ohneEid.cta.label}
                      <ArrowRight className="btn-pfeil" aria-hidden />
                    </Link>
                  </p>
                )}
              </article>
            );
          })}
        </div>

        <div data-ein className="mt-8 grid gap-4 text-[0.9375rem] leading-relaxed text-ink-600 md:grid-cols-2 md:gap-10">
          <p>{ohneEid.fair}</p>
          <p>{ohneEid.hinweis}</p>
        </div>
      </div>
    </section>
  );
}
