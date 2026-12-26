import Titel from "@/components/ui/Titel";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Clock,
  Info,
  ArrowRight,
} from "lucide-react";
import BehoerdenHinweis, { KeineBehoerde, amtlicherWegFuer } from "@/components/BehoerdenHinweis";
import ContentSections from "@/components/ContentSections";
import Breadcrumbs from "@/components/Breadcrumbs";
import FaqAccordion from "@/components/FaqAccordion";
import Reveal from "@/components/Reveal";
import PapiereErkennen from "@/components/PapiereErkennen";
import SecurityCodeGuide from "@/components/SecurityCodeGuide";
import { PAPIERE_JE_VORGANG } from "@/lib/papiere";
import { getService, services } from "@/lib/services";
import { getServiceContent } from "@/lib/serviceContent";
import { getGuide } from "@/lib/ratgeber";
import { euro, euroRange, leistungsPreis, markenBetrag, P, priceDisclaimer, plateFee, streichpreisText } from "@/lib/pricing";
import Streichpreis from "@/components/ui/Streichpreis";
import { AktionHinweis } from "@/components/AktionHinweis";
import { site, whatsAppLink } from "@/lib/site";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { getCatalogEntry, serviceJsonLd as serviceJsonLd_ } from "@/lib/catalog";
import KennzeichenHinweis from "@/components/KennzeichenHinweis";
import TrackedLink from "@/components/TrackedLink";
import TrackView from "@/components/TrackView";
import Auftragskarte from "@/components/ui/Auftragskarte";
import Haken from "@/components/ui/Haken";
import { fitTitle } from "@/lib/seo";

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) return {};
  const content = getServiceContent(slug);
  return {
    title: service.metaTitle
      ? fitTitle(service.metaTitle)
      : `${service.shortName ?? service.name} online beauftragen`,
    description: service.metaDescription ?? service.teaser,
    keywords: content?.keywords,
  };
}

export default async function ServiceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();

  const p = service.price;
  const eintrag = getCatalogEntry(service.slug);
  // Inhalt der Karte neben dem Text: Preis groß, darunter nur Zeilen, die für diese Leistung gelten (config/preise.json).
  const markenPreis =
    p.serviceFee === null
      ? ""
      : `${service.slug === "wunschkennzeichen" ? "+" : p.inclusive ? "" : "ab\u202f"}${markenBetrag(p.serviceFee)}`;
  const cfgPreis = leistungsPreis(service.slug);
  const markenZeilen: [string, string][] = [];
  if (service.slug === "wunschkennzeichen") {
    markenZeilen.push(["Amtliche Gebühr", "inklusive"], ["Kennzeichenschilder", `zzgl. ${euro(plateFee)}`], ["Zulassungsvorgang", `zzgl. ${P.zulassung}`]);
  } else if (p.inclusive && cfgPreis) {
    if (cfgPreis.enthaeltAmtlicheGebuehren) markenZeilen.push(["Amtliche Gebühren", "inklusive"]);
    markenZeilen.push(["Versand der Dokumente", cfgPreis.enthaeltVersand ? "inklusive" : "entfällt (digital)"]);
    if (cfgPreis.schilderMoeglich) markenZeilen.push(["Schilder auf Wunsch", `zzgl. ${euro(plateFee)}`]);
  } else {
    if (p.officialFeeRange) markenZeilen.push(["Amtliche Gebühren", euroRange(p.officialFeeRange)]);
    if (p.plateCostRange) markenZeilen.push(["Kennzeichen (Paar)", euroRange(p.plateCostRange)]);
  }
  const content = getServiceContent(slug);
  const relatedServices =
    content?.related.map((s) => getService(s)).filter((s) => s !== undefined) ?? [];
  const relatedGuides =
    content?.guides.map((g) => getGuide(g)).filter((g) => g !== undefined) ?? [];

  const pageUrl = `${site.url}/leistungen/${service.slug}/`;

  const serviceJsonLd = serviceJsonLd_(eintrag!, { url: pageUrl });

  const faqJsonLd = content?.faq.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: content.faq.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      }
    : null;

  return (
    <>
      <div className="container-page mitkarte" data-karte="vorn">
        <header className="seitenkopf">
          <Breadcrumbs
            items={[
              { name: "Leistungen", href: "/leistungen/" },
              { name: service.shortName ?? service.name },
            ]}
          />
          <h1 className="mt-6 h-seite text-navy">
            <Titel text={service.h1 ?? service.name} />
          </h1>
          <p className="mt-4 max-w-[34em] text-lg leading-relaxed text-ink-600">{service.teaser}</p>
          <KeineBehoerde className="mt-3" />
        </header>

            <aside className="karte-spalte" aria-label="Preis und Auftrag">
              <Auftragskarte kennung={service.slug}>
                <TrackView event="price_box_view" props={{ service: service.slug, position: "leistungsseite" }}>
                  <h2 className="karte-ueber">
                    {service.slug === "wunschkennzeichen" ? "Zusatzleistung" : p.inclusive ? "Komplettpreis" : "Preisstruktur"}
                  </h2>
                  <p className="karte-leistung mt-1">{service.shortName ?? service.name}</p>
                  {p.serviceFee !== null ? (
                    <p className="karte-preis mt-5" data-lang={markenPreis.length > 5}>
                      {markenPreis}
                      <Streichpreis betrag={streichpreisText(service.slug, true)} />
                    </p>
                  ) : (
                    <p className="karte-leistung mt-4">auf Anfrage</p>
                  )}
                  <p className="karte-zeile mt-4">
                    {p.note ?? (p.inclusive ? "Festpreis KFZ-Zulassungsprofis" : "Servicepreis KFZ-Zulassungsprofis")}
                  </p>
                  {markenZeilen.length > 0 && (
                    <>
                      <hr className="karte-linie" />
                      <dl className="karte-liste">
                        {markenZeilen.map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </>
                  )}
                  {!p.verified && (
                    <p className="mt-4 text-[0.875rem] leading-snug">
                      Unverbindliche Orientierung – verbindliche Festpreis-Bestätigung vor Beauftragung.
                    </p>
                  )}
                  <div className="mt-5 grid gap-3.5">
                    <TrackedLink
                      href={`/auftrag/?leistung=${service.slug}`}
                      event="cta_click"
                      props={{ position: "leistung_hero", service: service.slug }}
                      className="btn btn-primary btn-lg btn-block"
                    >
                      Auftrag starten
                    </TrackedLink>
                    <a
                      href={whatsAppLink(`Hallo KFZ-Zulassungsprofis, ich interessiere mich für: ${service.name}.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-secondary btn-block"
                    >
                      <WhatsAppIcon className="h-5 w-5" color="brand" />
                      Frage per WhatsApp
                    </a>
                  </div>
                  <AktionHinweis slug={service.slug} flaeche="karte" kompakt className="mt-4" />
                </TrackView>
              </Auftragskarte>
            </aside>

        <div className="mitkarte-inhalt space-y-10">
            <BehoerdenHinweis amtlich={amtlicherWegFuer(service.slug)} />

            <Reveal>
              <div>
                <h2 className="font-display text-2xl font-bold text-ink-900">So läuft es ab</h2>
                <p className="mt-4 leading-relaxed text-ink-700">{service.description}</p>
                <p className="mt-4 flex items-center gap-2 text-sm text-ink-600">
                  <Clock className="h-4 w-4 text-ink-600" aria-hidden />
                  Typische Dauer: <strong>{service.duration}</strong>
                </p>
                {eintrag?.kennzeichen.moeglich && (
                  <KennzeichenHinweis
                    className="mt-6"
                    vorhanden={
                      ["neuzulassung", "wiederzulassung"].includes(service.slug)
                        ? "Haben Sie schon passende Schilder, bringen Sie sie nach der Zulassung an und fahren sofort los."
                        : undefined
                    }
                  />
                )}
                <p className="mt-5 text-[0.875rem] leading-relaxed text-ink-600">{priceDisclaimer}</p>
              </div>
            </Reveal>

            <Reveal>
              <div>
                <h2 className="font-display text-2xl font-bold text-ink-900">
                  Dokumenten-Checkliste
                </h2>
                <ul className="mt-5 space-y-3">
                  {service.checklist.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-ink-700">
                      <Haken className="mt-0.5 h-5 w-5" />
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-4 flex items-start gap-2 rounded-xl bg-ink-50 p-4 text-sm text-ink-600">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-ink-600" aria-hidden />
                  Fotos oder Scans genügen für den Start. Originale werden nur benötigt,
                  wenn die Behörde sie verlangt – wir sagen Ihnen rechtzeitig Bescheid.
                </p>
              </div>
            </Reveal>

            {service.slug in PAPIERE_JE_VORGANG && (
              <Reveal>
                <PapiereErkennen vorgang={service.slug} />
              </Reveal>
            )}

            {content && <ContentSections sections={content.sections} />}

            {service.slug === "abmeldung" && (
              <Reveal>
                <SecurityCodeGuide variant="abmeldung" />
              </Reveal>
            )}

            {content?.whatsapp && (
              <Reveal>
                <section
                  id="per-whatsapp"
                  className="scroll-mt-24 kasten"
                >
                  <h2 className="flex items-center gap-3 font-display text-2xl font-bold text-ink-900">
                    <WhatsAppIcon className="h-6 w-6 shrink-0 text-brand-700" />
                    {content.whatsapp.heading}
                  </h2>
                  {content.whatsapp.paragraphs.map((para) => (
                    <p key={para.slice(0, 60)} className="mt-4 leading-relaxed text-ink-700">
                      {para}
                    </p>
                  ))}
                  <ol className="mt-5 space-y-2.5">
                    {content.whatsapp.steps.map((step, i) => (
                      <li key={step} className="flex items-start gap-3 text-ink-700">
                        <span className="nummer">
                          {i + 1}
                        </span>
                        {step}
                      </li>
                    ))}
                  </ol>
                  <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                    <TrackedLink
                      href={whatsAppLink(content.whatsapp.message)}
                      event="whatsapp_click"
                      props={{ position: "leistung_whatsapp", service: service.slug }}
                      className="btn-band inline-flex min-h-[52px] items-center justify-center gap-2 rounded-control bg-brand-600 px-6 font-display text-lg font-bold text-white transition-colors duration-150 hover:bg-brand-700"
                    >
                      <WhatsAppIcon className="h-5 w-5" />
                      {content.whatsapp.buttonLabel}
                    </TrackedLink>
                    <Link
                      href="/zulassung-per-whatsapp/"
                      className="text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                    >
                      So funktioniert der Auftrag per WhatsApp
                    </Link>
                  </div>
                </section>
              </Reveal>
            )}

            {content?.ctaLink && (
              <Reveal>
                <div className="kasten">
                  <p className="leading-relaxed text-ink-700">{content.ctaLink.text}</p>
                  <Link
                    href={content.ctaLink.href}
                    className="btn-band mt-4 inline-flex items-center gap-2 rounded-control bg-brand-600 px-5 py-3 font-display font-semibold text-white transition-colors duration-200 hover:bg-brand-700"
                  >
                    {content.ctaLink.label}
                  </Link>
                </div>
              </Reveal>
            )}

            {content && content.faq.length > 0 && (
              <Reveal>
                <div>
                  <h2 className="font-display text-2xl font-bold text-ink-900">
                    Häufige Fragen – {service.shortName ?? service.name}
                  </h2>
                  <div className="mt-5">
                    <FaqAccordion items={content.faq} />
                  </div>
                </div>
              </Reveal>
            )}

            {relatedGuides.length > 0 && (
              <Reveal>
                <div>
                  <h2 className="font-display text-2xl font-bold text-ink-900">
                    Passende Ratgeber-Artikel
                  </h2>
                  <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                    {relatedGuides.map((guide) => (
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
            )}

            {relatedServices.length > 0 && (
              <Reveal>
                <div>
                  <h2 className="font-display text-2xl font-bold text-ink-900">
                    Verwandte Leistungen
                  </h2>
                  <ul className="mt-5 flex flex-wrap gap-3">
                    {relatedServices.map((rel) => (
                      <li key={rel.slug}>
                        <Link
                          href={`/leistungen/${rel.slug}/`}
                          className="chip text-sm"
                        >
                          {rel.shortName ?? rel.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </Reveal>
            )}
        </div>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }}
      />
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
        />
      )}
    </>
  );
}
