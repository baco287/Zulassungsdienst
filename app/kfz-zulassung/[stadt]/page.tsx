import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX2, ArrowRight } from "lucide-react";
import BehoerdenHinweis, { KeineBehoerde } from "@/components/BehoerdenHinweis";
import Breadcrumbs from "@/components/Breadcrumbs";
import CTASection from "@/components/CTASection";
import FaqAccordion from "@/components/FaqAccordion";
import Reveal from "@/components/Reveal";
import { cities, getCity } from "@/lib/staedte";
import { getService } from "@/lib/services";
import { getGuide } from "@/lib/ratgeber";
import { site } from "@/lib/site";
import { offerGueltigkeit, P, PRICES, schemaPrice } from "@/lib/pricing";
import { getZulassungsstelle, kennzeichenSlug } from "@/lib/zulassungsstellen";
import { ZEIT } from "@/lib/betrieb";
import { ORG_ID } from "@/lib/catalog";
import { cityIndexable, robotsFor } from "@/lib/indexGate";
import { fitTitle } from "@/lib/seo";
import Auftragskarte from "@/components/ui/Auftragskarte";
import Haken from "@/components/ui/Haken";
import TrackedLink from "@/components/TrackedLink";

const cityServices = ["neuzulassung", "ummeldung", "halterwechsel", "abmeldung"];
const cityGuides = ["was-kostet-eine-kfz-zulassung", "auto-anmelden-unterlagen", "wie-lange-dauert-eine-kfz-zulassung", "kennzeichen-mitnehmen"];
/** Die drei häufigsten Anliegen als Knöpfe in der Karte: Kürzel der Leistung und Beschriftung. */
const STADT_LEISTUNGEN: [string, string][] = [
  ["neuzulassung", "Auto anmelden"],
  ["ummeldung", "Auto ummelden"],
  ["halterwechsel", "Halter wechseln"],
];

export function generateStaticParams() {
  return cities.map((c) => ({ stadt: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ stadt: string }>;
}): Promise<Metadata> {
  const { stadt } = await params;
  const city = getCity(stadt);
  if (!city) return {};
  return {
    robots: robotsFor(cityIndexable(city)),
    title: fitTitle(`Kfz-Zulassung ${city.name} ohne Termin`),
    description: city.description,
    keywords: [
      ...city.keywords,
      `Zulassungsstelle ${city.name} Termin`,
      `Auto zulassen ${city.name} Termin`,
      `Kfz-Zulassung ${city.name} Termin`,
    ],
  };
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ stadt: string }>;
}) {
  const { stadt } = await params;
  const city = getCity(stadt);
  if (!city) notFound();
  const stelle = getZulassungsstelle(city.slug);
  // Das Kennzeichenkürzel steht groß auf der Karte; „AC – die StädteRegion …“ liefert nur AC.
  const kuerzel = city.facts.find((f) => f.label === "Kennzeichen-Kürzel")?.value.match(/^[A-ZÄÖÜ]{1,3}\b/)?.[0];

  const services = cityServices.map((s) => getService(s)).filter((s) => s !== undefined);
  const guides = cityGuides.map((g) => getGuide(g)).filter((g) => g !== undefined);
  const otherCities = cities.filter((c) => c.slug !== city.slug);

  const pageUrl = `${site.url}/kfz-zulassung/${city.slug}/`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: `Kfz-Zulassung ${city.name}`,
    serviceType: "Kfz-Zulassungsservice",
    description: city.description,
    url: pageUrl,
    areaServed: { "@type": "City", name: city.name },
    provider: { "@id": ORG_ID },
    offers: {
      "@type": "Offer",
      price: schemaPrice(PRICES.zulassung),
      priceCurrency: "EUR",
      ...offerGueltigkeit(),
      description:
        `Je Zulassungsvorgang inkl. amtlicher Gebühren und Versand; neue Kennzeichenschilder zzgl. ${P.kennzeichen} pro Paar`,
    },
  };

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: city.faq.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };

  return (
    <>
      <div className="container-page mitkarte" data-karte="vorn">
        <header className="seitenkopf">
          <Breadcrumbs
            items={[
              { name: "Kfz-Zulassung", href: "/kfz-zulassung/" },
              { name: city.name },
            ]}
          />
          <h1 className="mt-6 max-w-3xl h-seite text-navy">
            <span className="whitespace-nowrap">Kfz-Zulassung</span> {city.inName} – ohne Termin, ohne Anstehen
          </h1>
          {/* Kurze, für sich verständliche Antwort: zitierfähig für Suchmaschinen und KI-Assistenten. */}
          <p className="mt-4 max-w-3xl text-lg text-ink-600">
            Ihr Auto können Sie {city.inName} ohne eigenen Behördentermin zulassen: {site.name} übernimmt den Antrag bei
            der zuständigen Zulassungsbehörde für {P.zulassung} inklusive amtlicher Gebühren und Versand. Fotos der
            Unterlagen und eine Vollmacht genügen für den Start.
          </p>
          <KeineBehoerde className="mt-4" />
        </header>

            <aside className="karte-spalte" aria-label="Auf einen Blick">
              <Auftragskarte kennung={city.slug}>
                <h2 className="karte-ueber">Auf einen Blick</h2>
                <p className="karte-leistung mt-1">{city.name}</p>
                {kuerzel && (
                  <>
                    <p className="karte-zeile mt-4">Kennzeichen-Kürzel</p>
                    <p className="karte-preis mt-2">{kuerzel}</p>
                  </>
                )}
                <dl className="karte-fakten">
                  {city.facts.filter((fact) => fact.value !== kuerzel).map((fact) => (
                    <div key={fact.label}>
                      <dt>{fact.label}</dt>
                      <dd>{fact.value}</dd>
                    </div>
                  ))}
                </dl>
                {/* Der Besucher wählt hier schon die Leistung: Der Auftrag beginnt dann gleich bei den Angaben. */}
                <p className="karte-zeile mt-5">Was möchten Sie erledigen?</p>
                <div className="mt-2.5 grid gap-2.5">
                  {STADT_LEISTUNGEN.map(([slug, text], i) => (
                    <TrackedLink
                      key={slug}
                      href={`/auftrag/?leistung=${slug}`}
                      event="cta_click"
                      props={{ position: "stadt_karte", service: slug }}
                      className={`btn btn-block ${i === 0 ? "btn-primary btn-lg" : "btn-secondary"}`}
                    >
                      {text}
                    </TrackedLink>
                  ))}
                </div>
                <Link href="/auftrag/" className="link mt-3.5 inline-block text-[0.9375rem] font-semibold">
                  Andere Leistung wählen
                </Link>
              </Auftragskarte>
            </aside>

        <div className="mitkarte-inhalt space-y-10">
            <BehoerdenHinweis amtlich="zulassung" className="max-w-3xl" />

            <div className="max-w-3xl space-y-4">
              {city.intro.map((para) => (
                <Reveal key={para.slice(0, 40)}>
                  <p className="leading-relaxed text-ink-700">{para}</p>
                </Reveal>
              ))}
            </div>

              {stelle && (
                <div className="kachel max-w-3xl">
                  <p className="font-semibold">Zuständige Behörde vor Ort</p>
                  <Link href={`/zulassungsstelle/${stelle.slug}/`} className="link mt-1 inline-block font-semibold">
                    Zulassungsstelle {stelle.stadt}: Adresse &amp; Zuständigkeit
                  </Link>
                  {stelle.kuerzel.length > 0 && (
                    <p className="mt-3 flex flex-wrap gap-1.5">
                      {stelle.kuerzel.map((k) => (
                        <Link
                          key={k.code}
                          href={`/kennzeichen/${kennzeichenSlug(k.code)}/`}
                          className="rounded border-2 border-ink-900 bg-white px-2 font-display text-sm font-bold text-ink-900 hover:border-brand-700"
                        >
                          {k.code}
                        </Link>
                      ))}
                    </p>
                  )}
                </div>
              )}

            <Reveal>
              <section className="kasten">
                <h2 className="flex items-start gap-3 font-display text-2xl font-bold text-ink-900">
                  <CalendarX2 className="mt-1 h-6 w-6 shrink-0 text-brand-700" aria-hidden />
                  Keinen Termin bei der Zulassungsstelle {city.inName} bekommen?
                </h2>
                <p className="mt-3 leading-relaxed text-ink-700">
                  Die gute Nachricht: <strong>Bei uns brauchen Sie keinen.</strong>{" "}
                  Ihr Vorgang startet nach Ihrer Beauftragung, den Behördenteil
                  übernehmen wir.
                </p>
                <ul className="mt-4 space-y-2.5">
                  {[
                    "Sofort-Start statt Terminsuche – beauftragen Sie jetzt, wir legen los",
                    "Kein Personalausweis mit Online-Funktion (eID) nötig",
                    `Bearbeitung meist ${ZEIT.zulassung} ${ZEIT.bezug}, ${ZEIT.versand}`,
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3 text-ink-700">
                      <Haken className="mt-0.5 h-5 w-5" />
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                  <Link
                    href="/auftrag/"
                    className="btn-band inline-flex items-center gap-2 rounded-control bg-brand-600 px-5 py-3 font-display font-semibold text-white transition-colors duration-200 hover:bg-brand-700"
                  >
                    Jetzt ohne Termin starten
                  </Link>
                  <Link
                    href="/ratgeber/kein-termin-zulassungsstelle/"
                    className="link inline-flex min-h-11 items-center"
                  >
                    Alle Optionen ohne Termin im Überblick
                  </Link>
                </div>
              </section>
            </Reveal>

            <Reveal>
              <div>
                <h2 className="font-display text-2xl font-bold text-ink-900">
                  Diese Vorgänge übernehmen wir {city.inName}
                </h2>
                <ul className="mt-5 flex flex-wrap gap-3">
                  {services.map((service) => (
                    <li key={service.slug}>
                      <Link
                        href={`/leistungen/${service.slug}/`}
                        className="chip text-sm"
                      >
                        {service.shortName ?? service.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            <Reveal>
              <div>
                <h2 className="font-display text-2xl font-bold text-ink-900">
                  Häufige Fragen – {city.name}
                </h2>
                <div className="mt-5">
                  <FaqAccordion items={city.faq} />
                </div>
              </div>
            </Reveal>

            <Reveal>
              <div>
                <h2 className="font-display text-2xl font-bold text-ink-900">
                  Passende Ratgeber-Artikel
                </h2>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {guides.map((guide) => (
                    <li key={guide.slug}>
                      <Link
                        href={`/ratgeber/${guide.slug}/`}
                        className="karte-link group flex h-full flex-col kachel"
                      >
                        <span className="font-display font-semibold text-ink-900 group-hover:text-brand-800">
                          {guide.title}
                        </span>
                        <span className="mt-2 flex items-center gap-1 text-sm font-medium text-brand-700">
                          Artikel lesen
                          <ArrowRight className="karte-pfeil h-4 w-4" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
        </div>
      </div>

      <section className="bg-ink-50 py-12">
        <div className="container-page">
          <h2 className="font-display text-xl font-bold text-ink-900">Weitere Städte</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {otherCities.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/kfz-zulassung/${c.slug}/`}
                  className="chip text-sm"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CTASection />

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
