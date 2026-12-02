"use client";

import { useEffect, useState } from "react";
import { CircleCheck, CircleAlert } from "lucide-react";
import { followUpWhatsAppLink } from "@/lib/order";
import { site } from "@/lib/site";
import { track } from "@/lib/analytics";
import WhatsAppIcon from "../WhatsAppIcon";

type Zustand = { ref: string; abgebrochen: boolean } | null;

/** Referenzen sehen aus wie KZP-20261130-AB2C (früher DZ-…). Alles andere wird nicht angezeigt. */
const REF_MUSTER = /^[A-Z]{1,4}-\d{8}-[A-Z0-9]{4}$/;

/**
 * Status nach der Rückkehr von Stripe. Liest die Adresszeile erst im Browser –
 * die Seite ist ein statischer Export ohne Server-Rendering je Anfrage.
 */
export default function ZahlungStatus() {
  const [zustand, setZustand] = useState<Zustand>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const ref = p.get("ref") ?? "";
    const abgebrochen = p.get("abgebrochen") === "1";
    setZustand({ ref: REF_MUSTER.test(ref) ? ref : "", abgebrochen });
    track(abgebrochen ? "payment_cancelled" : "payment_returned", {});
  }, []);

  if (!zustand) return <div className="min-h-[20rem]" aria-busy="true" />;

  const { ref, abgebrochen } = zustand;

  return (
    <div className="mx-auto max-w-[44rem] rounded-[1.25rem] border-2 border-navy bg-white px-5 pb-8 pt-7 text-center sm:px-10">
      {abgebrochen ? (
        <CircleAlert className="mx-auto h-14 w-14 text-hinweis-900" strokeWidth={1.8} aria-hidden />
      ) : (
        <CircleCheck className="mx-auto h-14 w-14 text-accent-600" strokeWidth={1.8} aria-hidden />
      )}
      <h1 className="h-abschnitt mt-4 text-navy">
        {abgebrochen ? "Zahlung nicht abgeschlossen" : "Vielen Dank für Ihre Zahlung"}
      </h1>
      <p className="mx-auto mt-4 max-w-[36rem] text-[1.0625rem] leading-relaxed text-ink-600">
        {abgebrochen
          ? "Ihre Bestellung ist bei uns eingegangen, die Zahlung aber noch offen. Wir melden uns bei Ihnen und senden Ihnen einen neuen Zahlungslink. Oder schreiben Sie uns direkt per WhatsApp."
          : `Ihre Bestellung und Ihre Zahlung sind bei uns eingegangen. Wir beginnen mit der Bearbeitung und melden uns innerhalb unserer Servicezeiten (${site.contact.hours}).`}
      </p>

      {ref && (
        <p className="mt-6 text-[0.9375rem] text-ink-600">
          Ihre Referenz:{" "}
          <span className="font-display text-lg font-bold tracking-wide text-navy" translate="no">
            {ref}
          </span>
        </p>
      )}

      <a
        href={followUpWhatsAppLink(ref || "ohne Referenz")}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-wa btn-lg mt-7 w-full max-w-[26rem] gap-2"
      >
        <WhatsAppIcon className="h-5 w-5" />
        {abgebrochen ? "Per WhatsApp melden" : "Unterlagen per WhatsApp senden"}
      </a>
      <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-600">
        Oder per E-Mail an{" "}
        <a href={`mailto:${site.contact.email}`} className="link whitespace-nowrap">
          {site.contact.email}
        </a>
        .
      </p>
    </div>
  );
}
