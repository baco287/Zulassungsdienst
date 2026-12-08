import type { Metadata } from "next";
import { Info } from "lucide-react";
import Breadcrumbs from "@/components/Breadcrumbs";
import ContentSections from "@/components/ContentSections";
import CTASection from "@/components/CTASection";
import FaqAccordion from "@/components/FaqAccordion";
import PrintButton from "@/components/PrintButton";
import Reveal from "@/components/Reveal";
import type { ContentSection, QA } from "@/lib/serviceContent";
import { fitTitle } from "@/lib/seo";
import { site } from "@/lib/site";

// Suchwort laut Semrush (DE, 12/2026): „vollmacht kfz zulassung“ 9.900/Monat, KD 30.
// Backlog LP-027 (docs/seo/landing-page-backlog.csv): Erklärteil + interne Verlinkung.
// Der Mustertext im Formular ist rechtlich zu prüfen – hier nicht ändern.
export const metadata: Metadata = {
  title: fitTitle("Vollmacht Kfz-Zulassung: Muster kostenlos zum Ausdrucken"),
  description:
    "Vollmacht für die Kfz-Zulassung als kostenloses Muster: ausdrucken, ausfüllen, unterschreiben. Für Anmeldung, Ummeldung, Halterwechsel und Abmeldung – mit Unterlagen-Liste.",
  keywords: [
    "Vollmacht Kfz-Zulassung",
    "Vollmacht Kfz-Zulassung Muster",
    "Vollmacht Zulassungsstelle",
    "Vollmacht Auto anmelden",
    "Vollmacht Auto ummelden",
    "Vollmacht Kfz abmelden",
  ],
};

const erklaerung: ContentSection[] = [
  {
    heading: "Wann brauchen Sie eine Vollmacht für die Kfz-Zulassung?",
    paragraphs: [
      "Eine Vollmacht brauchen Sie immer dann, wenn nicht Sie als Halterin oder Halter selbst zur Zulassungsstelle gehen, sondern eine andere Person den Vorgang für Sie erledigt. Die Vollmacht ist formlos möglich: Viele Zulassungsstellen akzeptieren ein Muster wie dieses, einzelne verwenden eigene Formulare.",
    ],
    list: [
      "Familienangehörige, Freunde oder Kollegen melden Ihr Auto an, um oder ab",
      "Der Autohändler übernimmt die Zulassung beim Kauf",
      "Ein Zulassungsdienst erledigt den Behördengang für Sie",
      "Eine Firma lässt Fahrzeuge durch Mitarbeitende zulassen",
    ],
  },
  {
    heading: "Diese Unterlagen braucht die bevollmächtigte Person",
    paragraphs: [
      "Die Vollmacht allein genügt nicht – die bevollmächtigte Person legt zusätzlich die Unterlagen für den jeweiligen Vorgang vor. Bei einer Anmeldung oder Ummeldung sind das in der Regel:",
    ],
    list: [
      "Diese Vollmacht im Original, vom Halter unterschrieben",
      "Personalausweis oder Reisepass des Halters – je nach Behörde im Original oder als Kopie",
      "Eigenen Personalausweis oder Reisepass",
      "Zulassungsbescheinigung Teil I und Teil II (Fahrzeugschein und Fahrzeugbrief)",
      "eVB-Nummer der Kfz-Versicherung",
      "SEPA-Lastschriftmandat für die Kfz-Steuer, vom Kontoinhaber unterschrieben",
      "Bei Gebrauchtwagen: Nachweis über die gültige Hauptuntersuchung (HU)",
      "Bei Firmen: Gewerbeanmeldung oder Handelsregisterauszug",
    ],
    links: [
      { href: "/vorlagen/checkliste-zulassung/", label: "Checkliste Kfz-Zulassung zum Ausdrucken" },
      { href: "/ratgeber/auto-anmelden-unterlagen/", label: "Welche Unterlagen Sie für welchen Vorgang brauchen" },
    ],
  },
  {
    heading: "Vollmacht für die Abmeldung",
    paragraphs: [
      "Für die Abmeldung (Außerbetriebsetzung) verlangen viele Zulassungsstellen keine Vollmacht: Wer Fahrzeugschein und beide Kennzeichen vorlegt, kann das Fahrzeug abmelden. Online geht die Abmeldung ganz ohne Vollmacht – entscheidend sind nur die Sicherheitscodes auf Fahrzeugschein und Kennzeichen.",
    ],
    links: [{ href: "/leistungen/abmeldung/", label: "Auto online abmelden – ohne eID und Behördengang" }],
  },
  {
    heading: "Papier-Vollmacht oder digitale Vollmacht?",
    paragraphs: [
      "Dieses Muster ist für den Gang zur Zulassungsstelle gedacht. Für Online-Anträge, die ein Zulassungsdienst über die Großkundenschnittstelle der Behörden stellt, verlangt § 38 der Fahrzeug-Zulassungsverordnung eine Vollmacht mit qualifizierter elektronischer Signatur – eine ausgedruckte Unterschrift reicht dort nicht. Vor dieser Signatur bestätigen Sie einmalig Ihre Identität beim Signaturdienst.",
      "Beauftragen Sie KFZ-Zulassungsprofis, erhalten Sie die Vollmacht deshalb digital zur qualifizierten elektronischen Signatur – ohne Drucker.",
    ],
    links: [{ href: "/kfz-zulassung-ohne-eid/", label: "Kfz-Zulassung online ohne eID – so geht es" }],
  },
];

const faq: QA[] = [
  {
    question: "Ist eine formlose Vollmacht für die Kfz-Zulassung gültig?",
    answer:
      "Ja. Eine schriftliche Vollmacht mit Angaben zu Halter, bevollmächtigter Person, Fahrzeug und Vorgang sowie der Unterschrift des Halters wird von den meisten Zulassungsstellen akzeptiert. Einzelne Behörden verwenden eigene Formulare – im Zweifel vorab bei der zuständigen Stelle nachfragen.",
  },
  {
    question: "Braucht die bevollmächtigte Person den Ausweis des Halters?",
    answer:
      "In der Regel ja: Die meisten Zulassungsstellen verlangen den Ausweis des Halters im Original oder als Kopie. Dazu kommt der eigene Ausweis der bevollmächtigten Person.",
  },
  {
    question: "Brauche ich eine Vollmacht, um ein Auto abzumelden?",
    answer:
      "Meist nicht. Viele Zulassungsstellen melden ein Fahrzeug ab, wenn Fahrzeugschein und beide Kennzeichen vorgelegt werden. Online ist für die Abmeldung keine Vollmacht nötig.",
  },
  {
    question: "Kann ich diese Vollmacht für eine Online-Zulassung verwenden?",
    answer:
      "Nein. Für Online-Anträge über einen Zulassungsdienst ist eine Vollmacht mit qualifizierter elektronischer Signatur vorgeschrieben (§ 38 FZV). Das ausgedruckte Muster gilt für den Gang zur Zulassungsstelle.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
};

/** Ausfüll-Linie für das Druckformular. */
function Line({ label, wide = false }: { label: string; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : ""}>
      <div className="h-7 border-b border-dotted border-ink-400" aria-hidden />
      <p className="mt-1 text-xs text-ink-500">{label}</p>
    </div>
  );
}

function Checkbox({ label }: { label: string }) {
  return (
    <li className="flex items-center gap-3">
      <span className="h-4.5 w-4.5 shrink-0 border-2 border-ink-500" style={{ height: "1.1rem", width: "1.1rem" }} aria-hidden />
      {label}
    </li>
  );
}

export default function VollmachtPage() {
  return (
    <>
      <section className="no-print seitenkopf">
        <div className="container-page">
          <Breadcrumbs
            items={[{ name: "Vorlagen", href: "/vorlagen/" }, { name: "Vollmacht Kfz-Zulassung" }]}
          />
          <h1 className="mt-6 max-w-3xl h-seite text-navy">
            Vollmacht Kfz-Zulassung: kostenloses Muster zum Ausdrucken
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-600">
            Ausdrucken, ausfüllen, unterschreiben – für Zulassung, Umschreibung,
            Ummeldung und Außerbetriebsetzung durch eine bevollmächtigte Person bei
            der Zulassungsstelle. Beauftragen Sie uns, erhalten Sie die Vollmacht
            digital zur qualifizierten elektronischen Signatur – ohne Drucker.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <PrintButton />
            <p className="flex items-center gap-2 text-sm text-ink-500">
              <Info className="h-4 w-4 text-brand-700" aria-hidden />
              Die meisten Behörden verlangen zusätzlich eine Ausweiskopie des Vollmachtgebers.
            </p>
          </div>
        </div>
      </section>

      <section className="py-10 print:py-0">
        <div className="container-page *:max-w-3xl">
          <article className="rounded-2xl border border-ink-200 bg-white p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
            <h2 className="text-center font-display text-2xl font-bold text-ink-900">
              Vollmacht zur Durchführung von Kfz-Zulassungsvorgängen
            </h2>

            <h3 className="mt-8 font-display text-sm font-bold text-ink-600">
              Vollmachtgeber/in (Fahrzeughalter/in)
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
              <Line label="Name, Vorname / Firma" wide />
              <Line label="Straße, Hausnummer" />
              <Line label="PLZ, Ort" />
              <Line label="Geburtsdatum" />
              <Line label="Ausweis-/Passnummer" />
            </div>

            <h3 className="mt-8 font-display text-sm font-bold text-ink-600">
              Bevollmächtigte/r
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
              <Line label="Name, Vorname / Firma" wide />
              <Line label="Straße, Hausnummer" />
              <Line label="PLZ, Ort" />
            </div>

            <h3 className="mt-8 font-display text-sm font-bold text-ink-600">
              Fahrzeug
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-4">
              <Line label="Hersteller / Typ" />
              <Line label="Fahrzeug-Identifizierungsnummer (FIN)" />
              <Line label="Bisheriges Kennzeichen (falls vorhanden)" />
              <Line label="Gewünschtes Kennzeichen (optional)" />
            </div>

            <h3 className="mt-8 font-display text-sm font-bold text-ink-600">
              Umfang der Vollmacht (Zutreffendes ankreuzen)
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-800">
              <Checkbox label="Neuzulassung des Fahrzeugs" />
              <Checkbox label="Umschreibung / Halterwechsel" />
              <Checkbox label="Ummeldung / Änderung der Halterdaten (z. B. nach Umzug)" />
              <Checkbox label="Außerbetriebsetzung (Abmeldung)" />
              <Checkbox label="Reservierung und Zuteilung eines Wunschkennzeichens" />
              <Checkbox label="Entgegennahme von Kennzeichen, Plaketten und Zulassungsdokumenten" />
            </ul>

            <p className="mt-6 text-sm leading-relaxed text-ink-700">
              Die bevollmächtigte Person ist berechtigt, die oben angekreuzten
              Zulassungsvorgänge bei der zuständigen Zulassungsbehörde für mich/uns
              durchzuführen, erforderliche Erklärungen abzugeben und Dokumente
              entgegenzunehmen. Mir/uns ist bekannt, dass für die Erhebung der
              Kraftfahrzeugsteuer ein SEPA-Lastschriftmandat erforderlich ist und der
              Behörde vorgelegt wird. Der Bevollmächtigten/dem Bevollmächtigten wird
              gestattet, Auskünfte über etwaige Kraftfahrzeugsteuerrückstände
              einzuholen.
            </p>

            <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-4">
              <Line label="Ort, Datum" />
              <Line label="Unterschrift Vollmachtgeber/in" />
            </div>

            <p className="mt-8 border-t border-ink-200 pt-4 text-xs text-ink-500">
              Kostenloses Muster von {site.name} ({site.url.replace("https://", "")}) –
              Verwendung gestattet, Angaben ohne Gewähr. Einzelne Behörden verwenden
              eigene Vollmachtsformulare; im Zweifel vorab bei der zuständigen
              Zulassungsstelle nachfragen.
            </p>
          </article>
        </div>
      </section>

      <section className="no-print pb-14">
        <div className="container-page *:max-w-3xl space-y-10">
          <ContentSections sections={erklaerung} />
          <Reveal>
            <section>
              <h2 className="font-display text-2xl font-bold text-ink-900">
                Häufige Fragen zur Vollmacht
              </h2>
              <div className="mt-5">
                <FaqAccordion items={faq} />
              </div>
            </section>
          </Reveal>
        </div>
      </section>

      <div className="no-print">
        <CTASection />
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </>
  );
}
