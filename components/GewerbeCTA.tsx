import { site, whatsAppLink } from "@/lib/site";
import WhatsAppIcon from "./WhatsAppIcon";
import TrackedLink from "./TrackedLink";
import GewerbeFormular from "./GewerbeFormular";

/**
 * Angebotsanfrage für Betriebe: Formular mit Zustellung ins Postfach, daneben Telefon und WhatsApp.
 * Gleiche Form wie der Abschluss der übrigen Seiten (Tafel mit blauem Band).
 */
export default function GewerbeCTA({ context }: { context?: string }) {
  return (
    <section id="gewerbe-anfrage" className="scroll-mt-24 py-14 sm:py-20" aria-labelledby="gewerbe-cta-title">
      <div className="container-page">
        <div className="tafel tafel-breit">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 gap-y-7 px-4 py-7 sm:px-9 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:px-11 lg:py-12">
            <div>
              <h2 id="gewerbe-cta-title" className="h-abschnitt text-navy">
                Individuelles Angebot anfordern
              </h2>
              <p className="mt-3.5 max-w-[40em] text-lg leading-relaxed text-ink-600">
                Nennen Sie uns Ihr ungefähres Monatsvolumen. Sie erhalten kurzfristig eine transparente Preisliste
                mit Gewerbekonditionen. Ohne Grundgebühr, ohne Vertragsbindung.
              </p>
              <p className="mt-5 text-[0.9375rem] text-ink-600">
                Lieber sprechen?{" "}
                <TrackedLink
                  href={`tel:${site.contact.phone.replace(/\s/g, "")}`}
                  event="phone_click"
                  props={{ position: "gewerbe_cta" }}
                  className="link"
                >
                  {site.contact.phoneDisplay}
                </TrackedLink>
                , {site.contact.hours}
              </p>
              <TrackedLink
                event="whatsapp_click"
                props={{ position: "gewerbe_cta" }}
                href={whatsAppLink(
                  `Hallo KFZ-Zulassungsprofis, wir interessieren uns für Gewerbekonditionen${context ? ` (${context})` : ""}.`,
                )}
                external
                className="btn btn-secondary mt-4"
              >
                <WhatsAppIcon className="h-5 w-5" color="brand" />
                Per WhatsApp anfragen
              </TrackedLink>
            </div>
            <GewerbeFormular branche={context} />
          </div>
        </div>
      </div>
    </section>
  );
}
