import { Erreichbar } from "@/components/feiertage/Sonderzeit";
import type { Metadata } from "next";
import Link from "next/link";
import { site, whatsAppLink } from "@/lib/site";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import Breadcrumbs from "@/components/Breadcrumbs";
import Auftragskarte from "@/components/ui/Auftragskarte";

export const metadata: Metadata = {
  title: "Kontakt – wir sind für Sie da",
  description:
    "Kontaktieren Sie KFZ-Zulassungsprofis per WhatsApp, E-Mail oder Telefon. Wir beantworten Ihre Fragen zur Kfz-Zulassung schnell und persönlich.",
};

const wege = [
  {
    title: "WhatsApp",
    text: "Der einfache Weg: Frage stellen, Fotos senden, Antwort erhalten.",
    href: whatsAppLink("Hallo KFZ-Zulassungsprofis, ich habe eine Frage."),
    label: "Chat starten",
    extern: true,
  },
  {
    title: "E-Mail",
    text: site.contact.email,
    href: `mailto:${site.contact.email}`,
    label: "E-Mail schreiben",
    extern: false,
  },
];

export default function KontaktPage() {
  return (
    <div className="container-page mitkarte" data-karte="vorn">
      <header className="seitenkopf">
        <Breadcrumbs items={[{ name: "Kontakt" }]} />
        <h1 className="mt-6 h-seite text-navy">Kontakt</h1>
        <p className="mt-4 max-w-[34em] text-lg leading-relaxed text-ink-600">
          Persönliche Beratung statt Warteschleife – wählen Sie Ihren Lieblingskanal.
        </p>
      </header>

      <aside className="karte-spalte" aria-label="Telefon">
        <Auftragskarte kennung="kontakt">
          <h2 className="karte-ueber">Rufen Sie uns an</h2>
          <p className="karte-ruf mt-4">{site.contact.phoneDisplay}</p>
          <hr className="karte-linie" />
          {/* Mindesthöhe: In der Sonderzeit wird der Text im Browser zweizeilig, nichts soll springen */}
          <p className="karte-zeile min-h-[2.8em]">
            Wir sind für Sie da: <strong className="font-semibold"><Erreichbar /></strong>
          </p>
          <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="btn btn-primary btn-lg btn-block mt-5">
            Jetzt anrufen
          </a>
        </Auftragskarte>
      </aside>

      <div className="mitkarte-inhalt">
        <ul className="border-b border-line">
          {wege.map((c) => (
            <li
              key={c.title}
              className="grid gap-x-10 gap-y-3 border-t border-line py-7 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center lg:py-9"
            >
              <div>
                <h2 className="h-abschnitt text-navy">{c.title}</h2>
                <p className="mt-2 text-lg text-ink-700">{c.text}</p>
              </div>
              <a
                href={c.href}
                {...(c.extern ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                className="btn btn-secondary btn-lg justify-self-start sm:min-w-[14rem]"
              >
                {c.title === "WhatsApp" && <WhatsAppIcon className="h-[18px] w-[18px]" color="brand" />}
                {c.label}
              </a>
            </li>
          ))}
        </ul>

        <dl className="mt-10 grid gap-x-12 gap-y-6 text-lg sm:grid-cols-2">
          <div>
            <dt className="font-semibold text-navy">Online beauftragen</dt>
            <dd className="text-ink-600">
              Das Formular ist{" "}
              <Link href="/kfz-zulassung-24-7/" className="link">
                rund um die Uhr
              </Link>{" "}
              offen.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-navy">Anschrift</dt>
            <dd className="text-ink-600">
              {site.company.street}, {site.company.zipCity}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
