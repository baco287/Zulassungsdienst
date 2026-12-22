import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import CTASection from "@/components/CTASection";
import FaqAccordion from "@/components/FaqAccordion";
import KennzeichenHinweis from "@/components/KennzeichenHinweis";
import TrackedLink from "@/components/TrackedLink";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import FeiertagsKalender from "@/components/feiertage/FeiertagsKalender";
import { SonderzeitVorbei } from "@/components/feiertage/Sonderzeit";
import JetztStatus from "@/components/rund-um-die-uhr/JetztStatus";
import Haken from "@/components/ui/Haken";
import Preistafel from "@/components/ui/Preistafel";
import SectionHeading from "@/components/ui/SectionHeading";
import { ZEIT } from "@/lib/betrieb";
import { ORG_ID, WEBSITE_ID } from "@/lib/catalog";
import { STRIPE_ENABLED } from "@/lib/payment";
import { priceDisclaimer } from "@/lib/pricing";
import { fitTitle } from "@/lib/seo";
import { SERVICEZEITEN_TEXT, SONDERZEIT, sonderzeitPhase } from "@/lib/servicezeit";
import { site, whatsAppLink } from "@/lib/site";

/**
 * Landingpage „Über die Feiertage rund um die Uhr“ (Auftrag des Betreibers, 22.12.2026).
 *
 * Zeitraum und Aussage kommen aus config/betrieb.json (sonderzeiten.feiertage, Betreiberangabe
 * vom 22.12.2026): Das Team bearbeitet Aufträge in dieser Zeit rund um die Uhr. Grenze der Aussage:
 * Über den Antrag entscheidet die Zulassungsbehörde. Entscheidet ihr Online-Verfahren automatisch,
 * kann das auch an einem Feiertag klappen; prüft sie von Hand, geht es an ihrem nächsten
 * Arbeitstag weiter. Keine Zusage „sofort zugelassen“.
 *
 * Preise stehen nicht im Text, nur in der Preistafel (config/preise.json): Der Kennenlernrabatt
 * endet mitten im Zeitraum (31.12.2026).
 *
 * Nach dem letzten Tag: Im Browser erscheint von selbst der Hinweis „beendet“, der Status zeigt
 * wieder die Servicezeiten. Der nächste Deploy nimmt die Seite aus Sitemap und Index (noindex).
 */

if (!SONDERZEIT) {
  throw new Error("app/kfz-zulassung-feiertage: In config/betrieb.json ist keine Sonderzeit eingetragen. Seite entfernen oder Sonderzeit eintragen.");
}
const S = SONDERZEIT;

const PFAD = "/kfz-zulassung-feiertage/";
const GEPRUEFT = "2026-12-22";
/** Stand beim Bauen der Seite. Danach rechnen Status, Kalender und Hinweis im Browser weiter. */
const PHASE = sonderzeitPhase(new Date());
const VORBEI = PHASE === "vorbei";
const STUNDEN = S.tage.length * 24;

const titel = `Kfz-Zulassung über die Feiertage: bis ${S.bisText} rund um die Uhr`;
const beschreibung = `Auto zwischen den Jahren anmelden, ummelden oder abmelden: Vom ${S.vonText} bis ${S.bisText} bearbeiten wir Aufträge 24/7, auch an Heiligabend, Silvester und Neujahr. Online, ohne Behördentermin.`;

export const metadata: Metadata = {
  title: fitTitle(titel),
  description: beschreibung,
  keywords: [
    "Kfz-Zulassung Feiertage",
    "Auto anmelden zwischen den Jahren",
    "Zulassungsstelle zwischen den Jahren geschlossen",
    "Auto anmelden Weihnachten",
    "Auto anmelden Silvester",
    "Kfz-Zulassung Neujahr",
  ],
  alternates: { canonical: PFAD },
  ...(VORBEI ? { robots: { index: false, follow: true } } : {}),
  openGraph: {
    type: "website",
    locale: site.locale,
    siteName: site.name,
    url: PFAD,
    title: titel,
    description: beschreibung,
  },
};

const whatsApp = whatsAppLink("Hallo KFZ-Zulassungsprofis, ich möchte mein Fahrzeug über die Feiertage zulassen, ummelden oder abmelden.");

const beiUns = [
  {
    title: "Auftrag erteilen",
    text: `Leistung wählen, Angaben eintragen, absenden. Das dauert ${ZEIT.auftrag}, auch um Mitternacht.`,
  },
  {
    title: "Unterlagen schicken",
    text: "Handyfotos über die Upload-Seite oder per WhatsApp, gleich nach der Bestellung oder später.",
  },
  {
    title: "Prüfung durch unser Team",
    text: "Wir sehen uns Ihre Unterlagen an und fragen nach, wenn etwas fehlt oder nicht lesbar ist.",
  },
  {
    title: "Einreichung bei der Behörde",
    text: "Mit Ihrer Vollmacht reichen wir den Antrag online bei der zuständigen Zulassungsbehörde ein.",
  },
];

const schritte = [
  {
    title: "Beauftragen, wann es passt",
    text: STRIPE_ENABLED
      ? "Den Festpreis sehen Sie vor der Bestellung und bezahlen online. Zuschläge für Nacht oder Feiertag gibt es nicht."
      : "Den Festpreis sehen Sie vorab auf der Website. Zuschläge für Nacht oder Feiertag gibt es nicht.",
  },
  {
    title: "Unterlagen schicken",
    text: "Fotos vom Handy genügen. Laden Sie sie hoch oder schicken Sie sie per WhatsApp, auch an Heiligabend oder nachts um drei.",
  },
  {
    title: "Wir prüfen und reichen ein",
    text: `Auch an den Feiertagen. Ist alles vollständig und lesbar und die Zahlung eingegangen, dauert die Bearbeitung meist ${ZEIT.zulassung}. Prüft die Behörde von Hand, dauert es länger. Für eine Zulassung bestätigen Sie vorher einmalig digital Ihre Identität für die Vollmacht.`,
  },
  {
    title: "Sie bekommen das Ergebnis",
    text: `Die Abmeldebestätigung kommt digital. Papiere und bestellte Kennzeichenschilder schicken wir per Post, meist in ${ZEIT.kennzeichenDativ}. Feiertage zählen dabei nicht als Werktage.`,
  },
];

const faq = [
  {
    question: "Bearbeitet ihr wirklich auch an Heiligabend, Silvester und Neujahr?",
    answer: `Ja. Vom ${S.vonLang} bis einschließlich ${S.bisLang} bearbeitet unser Team Aufträge rund um die Uhr, auch nachts, am Wochenende und an allen Feiertagen. Ab ${S.danach} gelten wieder unsere Servicezeiten (${SERVICEZEITEN_TEXT}).`,
  },
  {
    question: "Ist mein Auto dann auch an einem Feiertag zugelassen?",
    answer:
      "Das kann klappen, versprechen können wir es nicht. Über jeden Antrag entscheidet die zuständige Zulassungsbehörde. Wir reichen Ihren Antrag auch an Feiertagen online ein. Entscheidet das Online-Verfahren der Behörde automatisch, kann Ihr Fahrzeug noch am selben Tag zugelassen sein. Prüft die Behörde von Hand, geht es an ihrem nächsten Arbeitstag weiter.",
  },
  {
    question: "Meine Zulassungsstelle hat zwischen den Jahren geschlossen. Geht es trotzdem?",
    answer:
      "Beauftragen können Sie uns trotzdem, einen Termin vor Ort brauchen Sie nicht. Wir reichen den Antrag online ein. Ob die Behörde ihn sofort entscheidet oder erst nach ihrer Schließzeit, hängt von ihr und vom Vorgang ab. Ihr Auftrag liegt dann schon vollständig vor.",
  },
  {
    question: "Kostet ein Auftrag an den Feiertagen mehr?",
    answer:
      "Nein. Es gilt derselbe Festpreis wie an jedem anderen Tag, inklusive amtlicher Gebühren, ohne Nacht- oder Feiertagszuschlag. Den Preis sehen Sie oben in der Preistafel und noch einmal vor der Bestellung.",
  },
  {
    question: "Wann kommen Papiere und Kennzeichen an?",
    answer: `Nach der Zulassung schicken wir Papiere und bestellte Kennzeichenschilder per Post, meist in ${ZEIT.kennzeichenDativ}. Feiertage zählen nicht als Werktage, zwischen den Jahren kann die Post daher länger brauchen. Haben Sie schon Schilder, etwa bei einer Ummeldung, brauchen Sie auf keine Post zu warten.`,
  },
  {
    question: "Erreiche ich euch über die Feiertage auch per WhatsApp?",
    answer:
      "Ja. Schreiben Sie uns per WhatsApp oder über das Kontaktformular, Ihre Nachricht erreicht unser Team auch an den Feiertagen. Fotos Ihrer Unterlagen können Sie im Chat direkt mitschicken.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${site.url}${PFAD}#webpage`,
      url: `${site.url}${PFAD}`,
      name: titel,
      description: beschreibung,
      inLanguage: "de",
      dateModified: GEPRUEFT,
      isPartOf: { "@id": WEBSITE_ID },
      publisher: { "@id": ORG_ID },
    },
    {
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    },
  ],
};

const datum = new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric" });

export default function FeiertagePage() {
  return (
    <>
      <section className="seitenkopf">
        <div className="container-page">
          <Breadcrumbs items={[{ name: "Zulassung 24/7", href: "/kfz-zulassung-24-7/" }, { name: "Über die Feiertage" }]} />
          <SonderzeitVorbei beimBau={PHASE} className="mt-6 max-w-[48em]" />
          <div className="mt-6 grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_26rem]">
            <div>
              <p className="text-[1.0625rem] font-semibold text-brand-700">
                {S.vonText} bis {S.bisText}
              </p>
              <h1 className="h-seite mt-2 text-navy">Kfz-Zulassung über die Feiertage, rund um die Uhr</h1>
              <p className="mt-5 max-w-[36em] text-lg leading-relaxed text-ink-600">
                Zwischen den Jahren sind wir 24/7 für Sie da. Sie beauftragen online, wann es Ihnen passt, und unser
                Team bearbeitet Ihren Auftrag auch nachts, an Heiligabend, an Silvester und an Neujahr. Einen
                Behördentermin brauchen Sie nicht.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <TrackedLink
                  href="/auftrag/"
                  event="cta_click"
                  props={{ position: "landing", page: "kfz-zulassung-feiertage" }}
                  className="btn btn-primary btn-lg"
                >
                  Jetzt online beauftragen
                </TrackedLink>
                <TrackedLink
                  href={whatsApp}
                  event="whatsapp_click"
                  props={{ position: "landing", page: "kfz-zulassung-feiertage" }}
                  external
                  className="btn btn-secondary btn-lg"
                >
                  <WhatsAppIcon className="h-5 w-5" color="brand" />
                  Per WhatsApp schreiben
                </TrackedLink>
              </div>
              <p className="mt-5 max-w-[42em] text-[0.9375rem] leading-relaxed text-ink-600">
                Festpreis wie an jedem anderen Tag, inklusive amtlicher Gebühren und ohne Zuschlag für Nacht oder
                Feiertag. Privater Zulassungsdienst, keine Behörde.
              </p>
            </div>
            <JetztStatus ohneJs={VORBEI ? SERVICEZEITEN_TEXT : `rund um die Uhr, bis ${S.bisText}`} />
          </div>
        </div>
      </section>

      <section className="bg-navy py-14 text-white sm:py-20" aria-labelledby="kalender-title">
        <div className="container-page">
          <div className="grid gap-x-16 gap-y-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
            <h2 id="kalender-title" className="h-abschnitt text-white">
              {S.tage.length} Tage, jeder von 0 bis 24 Uhr
            </h2>
            <p className="max-w-[34em] text-lg leading-relaxed text-white/85">
              Vom {S.vonText} bis einschließlich {S.bisText} arbeitet unser Team {STUNDEN} Stunden am Stück.
              Wochenende und Feiertage eingeschlossen.
            </p>
          </div>
          <div className="mt-10">
            <FeiertagsKalender />
          </div>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-20" aria-labelledby="uns-title">
        <div className="container-page grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h2 id="uns-title" className="h-abschnitt text-navy">
              Das erledigen wir bis {S.bisText} jederzeit
            </h2>
            <ul className="liste mt-7">
              {beiUns.map((p) => (
                <li key={p.title} className="flex items-baseline gap-3.5 py-4">
                  <Haken className="h-[0.8125rem] w-[1.0625rem] shrink-0 translate-y-px" />
                  <span>
                    <span className="block text-[1.125rem] font-bold leading-snug text-navy">{p.title}</span>
                    <span className="mt-1 block text-[0.96875rem] leading-relaxed text-ink-600">{p.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="h-fit rounded-[var(--radius-card)] border border-line bg-canvas p-6 sm:p-8">
            <h2 className="text-[1.5rem] font-bold leading-tight text-navy">Was die Zulassungsbehörde entscheidet</h2>
            <p className="mt-4 leading-relaxed text-ink-700">
              Über jeden Antrag entscheidet die zuständige Zulassungsbehörde, nicht wir. Entscheidet ihr
              Online-Verfahren automatisch, kann Ihr Fahrzeug auch an einem Feiertag zugelassen sein. Prüft sie von
              Hand, geht es an ihrem nächsten Arbeitstag weiter.
            </p>
            <p className="mt-4 leading-relaxed text-ink-700">
              Viele Zulassungsstellen haben zwischen den Jahren geschlossen oder nur verkürzt geöffnet. Die Zeiten legt
              jede Behörde selbst fest.
            </p>
            <Link href="/zulassungsstelle/" className="link mt-5 inline-block">
              Zulassungsstellen und Öffnungszeiten
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-[var(--color-flaeche)] py-14 sm:py-20" aria-labelledby="ablauf-title">
        <div className="container-page">
          <SectionHeading id="ablauf-title" title="So läuft Ihr Auftrag zwischen den Jahren" />
          <ol className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2 xl:grid-cols-4">
            {schritte.map((s, i) => (
              <li key={s.title} className="border-t-2 border-navy pt-4">
                <h3 className="text-[1.125rem] font-bold leading-snug text-navy">
                  {i + 1}. {s.title}
                </h3>
                <p className="mt-2 text-[0.96875rem] leading-relaxed text-ink-600">{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 leading-relaxed text-ink-600">
            Welche Unterlagen Sie brauchen:{" "}
            <Link href="/vorlagen/checkliste-zulassung/" className="link">
              Checkliste für Zulassung und Ummeldung
            </Link>{" "}
            und{" "}
            <Link href="/leistungen/abmeldung/" className="link">
              alles zur Abmeldung
            </Link>
            .
          </p>
          <KennzeichenHinweis
            className="mt-10"
            bedingung={`Die Bearbeitungszeit gilt ${ZEIT.bezug}. Bis ${S.bisText} bearbeiten wir auch nachts, am Wochenende und an Feiertagen.`}
          />
        </div>
      </section>

      <section className="bg-white py-14 sm:py-20" aria-labelledby="preise-title">
        <div className="container-page">
          <SectionHeading id="preise-title" title="Derselbe Festpreis, auch an Feiertagen">
            Wählen Sie Ihre Leistung und starten Sie direkt.
          </SectionHeading>
          <Preistafel title="Leistungen und Festpreise" position="landing_feiertage" className="mt-9" />
          <p className="mt-4 max-w-[62em] text-[0.90625rem] leading-relaxed text-ink-600">{priceDisclaimer}</p>
        </div>
      </section>

      <section className="border-t border-line bg-[var(--color-flaeche)] py-14 sm:py-20" aria-labelledby="faq-title">
        <div className="container-page grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <SectionHeading id="faq-title" title="Fragen zur Zulassung über die Feiertage" />
          <div>
            <FaqAccordion items={faq} />
            <p className="mt-8 leading-relaxed text-ink-600">
              Wie es außerhalb der Feiertage läuft:{" "}
              <Link href="/kfz-zulassung-24-7/" className="link">
                Kfz-Zulassung 24/7 beauftragen
              </Link>
              .
            </p>
            <p className="mt-6 text-sm text-ink-600">
              Inhaltlich geprüft am <time dateTime={GEPRUEFT}>{datum.format(new Date(GEPRUEFT))}</time>
            </p>
          </div>
        </div>
      </section>

      <div className="bg-white pt-14 sm:pt-20">
        <CTASection
          title="Erledigen Sie es jetzt, auch zwischen den Jahren."
          text={`Auftrag absenden, Unterlagen hochladen, fertig. Bis ${S.bisText} bearbeiten wir rund um die Uhr.`}
          primaryLabel="Jetzt online beauftragen"
          secondaryLabel="Per WhatsApp schreiben"
          whatsAppText="Hallo KFZ-Zulassungsprofis, ich möchte mein Fahrzeug über die Feiertage zulassen, ummelden oder abmelden."
          zeiten={`Bis ${S.bisLang} rund um die Uhr, danach wieder ${SERVICEZEITEN_TEXT}`}
        />
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
