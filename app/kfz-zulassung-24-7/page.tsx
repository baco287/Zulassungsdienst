import type { Metadata } from "next";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import CTASection from "@/components/CTASection";
import { SourceList } from "@/components/ContentSections";
import FaqAccordion from "@/components/FaqAccordion";
import KennzeichenHinweis from "@/components/KennzeichenHinweis";
import { SonderzeitHinweis } from "@/components/feiertage/Sonderzeit";
import TrackedLink from "@/components/TrackedLink";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import JetztStatus from "@/components/rund-um-die-uhr/JetztStatus";
import Wochenplan from "@/components/rund-um-die-uhr/Wochenplan";
import Haken from "@/components/ui/Haken";
import Preistafel from "@/components/ui/Preistafel";
import SectionHeading from "@/components/ui/SectionHeading";
import { ZEIT } from "@/lib/betrieb";
import { ORG_ID, WEBSITE_ID } from "@/lib/catalog";
import { STRIPE_ENABLED } from "@/lib/payment";
import { P, priceDisclaimer } from "@/lib/pricing";
import { gepruefteStellen, samstagsStellen } from "@/lib/samstagsoeffnung";
import { fitTitle } from "@/lib/seo";
import { SERVICE_STUNDEN, SONDERZEIT, sonderzeitPhase } from "@/lib/servicezeit";
import { site, whatsAppLink } from "@/lib/site";

/**
 * Landingpage „24/7“ (Auftrag des Betreibers, 15.12.2026).
 *
 * Grenze der Aussage: Rund um die Uhr laufen Auftrag, Upload und Nachrichten. Prüfung,
 * Einreichung und Antworten liegen in den Servicezeiten (config/betrieb.json), entschieden wird
 * von der Behörde. Beides steht auf dieser Seite immer zusammen. Wer die Servicezeiten ändert,
 * muss hier Ablauf, Beispiele und Fragen mitändern (lib/servicezeit.ts bricht den Build dann ab).
 *
 * Abgrenzung: Samstagsöffnung der Behörden → /ratgeber/zulassungsstelle-samstag-geoeffnet/,
 * Chat → /zulassung-per-whatsapp/.
 */

const PFAD = "/kfz-zulassung-24-7/";
const GEPRUEFT = "2026-12-15";
/** Sonderzeit (z. B. Feiertage, config/betrieb.json) beim Bauen der Seite; der Hinweis rechnet im Browser weiter. */
const SONDER_PHASE = sonderzeitPhase(new Date());
const SONDER_AUSNAHME =
  SONDERZEIT && SONDER_PHASE !== "vorbei"
    ? ` Ausnahme: Vom ${SONDERZEIT.vonText} bis ${SONDERZEIT.bisText} bearbeitet unser Team Aufträge rund um die Uhr, auch an den Feiertagen.`
    : "";

const titel = "Kfz-Zulassung 24/7 online beauftragen";
const beschreibung = `Auto abends, nachts oder am Wochenende an-, um- oder abmelden: Auftrag und Unterlagen 24/7 online, Bearbeitung ${site.contact.hours}. Ohne Behördentermin.`;

export const metadata: Metadata = {
  title: fitTitle(titel),
  description: beschreibung,
  keywords: [
    "Kfz-Zulassung 24/7",
    "Kfz-Zulassung rund um die Uhr",
    "Auto anmelden am Wochenende",
    "Auto abends online anmelden",
    "Auto am Sonntag anmelden",
    "Zulassungsdienst 24 Stunden",
  ],
  alternates: { canonical: PFAD },
  openGraph: {
    type: "website",
    locale: site.locale,
    siteName: site.name,
    url: PFAD,
    title: titel,
    description: beschreibung,
  },
};

const whatsApp = whatsAppLink("Hallo KFZ-Zulassungsprofis, ich möchte mein Fahrzeug zulassen, ummelden oder abmelden.");

const immer: { title: string; text: string; href?: string; label?: string }[] = [
  {
    title: "Auftrag erteilen",
    text: `Leistung wählen, Angaben eintragen, absenden. Das dauert ${ZEIT.auftrag}.`,
    href: "/auftrag/",
    label: "Zum Auftrag",
  },
  {
    title: "Unterlagen hochladen",
    text: "Handyfotos oder PDF, gleich nach der Bestellung oder später.",
    href: "/unterlagen/",
    label: "Unterlagen hochladen",
  },
  {
    title: "Per WhatsApp schreiben",
    text: "Frage oder Auftrag im Chat lassen. Wir lesen Ihre Nachricht in der nächsten Servicezeit.",
    href: "/zulassung-per-whatsapp/",
    label: "So läuft es im Chat",
  },
  {
    title: "Vorgang und Unterlagen klären",
    text: "Der Zulassungs-Check zeigt, welchen Vorgang Sie brauchen und was dafür fehlt.",
    href: "/rechner/zulassungs-check/",
    label: "Zulassungs-Check starten",
  },
  {
    title: "Wunschkennzeichen finden",
    text: "Ideen nach Ort, Initialen oder Datum sammeln und als Kennzeichen ansehen.",
    href: "/wunschkennzeichen-generator/",
    label: "Kennzeichen ausprobieren",
  },
];

const servicezeit = [
  "Unser Team prüft Ihre Unterlagen persönlich.",
  "Fehlt etwas, fragen wir bei Ihnen nach.",
  "Mit Ihrer Vollmacht reichen wir den Antrag bei der zuständigen Zulassungsbehörde ein.",
  "Papiere und bestellte Kennzeichenschilder gehen in die Post.",
];

const beispiele = [
  {
    wann: "Dienstag, 22:30 Uhr",
    anlass: "Gebrauchtwagen gekauft, die Kinder schlafen.",
    weiter: "Mittwoch ab 8:00 Uhr",
  },
  {
    wann: "Samstag, 15:00 Uhr",
    anlass: "Auto verkauft, es soll abgemeldet werden.",
    weiter: "Montag ab 8:00 Uhr",
  },
  {
    wann: "Sonntag, 19:00 Uhr",
    anlass: "Umzug geschafft, die neue Adresse muss in die Papiere.",
    weiter: "Montag ab 8:00 Uhr",
  },
];

const schritte = [
  {
    title: "Sie beauftragen, wann es passt",
    text: STRIPE_ENABLED
      ? "Den Festpreis sehen Sie vor der Bestellung und bezahlen online. Danach laden Sie Fotos Ihrer Unterlagen hoch oder schicken sie per WhatsApp."
      : "Den Festpreis sehen Sie vorab auf der Website. Fotos der Unterlagen laden Sie gleich mit hoch oder reichen sie nach.",
  },
  {
    title: "Ihr Auftrag liegt bereit",
    text: "Außerhalb der Servicezeiten wartet er bei uns, bis das Team wieder da ist. Sie müssen nichts weiter tun und nirgends anrufen.",
  },
  {
    title: "Wir prüfen und reichen ein",
    text: `Ist alles vollständig und lesbar und die Zahlung eingegangen, dauert die Bearbeitung meist ${ZEIT.zulassung}, innerhalb unserer Servicezeiten. Für eine Zulassung bestätigen Sie vorher einmalig digital Ihre Identität für die Vollmacht.`,
  },
  {
    title: "Sie bekommen das Ergebnis",
    text: "Die Abmeldebestätigung kommt digital. Nach einer Zulassung schicken wir Papiere und bestellte Schilder per Post.",
  },
];

const bereitlegen = [
  {
    title: "Für eine Zulassung oder Ummeldung",
    items: [
      "Personalausweis oder Reisepass",
      "Fahrzeugschein und Fahrzeugbrief (Zulassungsbescheinigung Teil I und II)",
      "eVB-Nummer Ihrer Kfz-Versicherung",
      "IBAN für den Einzug der Kfz-Steuer",
      "Nachweis der gültigen Hauptuntersuchung",
    ],
    link: { href: "/vorlagen/checkliste-zulassung/", label: "Checkliste zum Ausdrucken" },
  },
  {
    title: "Für eine Abmeldung",
    items: [
      "Fahrzeugschein mit freigelegtem Sicherheitscode",
      "Sicherheitscodes der Kennzeichenschilder",
      "Ihr Kennzeichen",
    ],
    link: { href: "/leistungen/abmeldung/", label: "Alles zur Abmeldung" },
  },
];

const wege = [
  {
    weg: "Zulassungsstelle vor Ort",
    wann: "Zu den Öffnungszeiten, vielerorts mit Termin",
    wochenende: `Selten: ${samstagsStellen.length} von ${gepruefteStellen.length} Behörden in unserer Datenbank nennen eine Samstagsöffnung`,
    brauchen: "Die Unterlagen im Original",
  },
  {
    weg: "i-Kfz, das Portal der Behörde",
    wann: "Rund um die Uhr, das Portal entscheidet in der Regel automatisch",
    wochenende: "Ja, wenn die automatische Prüfung gelingt",
    brauchen: "Für eine Zulassung Online-Ausweis mit PIN, AusweisApp und Papiere mit Sicherheitscodes",
  },
  {
    weg: site.name,
    wann: `Auftrag rund um die Uhr, Bearbeitung ${site.contact.hours}`,
    wochenende: "Beauftragen ja, bearbeitet wird am nächsten Werktag",
    brauchen: "Handyfotos der Unterlagen, keine eID-PIN",
  },
];

const faq = [
  {
    question: "Wird mein Auto auch nachts oder am Wochenende zugelassen?",
    answer: `Beauftragen können Sie uns rund um die Uhr, die Zulassung selbst geschieht nicht nachts. Unser Team prüft und bearbeitet Aufträge in den Servicezeiten (${site.contact.hours}). Ein Auftrag vom Samstag ist deshalb frühestens am Montag an der Reihe. Über jeden Antrag entscheidet die zuständige Zulassungsbehörde.`,
  },
  {
    question: "Was kostet ein Auftrag außerhalb der Servicezeiten?",
    answer: `Dasselbe wie tagsüber. Es gibt keinen Nacht- oder Wochenendzuschlag: ${P.zulassung} für Neuzulassung, Ummeldung, Halterwechsel oder Wiederzulassung und ${P.abmeldung} für die Abmeldung, jeweils inklusive amtlicher Gebühren. Kennzeichenschilder kosten auf Wunsch ${P.kennzeichen} pro Paar.`,
  },
  {
    question: "Wann bekomme ich eine Antwort, wenn ich abends schreibe?",
    answer: `In unseren Servicezeiten, ${site.contact.hours}. Ihre Nachricht per WhatsApp, E-Mail oder Formular geht nicht verloren, wir lesen sie, sobald das Team wieder da ist. Telefonisch sind wir ebenfalls nur in dieser Zeit erreichbar.`,
  },
  {
    question: "Wie lange dauert es, wenn alles vorliegt?",
    answer: `Die Bearbeitung dauert meist ${ZEIT.zulassung}. Das gilt ${ZEIT.bezug}, innerhalb unserer Servicezeiten. Neue Kennzeichenschilder, die Sie bei uns bestellen, kommen danach per Post, meist in ${ZEIT.kennzeichenDativ}.`,
  },
  {
    question: "Ich habe nachts nicht alle Unterlagen zur Hand. Kann ich trotzdem beauftragen?",
    answer:
      "Ja. Beauftragen Sie uns jetzt und reichen Sie die Unterlagen später über die Seite „Unterlagen hochladen“ oder per WhatsApp nach. Die Bearbeitung beginnt, sobald alles vollständig und lesbar ist.",
  },
  {
    question: "Was gilt an Feiertagen?",
    answer: `Auftrag und Upload funktionieren auch an Feiertagen. Die Zulassungsbehörden haben dann geschlossen, Ihr Auftrag ist am nächsten Werktag an der Reihe.${SONDER_AUSNAHME}`,
  },
  {
    question: "Kann ich mein Auto am Sonntag selbst online zulassen?",
    answer:
      "Das geht über i-Kfz, das Portal Ihrer Zulassungsbehörde. Laut Bundesministerium für Verkehr ist die Beantragung dort rund um die Uhr möglich. Für eine Zulassung brauchen Sie unter anderem einen Online-Ausweis mit PIN und Papiere mit Sicherheitscodes. Erfüllen Sie alle Voraussetzungen, ist dieser Weg meist der günstigste.",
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

export default function RundUmDieUhrPage() {
  return (
    <>
      <section className="seitenkopf">
        <div className="container-page">
          <Breadcrumbs items={[{ name: "Zulassung 24/7" }]} />
          <div className="mt-6 grid items-center gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_26rem]">
            <div>
              <h1 className="h-seite text-navy">Kfz-Zulassung 24/7 online beauftragen</h1>
              <p className="mt-5 max-w-[36em] text-lg leading-relaxed text-ink-600">
                Auto anmelden, ummelden oder abmelden, auch abends, nachts und am Wochenende. Auftrag und Unterlagen
                schicken Sie online ab, wann es Ihnen passt. Unser Team bearbeitet sie in der nächsten Servicezeit, und
                Sie brauchen keinen Behördentermin.
              </p>
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <TrackedLink
                  href="/auftrag/"
                  event="cta_click"
                  props={{ position: "landing", page: "kfz-zulassung-24-7" }}
                  className="btn btn-primary btn-lg"
                >
                  Jetzt online beauftragen
                </TrackedLink>
                <TrackedLink
                  href={whatsApp}
                  event="whatsapp_click"
                  props={{ position: "landing", page: "kfz-zulassung-24-7" }}
                  external
                  className="btn btn-secondary btn-lg"
                >
                  <WhatsAppIcon className="h-5 w-5" color="brand" />
                  Per WhatsApp schreiben
                </TrackedLink>
              </div>
              <p className="mt-5 max-w-[42em] text-[0.9375rem] leading-relaxed text-ink-600">
                Zulassung {P.zulassung}, Abmeldung {P.abmeldung}, inklusive amtlicher Gebühren und ohne Zuschlag für
                Nacht oder Wochenende. Privater Zulassungsdienst, keine Behörde.
              </p>
              <SonderzeitHinweis beimBau={SONDER_PHASE} className="mt-6 max-w-[42em]" />
            </div>
            <JetztStatus />
          </div>
        </div>
      </section>

      <section className="bg-navy py-14 text-white sm:py-20" aria-labelledby="woche-title">
        <div className="container-page grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:items-center">
          <SectionHeading id="woche-title" title="Ihre Woche hat 168 Stunden. Nutzen Sie, welche Sie wollen." onDark>
            An {SERVICE_STUNDEN} Stunden in der Woche arbeitet unser Team Aufträge ab. Beauftragen können Sie uns in
            allen anderen genauso. Was abends oder am Wochenende eingeht, liegt zu Beginn der nächsten Servicezeit schon
            vor.
          </SectionHeading>
          <Wochenplan />
        </div>
      </section>

      <section className="bg-white py-14 sm:py-20" aria-labelledby="immer-title">
        <div className="container-page grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div>
            <h2 id="immer-title" className="h-abschnitt text-navy">
              Das geht rund um die Uhr
            </h2>
            <ul className="liste mt-7">
              {immer.map((p) => (
                <li key={p.title} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div>
                    <h3 className="text-[1.125rem] font-bold leading-snug text-navy">{p.title}</h3>
                    <p className="mt-1 text-[0.96875rem] leading-relaxed text-ink-600">{p.text}</p>
                  </div>
                  {p.href && (
                    <Link href={p.href} className="link justify-self-start">
                      {p.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="h-fit rounded-[var(--radius-card)] border border-line bg-canvas p-6 sm:p-8">
            <h2 className="text-[1.5rem] font-bold leading-tight text-navy">Das erledigt unser Team in der Servicezeit</h2>
            <p className="mt-3 text-ink-600">{site.contact.hours}</p>
            <ul className="mt-5 space-y-3.5">
              {servicezeit.map((t) => (
                <li key={t} className="flex items-baseline gap-3 leading-relaxed text-ink-700">
                  <Haken className="h-[0.75rem] w-[1rem] translate-y-px" />
                  {t}
                </li>
              ))}
            </ul>
            <p className="mt-5 border-t border-line pt-4 text-[0.9375rem] leading-relaxed text-ink-600">
              Die Entscheidung über Ihren Antrag trifft immer die Zulassungsbehörde. In Einzelfällen prüft sie von Hand,
              dann dauert es länger.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-[var(--color-flaeche)] py-14 sm:py-20" aria-labelledby="ablauf-title">
        <div className="container-page">
          <SectionHeading id="ablauf-title" title="Abends beauftragt: So geht es weiter" />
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

          <h3 className="mt-14 text-[1.375rem] font-bold text-navy">Drei Beispiele</h3>
          <ul className="mt-5 grid gap-4 lg:grid-cols-3">
            {beispiele.map((b) => (
              <li key={b.wann} className="flex flex-col rounded-[var(--radius-card)] border border-line bg-white p-5 sm:p-6">
                <p className="font-display text-[1.25rem] font-bold text-navy">{b.wann}</p>
                <p className="mt-1.5 flex-1 leading-relaxed text-ink-600">{b.anlass} Auftrag und Fotos gehen online raus.</p>
                <p className="mt-4 border-t border-line pt-3.5 text-ink-600">
                  An der Reihe: <strong className="font-semibold text-navy">{b.weiter}</strong>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[0.9375rem] text-ink-600">Fällt der nächste Tag auf einen Feiertag, geht es am Werktag danach weiter.</p>
          <KennzeichenHinweis className="mt-10" />
        </div>
      </section>

      <section className="bg-white py-14 sm:py-20" aria-labelledby="preise-title">
        <div className="container-page">
          <SectionHeading id="preise-title" title="Derselbe Festpreis, egal um welche Uhrzeit">
            Wählen Sie Ihre Leistung und starten Sie direkt.
          </SectionHeading>
          <Preistafel title="Leistungen und Festpreise" position="landing_24_7" className="mt-9" />
          <p className="mt-4 max-w-[62em] text-[0.90625rem] leading-relaxed text-ink-600">{priceDisclaimer}</p>
        </div>
      </section>

      <section className="border-t border-line bg-canvas py-14 sm:py-20" aria-labelledby="bereit-title">
        <div className="container-page">
          <SectionHeading id="bereit-title" title="Legen Sie das bereit, dann sind Sie schnell durch">
            Fotos mit dem Handy genügen. Achten Sie auf gutes Licht und darauf, dass alle Ecken im Bild sind.
          </SectionHeading>
          <div className="mt-9 grid gap-5 lg:grid-cols-2">
            {bereitlegen.map((b) => (
              <div key={b.title} className="rounded-[var(--radius-card)] border border-line bg-white p-6 sm:p-7">
                <h3 className="text-[1.1875rem] font-bold text-navy">{b.title}</h3>
                <ul className="mt-4 space-y-2.5">
                  {b.items.map((t) => (
                    <li key={t} className="flex items-baseline gap-3 text-ink-700">
                      <Haken className="h-[0.75rem] w-[1rem] translate-y-px" />
                      {t}
                    </li>
                  ))}
                </ul>
                <Link href={b.link.href} className="link mt-5 inline-block">
                  {b.link.label}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-20" aria-labelledby="wege-title">
        <div className="container-page">
          <SectionHeading id="wege-title" title="Drei Wege, und wann sie offen sind">
            Wer einen Online-Ausweis hat und den Antrag selbst stellen möchte, kommt über das Behördenportal auch nachts
            zum Ziel. Wir sind für alle da, die das abgeben wollen.
          </SectionHeading>
          <dl className="mt-9 grid gap-x-10 gap-y-9 lg:grid-cols-3">
            {wege.map((w) => (
              <div key={w.weg} className={`border-t-[3px] pt-4 ${w.weg === site.name ? "border-brand-600" : "border-navy"}`}>
                <dt className="font-display text-[1.1875rem] font-bold text-navy">{w.weg}</dt>
                {[
                  ["Wann möglich", w.wann],
                  ["Am Wochenende", w.wochenende],
                  ["Was Sie brauchen", w.brauchen],
                ].map(([k, v]) => (
                  <dd key={k} className="mt-3.5 leading-relaxed text-ink-700">
                    <span className="block text-sm text-ink-600">{k}</span>
                    {v}
                  </dd>
                ))}
              </div>
            ))}
          </dl>
          <p className="mt-9 leading-relaxed text-ink-600">
            Zum Nachlesen:{" "}
            <Link href="/ratgeber/zulassungsstelle-samstag-geoeffnet/" className="link">
              Zulassungsstellen mit Samstagsöffnung
            </Link>{" "}
            und{" "}
            <Link href="/kfz-zulassung-ohne-eid/" className="link">
              Kfz-Zulassung ohne eID
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="border-t border-line bg-[var(--color-flaeche)] py-14 sm:py-20" aria-labelledby="faq-title">
        <div className="container-page grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <SectionHeading id="faq-title" title="Fragen zum Auftrag außerhalb der Servicezeiten" />
          <div>
            <FaqAccordion items={faq} />
            <div className="mt-10">
              <SourceList
                sources={[
                  {
                    label: "Bundesministerium für Verkehr: Welche Vorteile hat i-Kfz?",
                    href: "https://www.bmv.de/SharedDocs/DE/FAQs/StV/Internetbasierte-Fahrzeugzulassung/internetbasierte-fahrzeugzulassung-faq-4.html",
                  },
                ]}
              />
            </div>
            <p className="mt-6 text-sm text-ink-600">
              Inhaltlich geprüft am <time dateTime={GEPRUEFT}>{datum.format(new Date(GEPRUEFT))}</time>
            </p>
          </div>
        </div>
      </section>

      <div className="bg-white pt-14 sm:pt-20">
        <CTASection
          title="Erledigen Sie es jetzt, egal wie spät es ist."
          text="Auftrag absenden, Unterlagen hochladen, fertig. Wir übernehmen in der nächsten Servicezeit."
          primaryLabel="Jetzt online beauftragen"
          secondaryLabel="Per WhatsApp schreiben"
        />
      </div>

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
