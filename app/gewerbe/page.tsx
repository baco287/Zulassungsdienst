import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  Handshake,
  Layers,
  MapPinned,
  UserRound,
  ArrowRight,
} from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import FaqAccordion from "@/components/FaqAccordion";
import GewerbeCTA from "@/components/GewerbeCTA";
import Reveal from "@/components/Reveal";
import { gewerbeSegments, gewerbeHubFaq } from "@/lib/gewerbe";
import { site } from "@/lib/site";
import { ABMELDUNG_GLEICH, ZEIT } from "@/lib/betrieb";
import { ORG_ID } from "@/lib/catalog";
import Haken from "@/components/ui/Haken";
import { fitTitle } from "@/lib/seo";

export const metadata: Metadata = {
  title: fitTitle("Zulassungsservice für Autohäuser & Fuhrparks"),
  description:
    "Kfz-Zulassungen im Volumen: Sammelabwicklung, Staffelkonditionen und ein fester Ansprechpartner für Autohäuser, Händler, Fuhrparks und Leasing.",
  keywords: [
    "Zulassungsservice Gewerbe",
    "Zulassungsdienst Autohaus",
    "Flottenzulassung",
    "Kfz-Zulassung Firmenkunden",
    "Sammelzulassung",
  ],
};

const usps = [
  {
    icon: Layers,
    title: "Sammelabwicklung",
    text: "Mehrere Vorgänge gebündelt einreichen – wir takten sie durch und liefern gesammelt zurück.",
  },
  {
    icon: UserRound,
    title: "Fester Ansprechpartner",
    text: "Eine Person kennt Ihre Abläufe und Prioritäten – kein Ticketsystem, keine Warteschleife.",
  },
  {
    icon: MapPinned,
    title: "Bundesweit",
    text: "Wir bedienen jede deutsche Zulassungsbehörde – egal, wo Ihre Standorte oder Kunden sitzen.",
  },
  {
    icon: Handshake,
    title: "Faire Konditionen",
    text: "Preise nach Vorgangsart und Volumen, ohne Grundgebühr und ohne Vertragsbindung.",
  },
] as const;

const steps = [
  {
    step: "1",
    title: "Rahmenvollmacht einrichten",
    text: "Einmalig aufgesetzt – danach laufen alle Vorgänge formlos, ohne neue Formulare je Fahrzeug.",
  },
  {
    step: "2",
    title: "Vorgänge übermitteln",
    text: "Digital per E-Mail/WhatsApp oder über unsere tägliche Abholung – einzeln oder als Liste.",
  },
  {
    step: "3",
    title: "Rücklieferung & Sammelrechnung",
    text: "Kennzeichen und Papiere kommen gebündelt zurück; die Rechnung weist alle Vorgänge sauber aus.",
  },
] as const;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Zulassungsservice für Gewerbekunden",
  serviceType: "Kfz-Zulassungsservice für Unternehmen",
  description:
    "Kfz-Zulassungen im Volumen für Autohäuser, Autohändler, Fuhrparks und Leasing-Anbieter: Sammelabwicklung, Staffelkonditionen, bundesweite Abdeckung.",
  url: `${site.url}/gewerbe/`,
  areaServed: { "@type": "Country", name: "Deutschland" },
  audience: { "@type": "BusinessAudience", name: "Autohäuser, Autohändler, Fuhrparks, Leasing-Anbieter" },
  provider: { "@id": ORG_ID },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: gewerbeHubFaq.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
};

export default function GewerbePage() {
  return (
    <>
      <section className="seitenkopf">
        <div className="container-page">
          <Breadcrumbs items={[{ name: "Gewerbe" }]} />
          <div className="mt-8 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <h1 className="h-seite text-navy">
                Zulassungen im Volumen – ohne eigenen Behördenaufwand
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
                Autohäuser, Händler, Fuhrparks und Leasing-Anbieter lagern ihre
                Kfz-Zulassungen an uns aus: Sammelabwicklung, feste Ansprechperson
                und vorrangige Einreichung eiliger Vorgänge – deutschlandweit.
              </p>
              <ul className="mt-6 space-y-2.5">
                {[
                  "Abrechnung pro Vorgang – keine Grundgebühr, keine Vertragsbindung",
                  "Tägliche Abholung Ihrer Unterlagen möglich",
                  ABMELDUNG_GLEICH
                    ? `Zulassungen und Abmeldungen meist ${ZEIT.abmeldung}`
                    : `Abmeldungen meist ${ZEIT.abmeldung}, Zulassungen in ${ZEIT.zulassungDativ}`,
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-ink-700">
                    <Haken className="mt-[0.4375rem] h-[0.75rem] w-[1rem]" />
                    {item}
                  </li>
                ))}
              </ul>
              <a href="#gewerbe-anfrage" className="btn btn-primary btn-lg mt-8">
                Angebot anfordern
              </a>
            </div>
            <Reveal>
              <div className="relative overflow-hidden rounded-3xl border border-ink-200">
                <Image
                  src="/images/autohaus.webp"
                  alt="Moderner Autohaus-Showroom mit Neuwagen hinter einer Glasfassade"
                  width={1264}
                  height={848}
                  className="h-auto w-full"
                  sizes="(min-width: 1024px) 550px, 100vw"
                  priority
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="container-page">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {usps.map((u, i) => (
              <Reveal key={u.title} delay={i * 0.06}>
                <div className="h-full border-t-2 border-navy pt-4 pb-2">
                  <h2 className="mt-4 font-display text-lg font-bold text-ink-900">{u.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">{u.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ink-50 py-14 sm:py-20">
        <div className="container-page">
          <Reveal className="">
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              So läuft die Zusammenarbeit
            </h2>
          </Reveal>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {steps.map((s, i) => (
              <Reveal key={s.step} delay={i * 0.08}>
                <div className="h-full border-t-2 border-navy pt-4 pb-2">
                  <span className="block font-display text-lg font-bold leading-none text-brand-600 tabular-nums">
                    {s.step}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-ink-900">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-600">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-20">
        <div className="container-page">
          <Reveal className="">
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Für Ihre Branche
            </h2>
            <p className="mt-4 max-w-2xl text-ink-600">
              Jede Branche hat eigene Abläufe – deshalb haben wir den Service je
              Zielgruppe zugeschnitten.
            </p>
          </Reveal>
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {gewerbeSegments.map((seg, i) => (
              <Reveal key={seg.slug} delay={i * 0.06} className="h-full">
                <Link
                  href={`/gewerbe/${seg.slug}/`}
                  className="karte-link group flex h-full flex-col border-t-2 border-navy pt-4 pb-2"
                >
                  <h3 className="mt-4 font-display text-xl font-bold text-ink-900 group-hover:text-brand-800">
                    {seg.title}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-600">{seg.description}</p>
                  <span className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-brand-700">
                    Mehr erfahren
                    <ArrowRight className="karte-pfeil h-4 w-4" aria-hidden />
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-ink-50 py-14 sm:py-20">
        <div className="container-page *:max-w-3xl">
          <Reveal className="">
            <h2 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">
              Häufige Fragen von Gewerbekunden
            </h2>
          </Reveal>
          <Reveal delay={0.1} className="mt-8">
            <FaqAccordion items={gewerbeHubFaq} />
          </Reveal>
        </div>
      </section>

      <GewerbeCTA />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </>
  );
}
