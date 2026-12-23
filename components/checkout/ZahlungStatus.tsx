"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, Clock4, Loader2 } from "lucide-react";
import { followUpWhatsAppLink } from "@/lib/order";
import { zahlungAbfragen, type ZahlungAuskunft } from "@/lib/zahlungsstand";
import { bestellungErledigt, leseZugang, schreibeZugang } from "@/lib/auftragSpeicher";
import { getService } from "@/lib/services";
import { site } from "@/lib/site";
import { track } from "@/lib/analytics";
import { dankeSeite, zahlungMelden } from "@/lib/metaPixel";
import WhatsAppIcon from "../WhatsAppIcon";

/** Referenzen sehen aus wie KZP-20261130-AB2C (früher DZ-…). Alles andere wird nicht angezeigt. */
const REF_MUSTER = /^[A-Z]{1,4}-\d{8}-[A-Z0-9]{4}$/;

interface Aufruf {
  ref: string;
  /** Kennung der Stripe-Sitzung (Rückkehr nach der Zahlung). */
  sitzung: string;
  /** Signierter Zahlungslink (Abbruch oder Link aus der E-Mail). */
  link: string;
}

/**
 * Stand der Zahlung. Gefragt wird immer der Server (api/zahlung.php), der bei Stripe nachsieht –
 * die Adresszeile allein beweist nichts. Ist die Zahlung noch offen, lässt sie sich hier fortsetzen.
 *
 * Aufrufe: ?ref=…&session_id=cs_…            zurück von Stripe nach der Zahlung
 *          ?ref=…&abgebrochen=1#z=<Link>     Zahlungsseite verlassen
 *          ?ref=…#z=<Link>                   Link aus der Bestellbestätigung
 */
export default function ZahlungStatus() {
  const [aufruf, setAufruf] = useState<Aufruf | null>(null);
  const [auskunft, setAuskunft] = useState<ZahlungAuskunft | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState("");
  const gezaehlt = useRef(false);
  const titel = useRef<HTMLHeadingElement>(null);

  const pruefen = useCallback(async (a: Aufruf) => {
    setAuskunft(null);
    const ergebnis =
      a.sitzung || a.link
        ? await zahlungAbfragen(a.sitzung ? { sitzung: a.sitzung } : { link: a.link })
        : { ok: false, stand: "unbekannt" as const, reference: "", betrag: "", leistung: "" };
    if (ergebnis.ok && ["bezahlt", "wartet", "erstattet"].includes(ergebnis.stand)) {
      bestellungErledigt(ergebnis.reference || a.ref);
    }
    setAuskunft(ergebnis);
    return ergebnis;
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const h = new URLSearchParams(window.location.hash.slice(1));
    const roh = p.get("ref") ?? "";
    const a: Aufruf = {
      ref: REF_MUSTER.test(roh) ? roh : "",
      sitzung: p.get("session_id") ?? h.get("s") ?? "",
      link: h.get("z") ?? "",
    };
    const abgebrochen = p.get("abgebrochen") === "1";
    const zurueckVonStripe = p.has("session_id");
    if (a.sitzung || a.link) schreibeZugang(a);
    else {
      const z = leseZugang();
      if (z && z.ref === a.ref) Object.assign(a, { sitzung: z.sitzung ?? "", link: z.link ?? "" });
    }
    // Die Kennung sofort aus der Adresse nehmen: Werbe- und Messdienste lesen die ganze Adresse mit,
    // auch den Teil hinter „#“. Neuladen funktioniert über den Zwischenspeicher im Tab weiter.
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${a.ref ? `?ref=${a.ref}` : ""}`);
    setAufruf(a);
    void pruefen(a).then((e) => {
      if (gezaehlt.current) return;
      gezaehlt.current = true;
      if (abgebrochen) track("payment_cancelled", { reason: e.stand });
      else if (zurueckVonStripe) track("payment_returned", { reason: e.stand });
      // Purchase nur, wenn der Server die Zahlung bei Stripe bestätigt hat.
      if (zurueckVonStripe && e.ok && (e.stand === "bezahlt" || e.stand === "wartet")) zahlungMelden(e.reference || a.ref);
    });
  }, [pruefen]);

  // Das Ergebnis erscheint nach dem Laden: Fokus auf die Überschrift, damit es vorgelesen wird.
  useEffect(() => {
    if (auskunft) titel.current?.focus({ preventScroll: true });
  }, [auskunft]);

  // Die Frage nach der Einwilligung („Danke für deine Bestellung!“) erst, wenn bezahlt ist. Solange die Zahlung offen
  // ist, läge das Fenster über dem Knopf „Jetzt sicher bezahlen“ (components/Analytics.tsx).
  const bezahltOderUnterwegs = Boolean(auskunft?.ok && (auskunft.stand === "bezahlt" || auskunft.stand === "wartet"));
  useEffect(() => {
    if (!bezahltOderUnterwegs) return;
    dankeSeite(true);
    return () => dankeSeite(false);
  }, [bezahltOderUnterwegs]);

  async function bezahlen() {
    if (!aufruf) return;
    setLaedt(true);
    setFehler("");
    const a = await zahlungAbfragen({ link: aufruf.link, bezahlen: true });
    if (a.checkoutUrl) {
      track("payment_redirect", { service: a.leistung, position: "fortsetzen" });
      window.location.assign(a.checkoutUrl);
      return;
    }
    setLaedt(false);
    if (a.ok) setAuskunft(a);
    else setFehler(a.error ?? "Die Zahlungsseite lässt sich gerade nicht öffnen. Ihre Bestellung bleibt bestehen.");
  }

  if (!aufruf || !auskunft) {
    return (
      <div className="mx-auto flex min-h-[26rem] max-w-[44rem] flex-col items-center justify-center rounded-[1.25rem] border-2 border-navy bg-white px-5" role="status">
        <Loader2 className="h-9 w-9 animate-spin text-brand-600" aria-hidden />
        <h1 className="mt-4 text-center text-[1.0625rem] font-normal text-ink-700">Wir prüfen den Stand Ihrer Zahlung …</h1>
      </div>
    );
  }

  const ref = auskunft.reference || aufruf.ref;
  const { stand, betrag } = auskunft;
  const offen = auskunft.ok && ["offen", "abgelaufen", "fehlgeschlagen"].includes(stand);
  const fertig = auskunft.ok && (stand === "bezahlt" || stand === "wartet");
  // Abmeldung mit allen Codes und FIN: Es fehlt nichts, also nicht noch einmal nach Unterlagen fragen.
  const allesDa = fertig && auskunft.codes === true && auskunft.leistung === "abmeldung";

  const inhalt =
    auskunft.ok && stand === "bezahlt"
      ? {
          titel: "Vielen Dank, Ihre Zahlung ist eingegangen",
          text: allesDa
            ? "Ihre Sicherheitscodes und die Fahrgestellnummer haben wir. Sie müssen nichts weiter tun. Wir melden uns, falls etwas fehlt."
            : `Laden Sie jetzt Ihre Unterlagen hoch, dann können wir beginnen. Wir arbeiten ${site.contact.hours}.`,
        }
      : auskunft.ok && stand === "wartet"
        ? {
            titel: "Ihre Zahlung ist unterwegs",
            text: `Ihre Bank muss die Zahlung noch bestätigen. Bitte bezahlen Sie nicht noch einmal.${allesDa ? "" : " Ihre Unterlagen können Sie schon hochladen."}`,
          }
        : auskunft.ok && stand === "erstattet"
          ? { titel: "Ihre Zahlung wurde erstattet", text: "Der Betrag geht auf das Zahlungsmittel zurück, mit dem Sie bezahlt haben." }
          : offen
            ? {
                titel: stand === "fehlgeschlagen" ? "Die Zahlung hat nicht geklappt" : "Ihre Bestellung ist noch nicht bezahlt",
                text: aufruf.link
                  ? "Sie müssen nichts neu eingeben. Wir beginnen, sobald die Zahlung da ist."
                  : "Ihre Bestellung ist bei uns. Den Link zum Bezahlen finden Sie in Ihrer Bestellbestätigung per E-Mail.",
              }
            : {
                titel: "Wir konnten den Stand gerade nicht prüfen",
                text: `${auskunft.error ? `${auskunft.error} ` : ""}Haben Sie schon bezahlt, zahlen Sie bitte nicht noch einmal. Sie bekommen eine E-Mail, sobald die Zahlung bei uns ist.`,
              };

  const Symbol = auskunft.ok && (stand === "bezahlt" || stand === "erstattet") ? CircleCheck : stand === "wartet" ? Clock4 : CircleAlert;

  return (
    <div className="mx-auto min-h-[26rem] max-w-[44rem] rounded-[1.25rem] border-2 border-navy bg-white px-4 pb-8 pt-6 text-center sm:px-10 sm:pt-7">
      <Symbol
        className={`mx-auto h-12 w-12 sm:h-14 sm:w-14 ${Symbol === CircleCheck ? "text-accent-600" : Symbol === Clock4 ? "text-brand-600" : "text-hinweis-900"}`}
        strokeWidth={1.8}
        aria-hidden
      />
      <h1 ref={titel} tabIndex={-1} className="h-abschnitt mt-4 text-navy focus:outline-none">
        {inhalt.titel}
      </h1>
      <p className="mx-auto mt-4 max-w-[36rem] text-[1.0625rem] leading-relaxed text-ink-600">{inhalt.text}</p>

      {offen && aufruf.link && (
        <button type="button" onClick={bezahlen} disabled={laedt} className="btn btn-primary btn-lg mt-6 w-full max-w-[26rem]">
          {laedt && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
          Jetzt sicher bezahlen
        </button>
      )}
      {fehler && (
        <p className="mx-auto mt-3 max-w-[26rem] text-[15px] font-medium text-danger" role="alert">
          {fehler}
        </p>
      )}
      {fertig && !allesDa && (
        <Link href={`/unterlagen/?ref=${ref}`} className="btn btn-primary btn-lg mt-6 w-full max-w-[26rem]">
          Unterlagen hochladen
        </Link>
      )}
      {!auskunft.ok && (aufruf.sitzung || aufruf.link) && (
        <button type="button" onClick={() => void pruefen(aufruf)} className="btn btn-primary btn-lg mt-6 w-full max-w-[26rem]">
          Noch einmal prüfen
        </button>
      )}

      <a
        href={followUpWhatsAppLink(ref || "ohne Auftragsnummer")}
        target="_blank"
        rel="noopener noreferrer"
        className="btn btn-wa mt-3 w-full max-w-[26rem]"
      >
        <WhatsAppIcon className="h-5 w-5" />
        {fertig && !allesDa ? "Unterlagen per WhatsApp senden" : "Per WhatsApp melden"}
      </a>
      {ref && (
        <dl className="mx-auto mt-6 grid max-w-[26rem] gap-y-2 rounded-xl border border-line bg-canvas px-4 py-3.5 text-left text-[0.9375rem]">
          <div className="flex items-baseline justify-between gap-x-4">
            <dt className="text-ink-600">Auftragsnummer</dt>
            <dd className="whitespace-nowrap text-right font-semibold text-navy" translate="no">
              {ref}
            </dd>
          </div>
          {getService(auskunft.leistung) && (
            <div className="flex items-baseline justify-between gap-x-4">
              <dt className="text-ink-600">Leistung</dt>
              <dd className="text-right font-semibold text-navy">{getService(auskunft.leistung)?.name}</dd>
            </div>
          )}
          {betrag && (
            <div className="flex items-baseline justify-between gap-x-4">
              <dt className="text-ink-600">{fertig ? "Bezahlt" : "Betrag"}</dt>
              <dd className="text-right font-semibold tabular-nums text-navy">{betrag}</dd>
            </div>
          )}
        </dl>
      )}

      <p className="mt-4 text-[0.9375rem] leading-relaxed text-ink-600">
        Oder anrufen:{" "}
        <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="link whitespace-nowrap">
          {site.contact.phoneDisplay}
        </a>
        , per E-Mail:{" "}
        <a href={`mailto:${site.contact.email}`} className="link whitespace-nowrap">
          {site.contact.email}
        </a>
      </p>
    </div>
  );
}
