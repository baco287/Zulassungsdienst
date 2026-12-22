"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Loader2 } from "lucide-react";
import SchildErledigt from "../ui/SchildErledigt";
import WhatsAppIcon from "../WhatsAppIcon";
import { followUpWhatsAppLink, type SubmitResult } from "@/lib/order";
import { zahlungAbfragen, zahlungSeite } from "@/lib/zahlungsstand";
import { site } from "@/lib/site";
import { sonderzeitPhase } from "@/lib/servicezeit";
import { Antwortzeit } from "../feiertage/Sonderzeit";
import { track } from "@/lib/analytics";
import { dankeSeite } from "@/lib/metaPixel";

/**
 * Nach dem Absenden. Drei Fälle:
 *   1. Weiterleitung zur Zahlungsseite läuft (checkoutUrl)
 *   2. Bestellung eingegangen, Zahlungsseite ließ sich nicht öffnen (zahlungFehler) – erneut versuchen
 *   3. Anfrage ohne Online-Zahlung eingegangen
 */
export default function AuftragErfolg({ ergebnis, leistung, slug }: { ergebnis: SubmitResult; leistung?: string; slug: string }) {
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const reference = ergebnis.reference ?? "";
  const bestellung = Boolean(ergebnis.checkoutUrl || ergebnis.zahlungFehler);

  // Einwilligungsfrage nach der Bestellung (components/Analytics.tsx). Nicht während der Weiterleitung zu Stripe.
  const weiterleitung = Boolean(ergebnis.checkoutUrl);
  useEffect(() => {
    if (weiterleitung) return;
    dankeSeite(true);
    return () => dankeSeite(false);
  }, [weiterleitung]);

  async function erneutBezahlen() {
    setLaedt(true);
    setFehler("");
    const a = await zahlungAbfragen({ link: ergebnis.zahlungslink, bezahlen: true });
    if (a.checkoutUrl) {
      track("payment_redirect", { service: slug, position: "erneut" });
      window.location.assign(a.checkoutUrl);
      return;
    }
    setLaedt(false);
    if (a.stand === "bezahlt" || a.stand === "wartet") {
      window.location.assign(zahlungSeite(reference, ergebnis.zahlungslink ?? ""));
      return;
    }
    setFehler(a.error ?? "Die Zahlungsseite lässt sich gerade nicht öffnen. Ihre Bestellung bleibt bestehen.");
  }

  return (
    <div className="mx-auto max-w-[44rem] rounded-[1.25rem] border-2 border-navy bg-white px-4 pb-8 pt-6 text-center sm:px-12 sm:pb-11 sm:pt-7">
      <SchildErledigt className="mx-auto h-auto w-[9rem] sm:w-[11rem]" />
      <h2 tabIndex={-1} className="h-abschnitt mt-4 text-navy focus:outline-none">
        {bestellung ? "Ihre Bestellung ist eingegangen" : "Ihre Anfrage ist eingegangen"}
      </h2>

      {ergebnis.checkoutUrl && (
        <p className="mt-4 text-[1.0625rem] font-semibold leading-relaxed text-navy">
          Wir öffnen jetzt die sichere Zahlungsseite.{" "}
          <a href={ergebnis.checkoutUrl} className="link">
            Falls nichts passiert, hier weiter
          </a>
          .
        </p>
      )}

      {ergebnis.zahlungFehler && (
        <div className="mt-5 rounded-lg border-2 border-hinweis-300 bg-hinweis-50 p-4 text-left sm:p-5">
          <p className="text-[1.0625rem] leading-relaxed text-hinweis-900" role="alert">
            <strong className="font-semibold">Die Zahlung konnte gerade nicht gestartet werden.</strong> Ihre Bestellung ist trotzdem
            bei uns. Es wurde nichts abgebucht.
          </p>
          {ergebnis.zahlungslink && (
            <button type="button" onClick={erneutBezahlen} disabled={laedt} className="btn btn-primary btn-block mt-4">
              {laedt && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
              Zahlung erneut versuchen
            </button>
          )}
          {fehler && (
            <p className="mt-3 text-[15px] font-medium text-hinweis-900" role="alert">
              {fehler}
            </p>
          )}
          <p className="mt-3 text-[15px] leading-relaxed text-hinweis-900">
            Klappt es nicht, melden wir uns bei Ihnen. Oder rufen Sie uns an:{" "}
            <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="link whitespace-nowrap">
              {site.contact.phoneDisplay}
            </a>
          </p>
        </div>
      )}

      {!bestellung && (
        <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-600">
          Wir melden uns <Antwortzeit beimBau={sonderzeitPhase(new Date())} /> mit der
          verbindlichen Festpreis-Bestätigung. Erst danach starten wir mit der Bearbeitung.
        </p>
      )}

      <div className="mt-6 inline-flex items-center gap-3 rounded-xl border border-line bg-canvas px-4 py-3.5 text-left sm:gap-5 sm:px-8">
        <FileText className="h-8 w-8 shrink-0 text-brand-600" strokeWidth={1.6} aria-hidden />
        <span className="flex flex-col">
          <span className="text-[0.9375rem] text-ink-600">Ihre Auftragsnummer</span>
          <span className="whitespace-nowrap font-display text-lg font-bold tracking-wide text-navy sm:text-2xl" translate="no">
            {reference}
          </span>
        </span>
      </div>

      {!ergebnis.checkoutUrl && (
        <>
          <Link
            href={`/unterlagen/?ref=${reference}`}
            className={`btn btn-lg mt-7 w-full max-w-[26rem] ${ergebnis.zahlungFehler ? "btn-secondary" : "btn-primary"}`}
          >
            Unterlagen hochladen
          </Link>
          <a
            href={followUpWhatsAppLink(reference, leistung)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-wa mt-3 w-full max-w-[26rem]"
          >
            <WhatsAppIcon className="h-5 w-5" />
            Per WhatsApp weitermachen
          </a>
          <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-600">
            Oder per E-Mail mit Ihrer Auftragsnummer an{" "}
            <a href={`mailto:${site.contact.email}`} className="link whitespace-nowrap">
              {site.contact.email}
            </a>
            .
          </p>
        </>
      )}
    </div>
  );
}
