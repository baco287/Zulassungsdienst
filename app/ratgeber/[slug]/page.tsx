import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ArrowRight } from "lucide-react";
import Auftragskarte from "@/components/ui/Auftragskarte";
import Streichpreis from "@/components/ui/Streichpreis";
import { markenBetrag, streichpreisText } from "@/lib/pricing";
import Titel from "@/components/ui/Titel";
import Breadcrumbs from "@/components/Breadcrumbs";
import CTASection from "@/components/CTASection";
import ContentSections, { SourceList, TableOfContents } from "@/components/ContentSections";
import FaqAccordion from "@/components/FaqAccordion";
import Reveal from "@/components/Reveal";
import SecurityCodeGuide from "@/components/SecurityCodeGuide";
import { getGuide, guides } from "@/lib/ratgeber";
import { getService } from "@/lib/services";
import { site } from "@/lib/site";
import { fitTitle } from "@/lib/seo";

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return {};
  return {
    title: fitTitle(guide.title),
    description: guide.description,
    keywords: guide.keywords,
    openGraph: {
      type: "article",
      locale: site.locale,
      siteName: site.name,
      url: `/ratgeber/${guide.slug}/`,
      title: guide.title,
      description: guide.description,
      publishedTime: guide.datePublished,
      modifiedTime: guide.dateModified,
    },
  };
}

const dateFormat = new Intl.DateTimeFormat("de-DE", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default async function GuidePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();

  const relatedServices = guide.relatedServices
    .map((s) => getService(s))
    .filter((s) => s !== undefined);
  const hauptleistung = relatedServices[0];
  const relatedGuides = guide.relatedGuides
    .map((g) => getGuide(g))
    .filter((g) => g !== undefined);

  const pageUrl = `${site.url}/ratgeber/${guide.slug}/`;

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: guide.datePublished,
    dateModified: guide.dateModified,
    inLanguage: "de",
    mainEntityOfPage: pageUrl,
    // OG-Bild aus ./opengraph-image.tsx (1200×630); og:image trägt zusätzlich einen Build-Hash, die Datei liegt ohne Hash unter derselben Adresse
    image: [`${pageUrl}opengraph-image`],
    author: {
      "@type": "Person",
      name: site.company.responsible,
      jobTitle: "Inhaber",
      worksFor: { "@type": "Organization", name: site.name, url: site.url },
    },
    publisher: { "@type": "Organization", name: site.name, url: site.url },
  };

  const faqJsonLd = guide.faq.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: guide.faq.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      }
    : null;

  return (
    <>
      <article className="container-page mitkarte" data-karte="hinten">
        <header className="seitenkopf">
          <Breadcrumbs
            items={[{ name: "Ratgeber", href: "/ratgeber/" }, { name: guide.title }]}
          />
          <h1 className="mt-6 h-seite text-navy">
            <Titel text={guide.title} />
          </h1>
          <p className="mt-4 text-lg text-ink-600">{guide.description}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-500">
            <span className="flex items-center gap-2">
              <span
                className="flex h-8 w-8 items-center justify-center font-display text-lg font-bold text-brand-600"
                aria-hidden
              >
                {site.company.responsible
                  .split(" ")
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join("")}
              </span>
              <span>
                Von <strong className="text-ink-700">{site.company.responsible}</strong>, Inhaber von{" "}
                <Titel text={site.name} />
              </span>
            </span>
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-brand-700" aria-hidden />
              <span>
                Aktualisiert am{" "}
                <time dateTime={guide.dateModified}>{dateFormat.format(new Date(guide.dateModified))}</time>
              </span>
            </span>
          </div>
        </header>

        <div className="mitkarte-inhalt space-y-10">
          {guide.summary && (
            <section aria-labelledby="kurz-gesagt" className="kasten">
              <h2 id="kurz-gesagt" className="font-display text-xl font-bold text-ink-900">
                Kurz gesagt
              </h2>
              <p className="mt-2 leading-relaxed text-ink-700">{guide.summary}</p>
            </section>
          )}

          <TableOfContents sections={guide.sections} />

          <ContentSections sections={guide.sections} />

          {guide.slug === "i-kfz-online-zulassung" && (
            <Reveal>
              <section>
                <SecurityCodeGuide variant="zulassung" />
              </section>
            </Reveal>
          )}

          <SourceList sources={guide.sources} />

          {guide.faq.length > 0 && (
            <Reveal>
              <section>
                <h2 className="font-display text-2xl font-bold text-ink-900">
                  Häufige Fragen
                </h2>
                <div className="mt-5">
                  <FaqAccordion items={guide.faq} />
                </div>
              </section>
            </Reveal>
          )}

          {relatedGuides.length > 0 && (
            <Reveal>
              <section>
                <h2 className="font-display text-xl font-bold text-ink-900">
                  Weiterlesen
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {relatedGuides.map((rel) => (
                    <li key={rel.slug}>
                      <Link
                        href={`/ratgeber/${rel.slug}/`}
                        className="karte-link group flex h-full flex-col kachel"
                      >
                        <span className="font-display font-semibold text-ink-900 group-hover:text-brand-800">
                          {rel.title}
                        </span>
                        <span className="mt-2 flex items-center gap-1 text-sm font-medium text-brand-700">
                          Artikel lesen
                          <ArrowRight className="karte-pfeil h-4 w-4" aria-hidden />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            </Reveal>
          )}
        </div>

        {hauptleistung && (
          <aside className="karte-spalte" aria-label="Lieber erledigen lassen?">
            <Auftragskarte kennung={hauptleistung.slug}>
              <p className="karte-ueber font-semibold">Lieber erledigen lassen?</p>
              <p className="karte-leistung mt-1">{hauptleistung.shortName ?? hauptleistung.name}</p>
              {hauptleistung.price.serviceFee !== null && (
                <p className="karte-preis mt-5" data-lang={markenBetrag(hauptleistung.price.serviceFee).length > 5}>
                  {hauptleistung.slug === "wunschkennzeichen" ? "+ " : ""}
                  {markenBetrag(hauptleistung.price.serviceFee)}
                  <Streichpreis betrag={streichpreisText(hauptleistung.slug, true)} />
                </p>
              )}
              <p className="karte-zeile mt-4">
                {hauptleistung.price.note ??
                  "KFZ-Zulassungsprofis übernimmt den kompletten Behördenvorgang für Sie – digital, zum Festpreis und ohne Termin."}
              </p>
              <Link href={`/leistungen/${hauptleistung.slug}/`} className="btn btn-primary btn-lg btn-block mt-5">
                So läuft es ab
              </Link>
              {relatedServices.length > 1 && (
                <>
                  <hr className="karte-linie" />
                  <ul className="flex flex-wrap gap-x-5 gap-y-1">
                    {relatedServices.slice(1).map((service) => (
                      <li key={service.slug}>
                        <Link href={`/leistungen/${service.slug}/`} className="link inline-flex min-h-9 items-center text-[0.9375rem]">
                          {service.shortName ?? service.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Auftragskarte>
          </aside>
        )}
      </article>

      <CTASection />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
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
