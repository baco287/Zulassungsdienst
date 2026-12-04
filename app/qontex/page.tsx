import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Breadcrumbs from "@/components/Breadcrumbs";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { site } from "@/lib/site";

/*
 * Seite „Website von QonteX“: Wer diese Website gebaut hat. Ziel des Links im
 * Footer, Vorbild ist /qontex/ auf reifencenterbremen.de.
 *
 * Nur nennen, was auf dieser Website öffentlich zu sehen ist oder nachweislich
 * läuft. Werkzeuge, die noch ausgeschaltet sind oder Kundendaten verarbeiten,
 * deren Datenschutztexte noch offen sind, hier nicht bewerben.
 *
 * Kontakt-Links zu QonteX stehen in einem Bereich mit `data-kein-kontakt`, damit
 * die eigene Analyse sie nicht als Kontaktaufnahme mit uns zählt
 * (lib/eigeneAnalyse.ts).
 */

const QONTEX = {
  url: "https://qontex.de/",
  telefon: "+49 160 95257592",
  tel: "+4916095257592",
  whatsapp: "https://wa.me/4916095257592",
  email: "info@qontex.de",
};

export const metadata: Metadata = {
  title: "Website von QonteX",
  description:
    "Die Website von KFZ-Zulassungsprofis hat QonteX gebaut, eine IT-Agentur für Websites, KI-Assistenten und Automatisierung. Was umgesetzt wurde.",
  alternates: { canonical: "/qontex/" },
};

/** Was QonteX für KFZ-Zulassungsprofis umgesetzt hat – nur, was öffentlich läuft. */
const projekt: { name: string; text: string; href?: string; linkText?: string }[] = [
  {
    name: "Website und Online-Auftrag",
    text: "Leistungen, Preise und Anleitungen auf einer schnellen Website. Der Auftrag samt Unterlagen geht online in wenigen Schritten, auf dem Handy genauso wie am Rechner.",
    href: "/auftrag/",
    linkText: "Zum Auftrag",
  },
  {
    name: "Wunschkennzeichen mit KI",
    text: "Ort eingeben, Initialen, Zahl oder Datum nennen: Der Kennzeichenassistent schlägt passende Kombinationen vor und prüft sie vorher nach den amtlichen Regeln.",
    href: "/wunschkennzeichen-generator/",
    linkText: "Ausprobieren",
  },
  {
    name: "Zulassungsstellen-Finder",
    text: "Suche nach Stadt, Landkreis oder Kennzeichen. Er zeigt die zuständige Behörde mit Anschrift und Öffnungszeiten, jeweils mit Link zur offiziellen Quelle.",
    href: "/zulassungsstelle/",
    linkText: "Stelle finden",
  },
  {
    name: "Rechner und Zulassungs-Check",
    text: "Kfz-Steuer, Kosten eines Behördengangs und ein Check, der für den eigenen Fall den passenden Vorgang und die nötigen Unterlagen zeigt.",
    href: "/rechner/",
    linkText: "Zu den Rechnern",
  },
  {
    name: "Kontrolle im Hintergrund",
    text: "Vor jeder Veröffentlichung prüft ein Programm, dass nirgends ein veralteter Preis steht. Ein SEO-Agent kontrolliert die Website täglich und meldet Fehler per E-Mail.",
  },
];

/** Leistungen von QonteX, wie sie auf qontex.de stehen. */
const leistungen: { name: string; text: string }[] = [
  {
    name: "Webentwicklung",
    text: "Unternehmenswebsites, Webanwendungen und Kundenportale, technisch sauber umgesetzt.",
  },
  {
    name: "KI-Chatbots",
    text: "Assistenten für Website und WhatsApp, die Fragen beantworten und Anliegen übergeben.",
  },
  {
    name: "KI-Entwicklung",
    text: "KI-Agenten, Assistenten und KI-Anwendungen, eingebunden in bestehende Abläufe.",
  },
  {
    name: "Prozessautomatisierung",
    text: "Wiederkehrende Abläufe automatisieren und vorhandene Systeme miteinander verbinden.",
  },
  {
    name: "Telefon-KI",
    text: "Sprachassistenten, die Anrufe annehmen, Anliegen aufnehmen und Termine vereinbaren.",
  },
  {
    name: "SEO und Marketingautomatisierung",
    text: "SEO-Automatisierung, Lead-Management und Marketing-Abläufe, die regelmäßig laufen.",
  },
];

export default function QontexPage() {
  return (
    <>
      <section className="seitenkopf">
        <div className="container-page">
          <div className="mb-5">
            <Breadcrumbs items={[{ name: "Website von QonteX" }]} />
          </div>
          <div className="grid items-center gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,27rem)]">
            <div>
              <h1 className="h-seite text-navy">Diese Website hat QonteX gebaut</h1>
              <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-600">
                Website, Online-Auftrag und digitale Werkzeuge von{" "}
                <span className="whitespace-nowrap">{site.name}</span> hat QonteX entwickelt. QonteX ist eine
                IT-Agentur für Websites, KI-Assistenten und Automatisierung.
              </p>
              <div data-kein-kontakt="" className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a href={QONTEX.url} target="_blank" rel="noopener" className="btn btn-navy btn-lg">
                  qontex.de besuchen
                </a>
                <a href={QONTEX.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-lg">
                  <WhatsAppIcon className="h-5 w-5" color="brand" />
                  Projekt besprechen
                </a>
              </div>
            </div>
            <a
              href={QONTEX.url}
              target="_blank"
              rel="noopener"
              aria-label="Zur Website von QonteX"
              className="group block rounded-2xl border border-line bg-white px-7 py-9 transition-colors hover:border-navy sm:px-10 sm:py-12"
            >
              <Image
                src="/qontex-logo.webp"
                alt="QonteX – IT"
                width={1022}
                height={198}
                priority
                className="mx-auto block h-auto w-full max-w-[22rem]"
              />
              <span className="mt-6 block text-center text-[0.9375rem] font-semibold text-navy underline decoration-1 underline-offset-4 group-hover:decoration-2">
                qontex.de
              </span>
            </a>
          </div>
        </div>
      </section>

      <section className="py-14 lg:py-20" aria-labelledby="projekt-titel">
        <div className="container-page">
          <h2 id="projekt-titel" className="h-abschnitt max-w-[24em] text-navy">
            Was QonteX für <span className="whitespace-nowrap">{site.name}</span> umgesetzt hat
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-ink-700">
            Alles auf dieser Website stammt aus einer Hand: Gestaltung, Programmierung, Inhalte für Suchmaschinen und
            die Prüfungen, die im Hintergrund laufen.
          </p>

          <dl className="liste mt-9 max-w-[64rem]">
            {projekt.map((teil) => (
              <div
                key={teil.name}
                className="grid gap-x-8 gap-y-1.5 py-5 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_9rem]"
              >
                <dt className="text-[1.0625rem] font-semibold text-navy">{teil.name}</dt>
                <dd className="text-[0.96875rem] leading-relaxed text-ink-600">{teil.text}</dd>
                {teil.href && (
                  <dd className="sm:col-start-2 lg:col-start-auto lg:text-right">
                    <Link href={teil.href} className="link text-[0.9375rem]">
                      {teil.linkText}
                    </Link>
                  </dd>
                )}
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-t border-line bg-canvas py-14 lg:py-20" aria-labelledby="leistungen-titel">
        <div className="container-page">
          <h2 id="leistungen-titel" className="h-abschnitt text-navy">
            Was QonteX außerdem macht
          </h2>
          <p className="mt-4 max-w-2xl leading-relaxed text-ink-700">
            IT-Lösungen und KI-Automatisierung für Unternehmen aller Branchen.
          </p>
          <ul className="mt-9 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {leistungen.map((l) => (
              <li key={l.name} className="border-t-2 border-navy pt-4">
                <h3 className="text-[1.0625rem] font-semibold text-navy">{l.name}</h3>
                <p className="mt-1.5 text-[0.96875rem] leading-relaxed text-ink-600">{l.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="bg-white py-14 sm:py-20 lg:pb-24" aria-labelledby="qontex-kontakt">
        <div className="container-page">
          <div className="tafel tafel-breit">
            <div className="grid gap-x-12 gap-y-7 px-5 py-7 sm:px-9 sm:py-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:px-11 lg:py-12">
              <div>
                <h2 id="qontex-kontakt" className="h-abschnitt max-w-[20em] text-navy">
                  Eine Website wie diese für Ihr Unternehmen?
                </h2>
                <p className="mt-3.5 max-w-[38em] text-lg leading-relaxed text-ink-600">
                  Beschreiben Sie QonteX kurz, was Sie vorhaben: eine neue Website, einen KI-Assistenten oder einen
                  Ablauf, der sich automatisieren lässt.
                </p>
                <p className="mt-3 text-[0.9375rem] text-ink-600">
                  Eine Frage zu Ihrer Kfz-Zulassung? Dafür ist unser Team da:{" "}
                  <Link href="/kontakt/" className="link">
                    zum Kontakt
                  </Link>
                </p>
              </div>
              <div data-kein-kontakt="" className="flex flex-col gap-3 lg:w-[22rem]">
                <a href={QONTEX.whatsapp} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-lg">
                  <WhatsAppIcon className="h-5 w-5" />
                  WhatsApp an QonteX
                </a>
                <a href={`tel:${QONTEX.tel}`} className="btn btn-secondary btn-lg">
                  {QONTEX.telefon}
                </a>
                <a href={`mailto:${QONTEX.email}`} className="btn btn-secondary btn-lg">
                  {QONTEX.email}
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
