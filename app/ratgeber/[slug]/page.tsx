import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, ArrowRight } from "lucide-react";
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
      <section className="seitenkopf">
        <div className="container-page *:max-w-3xl">
          <Breadcrumbs
            items={[{ name: "Ratgeber", href: "/ratgeber/" }, { name: guide.title }]}
          />
          <h1 className="mt-6 h-seite text-navy">
            {guide.title}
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
              Von <strong className="text-ink-700">{site.company.responsible}</strong>, Inhaber
              von {site.name}
            </span>
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-brand-700" aria-hidden />
              Aktualisiert am{" "}
              <time dateTime={guide.dateModified}>
                {dateFormat.format(new Date(guide.dateModified))}
              </time>
            </span>
          </div>
        </div>
      </section>

      <article className="py-14">
        <div className="container-page *:max-w-3xl space-y-10">
          {guide.summary && (
            <section aria-labelledby="kurz-gesagt" className="rounded-2xl border border-brand-200 bg-brand-50/60 p-6">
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

          {relatedServices.length > 0 && (
            <Reveal>
              <section className="rounded-2xl border border-brand-200 bg-brand-50/60 p-6">
                <h2 className="font-display text-xl font-bold text-ink-900">
                  Lieber erledigen lassen?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">
                  KFZ-Zulassungsprofis übernimmt den kompletten Behördenvorgang für Sie –
                  digital, zum Festpreis und ohne Termin.
                </p>
                <ul className="mt-4 flex flex-wrap gap-3">
                  {relatedServices.map((service) => (
                    <li key={service.slug}>
                      <Link
                        href={`/leistungen/${service.slug}/`}
                        className="btn-band flex items-center gap-2 rounded-control bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:bg-brand-700"
                      >
                        {service.shortName ?? service.name}
                      </Link>
                    </li>
                  ))}
                </ul>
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
                        className="karte-link group flex h-full flex-col border-t-2 border-navy pt-4 pb-2"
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
