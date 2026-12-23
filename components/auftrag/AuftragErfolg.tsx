"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import NummernKarte from "./NummernKarte";
import WhatsAppIcon from "../WhatsAppIcon";
import { followUpWhatsAppLink, type SubmitResult } from "@/lib/order";
import { zahlungAbfragen, zahlungSeite } from "@/lib/zahlungsstand";
import { site } from "@/lib/site";
import { sonderzeitPhase } from "@/lib/servicezeit";
import { Antwortzeit } from "../feiertage/Sonderzeit";
import { track } from "@/lib/analytics";
import { dankeSeite } from "@/lib/metaPixel";

/**
 * Nach dem Absenden: Die Bestellung hat ihre Nummer. Drei Fälle:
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
    <div className="aufruf">
      <div>
        <h1 className="text-[1.0625rem] font-semibold">Zulassung online beauftragen</h1>
        <h2 tabIndex={-1} className="aufruf-titel mt-3 focus:outline-none">
          {bestellung ? "Ihre Bestellung ist eingegangen" : "Ihre Anfrage ist eingegangen"}
        </h2>

        {ergebnis.checkoutUrl && (
          <p className="mt-5 max-w-[34em] text-[1.0625rem] leading-relaxed">
            Wir öffnen jetzt die sichere Zahlungsseite.{" "}
            <a href={ergebnis.checkoutUrl} className="link">
              Falls nichts passiert, hier weiter
            </a>
            .
          </p>
        )}

        {ergebnis.zahlungFehler && (
          <div className="mt-5 max-w-[36em] text-[1.0625rem] leading-relaxed">
            <p role="alert">
              <strong className="font-semibold">Die Zahlung konnte gerade nicht gestartet werden.</strong> Ihre Bestellung ist trotzdem bei
              uns. Es wurde nichts abgebucht.
            </p>
            <p className="mt-3">
              Klappt es nicht, melden wir uns bei Ihnen. Oder rufen Sie uns an:{" "}
              <a
                href={`tel:${site.contact.phone.replace(/\s/g, "")}`}
                className="whitespace-nowrap link"
              >
                {site.contact.phoneDisplay}
              </a>
            </p>
          </div>
        )}

        {!bestellung && (
          <p className="mt-5 max-w-[34em] text-[1.0625rem] leading-relaxed">
            Wir melden uns <Antwortzeit beimBau={sonderzeitPhase(new Date())} /> mit der verbindlichen Festpreis-Bestätigung. Erst danach
            starten wir mit der Bearbeitung.
          </p>
        )}

        {!ergebnis.checkoutUrl && (
          <p className="mt-5 max-w-[34em] text-[0.9375rem] leading-relaxed">
            Unterlagen gehen auch per E-Mail mit Ihrer Auftragsnummer an{" "}
            <a href={`mailto:${site.contact.email}`} className="whitespace-nowrap link">
              {site.contact.email}
            </a>
            .
          </p>
        )}
      </div>

      <NummernKarte nummer={reference} zeilen={leistung ? [{ name: "Leistung", wert: leistung }] : []}>
        {!ergebnis.checkoutUrl && (
          <>
            {ergebnis.zahlungFehler && ergebnis.zahlungslink && (
              <button type="button" onClick={erneutBezahlen} disabled={laedt} className="btn btn-primary btn-lg btn-block">
                {laedt && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
                Zahlung erneut versuchen
              </button>
            )}
            {fehler && (
              <p className="text-[0.9375rem] font-semibold text-danger" role="alert">
                {fehler}
              </p>
            )}
            <Link
              href={`/unterlagen/?ref=${reference}`}
              className={`btn btn-lg btn-block ${ergebnis.zahlungFehler ? "btn-secondary" : "btn-primary"}`}
            >
              Unterlagen hochladen
            </Link>
            <a href={followUpWhatsAppLink(reference, leistung)} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-block">
              <WhatsAppIcon className="h-5 w-5" />
              Per WhatsApp weitermachen
            </a>
          </>
        )}
      </NummernKarte>
    </div>
  );
}
