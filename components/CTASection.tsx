import { ArrowRight } from "lucide-react";
import { whatsAppLink } from "@/lib/site";
import { Erreichbar } from "./feiertage/Sonderzeit";
import WhatsAppIcon from "./WhatsAppIcon";
import TrackedLink from "./TrackedLink";

interface Props {
  title?: string;
  text?: string;
  primaryLabel?: string;
  primaryHref?: string;
  secondaryLabel?: string;
  /** Vorbelegter Text der WhatsApp-Nachricht. */
  whatsAppText?: string;
  /** Zeile unter dem Text; ohne Angabe die Servicezeiten. */
  zeiten?: string;
}

/**
 * Abschluss am Seitenende – auf der Startseite und allen Unterseiten derselbe
 * Baustein, nur der Text lässt sich anpassen. Ein heller Kasten mit runden Ecken.
 */
export default function CTASection({
  title = "Bereit für Ihre Zulassung? Wir übernehmen den Rest.",
  text = "Starten Sie den Auftrag online oder stellen Sie uns Ihre Frage direkt per WhatsApp – wir melden uns innerhalb unserer Servicezeiten.",
  primaryLabel = "Jetzt Auftrag starten",
  primaryHref = "/auftrag/",
  secondaryLabel = "Per WhatsApp fragen",
  whatsAppText = "Hallo KFZ-Zulassungsprofis, ich habe eine Frage zur Kfz-Zulassung.",
  zeiten,
}: Props) {
  return (
    <section className="bg-white py-14 sm:py-16 lg:py-24" aria-labelledby="cta-title">
      <div className="container-page">
        <div data-ein className="abschluss">
          <div>
            <h2 id="cta-title" className="h-abschnitt text-navy">
              {/* Zwei Sätze stehen auf zwei Zeilen */}
              {title.split(/(?<=\?) /).map((satz, i) => (
                <span key={i} className="block">
                  {satz}{" "}
                </span>
              ))}
            </h2>
            <p className="mt-3 max-w-[38em] text-[1.0625rem] leading-relaxed text-ink-700">{text}</p>
            <p className="mt-3 text-[0.9375rem] text-ink-600">{zeiten ?? <>Servicezeiten: <Erreichbar /></>}</p>
          </div>
          <div className="flex flex-col gap-3">
            <TrackedLink
              href={primaryHref}
              event="cta_click"
              props={{ position: "cta_abschnitt" }}
              className="btn btn-primary btn-lg"
            >
              {primaryLabel}
              <ArrowRight className="btn-pfeil" aria-hidden />
            </TrackedLink>
            <TrackedLink
              href={whatsAppLink(whatsAppText)}
              event="whatsapp_click"
              props={{ position: "cta_abschnitt" }}
              external
              className="btn btn-secondary btn-lg"
            >
              <WhatsAppIcon className="h-5 w-5" color="brand" />
              {secondaryLabel}
            </TrackedLink>
          </div>
        </div>
      </div>
    </section>
  );
}
