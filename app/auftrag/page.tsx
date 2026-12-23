import type { Metadata } from "next";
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

/**
 * Direktlink (?leistung=…) oder Entwurf im Tab: Das fertige HTML zeigt Schritt 1, das Formular öffnet
 * aber gleich einen späteren. Bis dahin bleibt die Liste unsichtbar, sonst springt das Bild
 * (app/auftrag.css, `.auftrag-direkt`; nach drei Sekunden erscheint sie in jedem Fall).
 */
const DIREKT = `try{if(/[?&]leistung=/.test(location.search)||sessionStorage.getItem("kzp:auftrag:v2"))document.documentElement.classList.add("auftrag-direkt")}catch(e){}`;

export default function AuftragPage() {
  return (
    <div className="auftrag-seite bg-canvas pb-14 sm:pb-20">
      <script dangerouslySetInnerHTML={{ __html: DIREKT }} />
      <div className="container-page">
        <AuftragForm
          kopf={
            <>
              {/* Am Handy nur die Überschrift: Alle Leistungen mit Preis sollen ohne Scrollen zu sehen sein. */}
              <h1 className="auftrag-titel">Zulassung online beauftragen</h1>
              <p className="mt-3 max-w-[34em] text-[1.0625rem] leading-relaxed max-sm:hidden">
                {STRIPE_ENABLED
                  ? `${ZEIT.anfrage.replace("ca. ", "Ca. ")} für das Formular: Leistung wählen, Angaben machen, sicher online bezahlen. Den Rest übernehmen wir.`
                  : `${ZEIT.anfrage.replace("ca. ", "Ca. ")} für das Formular, unverbindlich: Wir melden uns mit Ihrer Festpreis-Bestätigung und der Liste der nächsten Schritte.`}
              </p>
            </>
          }
          hilfe={
            <div className="text-[0.9375rem] leading-relaxed text-ink-700">
              <p className="text-[1.125rem] font-bold leading-snug text-navy">Fragen vor der Bestellung?</p>
              <p className="mt-1.5">
                Schreiben Sie uns oder rufen Sie an. Wir antworten <Antwortzeit beimBau={SONDER_PHASE} />.
              </p>
              <p className="mt-1 flex flex-wrap gap-x-5">
                <TrackedLink
                  href={whatsAppLink("Hallo KFZ-Zulassungsprofis, ich möchte eine Zulassung beauftragen.")}
                  event="whatsapp_click"
                  props={{ position: "auftrag_seitenleiste" }}
                  external
                  className="link inline-flex min-h-11 items-center gap-1.5"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  WhatsApp öffnen
                </TrackedLink>
                <TrackedLink
                  href={`tel:${site.contact.phone.replace(/\s/g, "")}`}
                  event="phone_click"
                  props={{ position: "auftrag_seitenleiste" }}
                  className="link inline-flex min-h-11 items-center"
                >
                  {site.contact.phoneDisplay}
                </TrackedLink>
              </p>
            </div>
          }
        />

        <div className="mt-10 max-w-[52rem] border-t border-line pt-6 text-[0.9375rem] leading-relaxed text-ink-700 sm:mt-14">
          <p>
            <strong className="font-semibold text-navy">Keine eID? Kein Problem.</strong> Wir übernehmen Ihre Zulassung bundesweit – auch
            ohne Online-Ausweis und ohne AusweisApp. Für die Vollmacht bestätigen Sie Ihre Identität einmalig digital.
          </p>
          <p className="mt-3">Ihre Daten werden verschlüsselt übertragen und ausschließlich zur Auftragsabwicklung verwendet.</p>
          <BehoerdenHinweis schlicht className="mt-3" />
        </div>
      </div>
    </div>
  );
}
