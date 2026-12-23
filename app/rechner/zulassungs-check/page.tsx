import type { Metadata } from "next";
import Link from "next/link";
import BehoerdenHinweis from "@/components/BehoerdenHinweis";
import Breadcrumbs from "@/components/Breadcrumbs";
import CTASection from "@/components/CTASection";
import FaqAccordion from "@/components/FaqAccordion";
import Reveal from "@/components/Reveal";
import ZulassungsCheck from "@/components/ZulassungsCheck";
import { getLandingPage } from "@/lib/landingpages";
import { euroRange, officialFees, P } from "@/lib/pricing";
import { getGuide } from "@/lib/ratgeber";
import { fitTitle } from "@/lib/seo";
import { site } from "@/lib/site";
import { PREIS_VORAB_SATZ } from "@/lib/payment";
import { vorgaenge } from "@/lib/vorgaenge";
import { CODE_UEBERSICHT, IKFZ_GRENZEN } from "@/lib/zulassungsCheck";

export const metadata: Metadata = {
  title: fitTitle("Zulassungs-Check: Unterlagen & i-Kfz"),
  description:
    "Welcher Vorgang passt, welche Unterlagen brauchen Sie, geht es selbst online über i-Kfz? Der kostenlose Check klärt das in wenigen Fragen – ohne Speicherung.",
  keywords: [
    "Unterlagen Kfz-Zulassung Check",
    "welche Unterlagen Auto anmelden",
    "i-Kfz Voraussetzungen prüfen",
    "Auto selbst online zulassen",
    "Sicherheitscode Fahrzeugbrief",
  ],
};

const checkFaq = [
  {
    question: "Woran erkenne ich, ob meine Fahrzeugpapiere einen Sicherheitscode haben?",
    answer:
      "An einem verdeckten Feld auf dem Dokument. Auf dem Fahrzeugschein steht darauf der Hinweis, es nur für internetbasierte Zulassungsverfahren freizulegen. In der Regel tragen Fahrzeugscheine ab 2015 und Fahrzeugbriefe ab 2018 dieses Feld. Legen Sie den Code erst frei, wenn der Vorgang unmittelbar ansteht – das Freilegen entwertet das Dokument.",
  },
  {
    question: "Ist i-Kfz günstiger als ein Zulassungsdienst?",
    answer: `Ja. Über i-Kfz zahlen Sie selbst nur die amtliche Gebühr für den Onlinevorgang (${euroRange(officialFees.onlineRegistration)}) und gegebenenfalls die Kennzeichenschilder. Bei KFZ-Zulassungsprofis kostet eine Zulassung ${P.zulassung} inklusive amtlicher Gebühren und Versand – dafür stellen wir den Antrag mit Ihrer Vollmacht.`,
  },
  {
    question: "Kann ich ein Firmenfahrzeug über i-Kfz zulassen?",
    answer:
      "Ja, wenn sich der Halter über ein Organisationskonto ausweist, etwa das Unternehmenskonto mit ELSTER-Zertifikat. Ist eine Firma oder eine beruflich selbstständige Person Halter, genügt der private Online-Ausweis dafür nicht (§ 20 Abs. 3 FZV).",
  },
  {
    question: "Speichert der Check meine Angaben?",
    answer:
      "Nein. Der Check läuft vollständig in Ihrem Browser. Ihre Antworten werden weder übertragen noch gespeichert, und Sie laden keine Dokumente hoch.",
  },
  {
    question: "Ist das Ergebnis verbindlich?",
    answer:
      "Nein. Der Check ist eine Orientierung nach den allgemeinen Regeln der Fahrzeug-Zulassungsverordnung. Ob ein Antrag online möglich ist und welche Nachweise nötig sind, entscheidet die zuständige Zulassungsbehörde; einzelne Behörden können weitere Unterlagen verlangen.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: checkFaq.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
};

const appJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Zulassungs-Check",
  url: `${site.url}/rechner/zulassungs-check/`,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Web",
  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  provider: { "@type": "Organization", name: site.name, url: site.url },
  inLanguage: "de",
};

const vorgangLabel = (slug: string) => vorgaenge.find((v) => v.slug === slug)?.label ?? slug;

export default function ZulassungsCheckPage() {
  const codesGuide = getGuide("fahrzeugpapiere-sicherheitscodes");
  const weiter = [
    { href: "/vorlagen/checkliste-zulassung/", title: "Checkliste zum Ausdrucken", text: "Alle Unterlagen inklusive Sonderfällen" },
    codesGuide && {
      href: `/ratgeber/${codesGuide.slug}/`,
      title: codesGuide.title,
      text: "Wo die Codes sitzen und wann Sie sie freilegen",
    },
    ...(["kfz-zulassung-ohne-eid", "ikfz-funktioniert-nicht"] as const).map((slug) => {
      const lp = getLandingPage(slug);
      return lp && { href: `/${lp.slug}/`, title: lp.navTitle, text: lp.h1 };
    }),
    { href: "/rechner/behoerdengang/", title: "Behördengang-Rechner", text: "Was der Schaltertermin wirklich kostet" },
  ].filter((l): l is { href: string; title: string; text: string } => Boolean(l));

  return (
    <>
      <section className="seitenkopf">
        <div className="container-page">
          <Breadcrumbs items={[{ name: "Rechner", href: "/rechner/" }, { name: "Zulassungs-Check" }]} />
          <div className="mt-8 max-w-3xl">
            <h1 className="h-seite text-navy">Zulassungs-Check: Welche Unterlagen brauchen Sie – und geht es online?</h1>
            <p className="mt-4 text-lg text-ink-600">
              Beantworten Sie bis zu sechs kurze Fragen. Der Check zeigt den passenden Vorgang, die Unterlagen für
              genau Ihren Fall und ob Sie ihn voraussichtlich selbst über das i-Kfz-Portal Ihrer Zulassungsbehörde
              erledigen können. Alles läuft in Ihrem Browser – ohne Anmeldung, ohne Speicherung, ohne Upload.
            </p>
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="container-page *:max-w-3xl">
          <noscript>
            <p className="mb-6 rounded-lg border border-hinweis-300 bg-hinweis-50 p-4 text-[0.9375rem] leading-relaxed text-hinweis-900">
              Für den interaktiven Check braucht Ihr Browser JavaScript. Worauf es ankommt, lesen Sie unten auf
              dieser Seite; alle Unterlagen stehen in der{" "}
              <Link href="/vorlagen/checkliste-zulassung/" className="font-semibold underline underline-offset-2">
                Checkliste zum Ausdrucken
              </Link>
              .
            </p>
          </noscript>

          <Reveal>
            <ZulassungsCheck />
          </Reveal>

          <Reveal>
            <div className="mt-12">
              <h2 className="font-display text-2xl font-bold text-ink-900">Worauf der Check achtet</h2>
              <p className="mt-4 leading-relaxed text-ink-700">
                Zuerst ordnet der Check Ihre Situation einem der sechs Zulassungsvorgänge zu – davon hängen
                Unterlagen, Kosten und der mögliche Weg ab:
              </p>
              <ul className="mt-4 space-y-2 text-ink-700">
                {vorgaenge.map((v) => (
                  <li key={v.slug} className="leading-relaxed">
                    <Link href={`/leistungen/${v.slug}/`} className="link font-semibold">
                      {v.label}
                    </Link>
                    : {v.description}
                  </li>
                ))}
              </ul>
              <p className="mt-6 leading-relaxed text-ink-700">
                Für die Online-Zulassung über i-Kfz prüft der Check dann drei Voraussetzungen. Erstens die{" "}
                <strong>Identifizierung</strong>: Privatpersonen weisen sich mit dem Online-Ausweis aus – Personalausweis,
                eID-Karte oder elektronischer Aufenthaltstitel mit aktiver Online-Funktion und sechsstelliger PIN – oder
                mit der BundID mit ELSTER-Zertifikat. Ist eine Firma oder eine beruflich selbstständige Person Halter,
                braucht es ein Organisationskonto (§ 20 Abs. 3 FZV). Für die Abmeldung entfällt die Identifizierung,
                wenn die Sicherheitscodes eingegeben werden (§ 24 Abs. 4 FZV).
              </p>
              <p className="mt-4 leading-relaxed text-ink-700">
                Zweitens die <strong>Sicherheitscodes</strong> der Fahrzeugpapiere: Mit ihnen weisen Sie im Portal nach,
                dass Sie die Papiere besitzen (§ 21 FZV). In der Regel tragen Fahrzeugscheine ab 2015 und Fahrzeugbriefe
                ab 2018 ein verdecktes Codefeld. Welche Codes ein Online-Antrag verlangt, hängt vom Vorgang ab:
              </p>
              <div className="mt-4 overflow-x-auto" tabIndex={0} role="region" aria-label="Sicherheitscodes und Identifizierung je Vorgang">
                <table className="w-full border-collapse text-left text-sm">
                  <caption className="sr-only">Sicherheitscodes und Identifizierung je Vorgang bei i-Kfz</caption>
                  <thead>
                    <tr className="border-b border-ink-300">
                      <th scope="col" className="py-2 pr-4 font-display font-semibold text-ink-900">Vorgang (online)</th>
                      <th scope="col" className="py-2 pr-4 font-display font-semibold text-ink-900">Benötigte Codes</th>
                      <th scope="col" className="py-2 font-display font-semibold text-ink-900">Online ausweisen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {CODE_UEBERSICHT.map((z) => (
                      <tr key={z.vorgang} className="border-b border-ink-200 align-top">
                        <th scope="row" className="py-2.5 pr-4 font-semibold text-ink-900">{vorgangLabel(z.vorgang)}</th>
                        <td className="py-2.5 pr-4 text-ink-700">{z.codes}</td>
                        <td className="py-2.5 text-ink-700">{z.ausweisen}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-6 leading-relaxed text-ink-700">
                Drittens die <strong>Bezahlung</strong>: Die amtliche Gebühr zahlen Sie vor dem Absenden über das
                Bezahlverfahren der Behörde; die Zahlungsarten legt jede Behörde selbst fest. {IKFZ_GRENZEN}
              </p>
            </div>
          </Reveal>

          <Reveal>
            <div className="mt-12">
              <h2 className="font-display text-2xl font-bold text-ink-900">Selbst online oder über einen Zulassungsdienst?</h2>
              <p className="mt-4 leading-relaxed text-ink-700">
                Ehrlich gesagt: Erfüllen Sie alle Voraussetzungen, ist i-Kfz in der Regel der günstigere Weg. Sie zahlen
                nur die amtliche Gebühr für den Onlinevorgang, je nach Behörde und Vorgang{" "}
                {euroRange(officialFees.onlineRegistration)}, bei der Abmeldung{" "}
                {euroRange(officialFees.deregistrationOnline)}. Den Antrag stellen Sie im Portal Ihrer
                Zulassungsbehörde; nicht jede Behörde bietet i-Kfz an. Die zuständige Behörde finden Sie über unsere{" "}
                <Link href="/zulassungsstelle/" className="link font-semibold">
                  Übersicht der Zulassungsstellen
                </Link>
                .
              </p>
              <p className="mt-4 leading-relaxed text-ink-700">
                Fehlt eine Voraussetzung oder möchten Sie den Vorgang abgeben, stellen wir den Antrag mit Ihrer Vollmacht
                bei der zuständigen Behörde. Bei KFZ-Zulassungsprofis kostet eine Zulassung {P.zulassung}, die
                Adressänderung {P.adressaenderung} und die Abmeldung {P.abmeldung} – jeweils inklusive amtlicher
                Gebühren. {PREIS_VORAB_SATZ}
              </p>
              <BehoerdenHinweis className="mt-6" />
            </div>
          </Reveal>

          <Reveal>
            <div className="mt-12">
              <h2 className="font-display text-2xl font-bold text-ink-900">Häufige Fragen</h2>
              <div className="mt-5">
                <FaqAccordion items={checkFaq} />
              </div>
            </div>
          </Reveal>

          <Reveal>
            <div className="mt-12">
              <h2 className="font-display text-2xl font-bold text-ink-900">Auch hilfreich</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {weiter.map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="group flex flex-col rounded-xl border border-ink-200 bg-white p-4 transition-colors duration-200 hover:border-brand-300 hover:bg-brand-50/50"
                  >
                    <span className="font-display font-semibold text-ink-900 group-hover:text-brand-800">{l.title}</span>
                    <span className="mt-1 text-sm text-ink-600">{l.text}</span>
                  </Link>
                ))}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      <CTASection />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
    </>
  );
}
