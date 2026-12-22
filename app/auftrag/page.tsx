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
import { Antwortzeit } from "@/components/feiertage/Sonderzeit";
import { sonderzeitPhase } from "@/lib/servicezeit";

/** Stand der Feiertags-Sonderzeit beim Bau; im Browser rechnet <Antwortzeit> selbst nach. */
const SONDER_PHASE = sonderzeitPhase(new Date());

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
    <section className="bg-canvas pb-16 pt-3 sm:pb-20 sm:pt-11">
      <div className="container-page">
        {/* Am Handy nur Überschrift und Formular: Alle Leistungen mit Preis sollen ohne Scrollen zu sehen
            sein. Einleitung und Hinweise stehen dort unter dem Formular. */}
        <h1 className="h-seite text-navy max-sm:text-[1.375rem] max-[359px]:text-[1.1875rem]">Zulassung online beauftragen</h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-700 max-sm:hidden">
          {STRIPE_ENABLED
            ? `${ZEIT.anfrage.replace("ca. ", "Ca. ")}: Leistung wählen, Angaben machen, sicher online bezahlen. Den Rest übernehmen wir.`
            : `${ZEIT.anfrage.replace("ca. ", "Ca. ")}, unverbindlich: Wir melden uns mit Ihrer Festpreis-Bestätigung und der Liste der nächsten Schritte.`}
        </p>

        <div className="mt-3 sm:mt-8">
          <AuftragForm>
            <div className="border-t-2 border-navy pt-4">
              <h2 className="text-base font-bold text-navy">Fragen vor der Bestellung?</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-600">
                Schreiben Sie uns oder rufen Sie an. Wir antworten <Antwortzeit beimBau={SONDER_PHASE} />.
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
          </AuftragForm>
        </div>

        <div className="mt-8 max-w-[52rem] sm:mt-10">
          <p className="flex items-baseline gap-2.5 text-[0.96875rem] leading-relaxed text-ink-700">
            <Haken className="h-[0.75rem] w-[1rem] translate-y-px" />
            <span>
              <strong className="font-semibold text-navy">Keine eID? Kein Problem.</strong> Wir übernehmen Ihre Zulassung bundesweit –
              auch ohne Online-Ausweis und ohne AusweisApp. Für die Vollmacht bestätigen Sie Ihre Identität einmalig digital.
            </span>
          </p>
          <p className="mt-3 flex items-baseline gap-2.5 text-[0.96875rem] leading-relaxed text-ink-700">
            <Haken className="h-[0.75rem] w-[1rem] translate-y-px" />
            <span>Ihre Daten werden verschlüsselt übertragen und ausschließlich zur Auftragsabwicklung verwendet.</span>
          </p>
          <BehoerdenHinweis hell className="mt-5" />
        </div>
      </div>
    </section>
  );
}
