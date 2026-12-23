import type { Metadata } from "next";
import { Erreichbar } from "@/components/feiertage/Sonderzeit";
import PapiereErkennen from "@/components/PapiereErkennen";
import UnterlagenForm from "@/components/UnterlagenForm";
import UnterlagenKarte from "@/components/auftrag/UnterlagenKarte";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { whatsAppLink } from "@/lib/site";

export const metadata: Metadata = {
  title: "Unterlagen hochladen",
  description:
    "Reichen Sie Fahrzeugschein, Ausweis und eVB-Nummer bequem online nach: Fotos mit dem Handy aufnehmen und sicher an KFZ-Zulassungsprofis übertragen.",
  // Kein Suchmaschinen-Eintrag: Die Seite wird per Link im Chat verschickt und
  // hat für Suchende keinen eigenständigen Nutzen.
  robots: { index: false, follow: true },
};

export default function UnterlagenPage() {
  return (
    <>
    <section className="bg-canvas pb-14 sm:pb-20">
      <div className="container-page">
        <div className="auftrag">
          <div className="auftrag-kopf">
            <h1 className="h-seite max-sm:text-[2rem]">Unterlagen hochladen</h1>
            <p className="mt-3 max-w-[34em] text-[1.0625rem] leading-relaxed">
              Fahrzeugschein, Ausweis, eVB-Nummer: einfach mit dem Handy abfotografieren und hier hochladen. Scans und PDFs gehen genauso.
            </p>
          </div>

          <div className="auftrag-blatt">
            <UnterlagenForm />
          </div>

          <div className="unterlagen-spalte">
          <div className="unterlagen-karte">
            <UnterlagenKarte />
          </div>
          <aside className="unterlagen-hilfe text-[0.9375rem] leading-relaxed text-ink-700">
            <h2 className="text-[1.5rem] leading-tight text-navy">Gute Fotos, schnellere Bearbeitung</h2>
            <ul className="liste mt-3 [&>li]:py-2.5">
              <li>Dokument flach auf den Tisch legen, von oben fotografieren</li>
              <li>Alle vier Ecken müssen im Bild sein</li>
              <li>Kein Blitz – lieber ans Fenster stellen</li>
              <li>Sicherheitscodes nur freilegen, wenn Sie das Auto abmelden oder wir Sie darum bitten</li>
            </ul>

            <h2 className="mt-9 text-[1.5rem] leading-tight text-navy">Lieber per WhatsApp?</h2>
            <p className="mt-2">
              Sie können uns die Fotos auch einfach in den Chat schicken – dieselbe Bearbeitung, derselbe Ansprechpartner.
            </p>
            <a
              href={whatsAppLink("Hallo KFZ-Zulassungsprofis, ich möchte meine Unterlagen schicken.")}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary mt-4"
            >
              <WhatsAppIcon className="h-5 w-5" color="brand" />
              WhatsApp öffnen
            </a>

            <p className="mt-9 border-t border-line pt-4">
              Die Übertragung ist verschlüsselt. Ihre Unterlagen werden nicht auf dem Webserver gespeichert, sondern direkt an Ihre
              Ansprechperson zugestellt.
            </p>
            <p className="mt-3">Wir prüfen eingehende Unterlagen <Erreichbar />.</p>
          </aside>
          </div>
        </div>
      </div>
    </section>

    <section className="bg-white py-14 sm:py-16">
      <div className="container-page">
        <PapiereErkennen text="Welches Papier ist welches? Vergleichen Sie kurz, bevor Sie fotografieren. Vom Fahrzeugschein brauchen wir Vorder- und Rückseite." />
      </div>
    </section>
    </>
  );
}
