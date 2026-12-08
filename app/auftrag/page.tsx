import type { Metadata } from "next";
import Haken from "@/components/ui/Haken";
import AuftragForm from "@/components/AuftragForm";
import BehoerdenHinweis from "@/components/BehoerdenHinweis";
import TrackedLink from "@/components/TrackedLink";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { site, whatsAppLink } from "@/lib/site";
import { ZEIT } from "@/lib/betrieb";
import { fitTitle } from "@/lib/seo";
import { STRIPE_ENABLED } from "@/lib/payment";

export const metadata: Metadata = {
  title: fitTitle("Online-Auftrag – Zulassung jetzt beauftragen"),
  description:
    STRIPE_ENABLED
      ? `Beauftragen Sie Ihre Kfz-Zulassung online: Leistung wählen, Daten eingeben, sicher online bezahlen. Den Rest übernehmen wir. Bestellung in ${ZEIT.anfrage}.`
      : `Beauftragen Sie Ihre Kfz-Zulassung online: Leistung wählen, Daten eingeben, absenden – wir übernehmen den Rest. Unverbindliche Anfrage in ${ZEIT.anfrage}.`,
  // Unsichtbare Markierung für die Deploy-Prüfung (.github/workflows/deploy.yml):
  // hängt nur am Schalter, nicht an Texten oder Design. Bitte nicht entfernen.
  other: { "kfz-zahlung": STRIPE_ENABLED ? "online" : "aus" },
};

export default function AuftragPage() {
  return (
    <section className="bg-canvas pb-16 pt-5 sm:pb-20 sm:pt-11">
      <div className="container-page">
        <h1 className="h-seite text-navy">
          Online-Auftrag
        </h1>
        <p className="mt-2 max-w-2xl text-base leading-relaxed text-ink-700 sm:mt-3 sm:text-lg">
          {STRIPE_ENABLED
            ? `${ZEIT.anfrage.replace("ca. ", "Ca. ")}: Leistung wählen, Angaben machen, sicher online bezahlen. Den Rest übernehmen wir.`
            : `${ZEIT.anfrage.replace("ca. ", "Ca. ")}, unverbindlich: Wir melden uns mit Ihrer Festpreis-Bestätigung und der Liste der nächsten Schritte.`}
        </p>
        {/* Der wichtigste Einwand zuerst: Es geht auch ohne Online-Ausweis. Am Handy nur der
            Kern, damit die Leistungsauswahl ohne Scrollen sichtbar beginnt. */}
        <p className="mt-3 flex max-w-[52rem] items-baseline gap-2.5 text-[0.9375rem] leading-relaxed text-ink-700 sm:mt-4 sm:text-[0.96875rem]">
          <Haken className="h-[0.75rem] w-[1rem] translate-y-px" />
          <span>
            <strong className="font-semibold text-navy">Keine eID? Kein Problem.</strong>{" "}
            <span className="max-sm:hidden">Wir übernehmen Ihre Zulassung bundesweit – auch</span>
            <span className="sm:hidden">Auch</span> ohne Online-Ausweis und ohne AusweisApp.
            <span className="max-sm:hidden"> Für die Vollmacht bestätigen Sie Ihre Identität einmalig digital.</span>
          </span>
        </p>
        <BehoerdenHinweis hell className="mt-4 max-w-[52rem] max-sm:p-3 max-sm:text-[0.875rem] sm:mt-5" />

        <div className="mt-6 sm:mt-8">
          <AuftragForm>
            <div className="border-t-2 border-navy pt-4">
              <h2 className="text-base font-bold text-navy">Lieber direkt chatten?</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-600">
                Senden Sie uns Ihre Anfrage formlos per WhatsApp – Fotos der Unterlagen genügen.
              </p>
              <TrackedLink
                href={whatsAppLink("Hallo KFZ-Zulassungsprofis, ich möchte eine Zulassung beauftragen.")}
                event="whatsapp_click"
                props={{ position: "auftrag_seitenleiste" }}
                external
                className="btn btn-wa btn-sm btn-block mt-4"
              >
                <WhatsAppIcon className="h-5 w-5" />
                WhatsApp öffnen
              </TrackedLink>
              <p className="mt-3 text-[0.9375rem] text-ink-700">
                Oder anrufen:{" "}
                <TrackedLink
                  href={`tel:${site.contact.phone.replace(/\s/g, "")}`}
                  event="phone_click"
                  props={{ position: "auftrag_seitenleiste" }}
                  className="link"
                >
                  {site.contact.phoneDisplay}
                </TrackedLink>
              </p>
            </div>
            <ul className="liste text-[15px] leading-relaxed text-ink-700">
              <li className="py-3">Antwort innerhalb unserer Servicezeiten ({site.contact.hours}).</li>
              <li className="py-3">
                Ihre Daten werden verschlüsselt übertragen und ausschließlich zur Auftragsabwicklung verwendet.
              </li>
            </ul>
          </AuftragForm>
        </div>
      </div>
    </section>
  );
}
