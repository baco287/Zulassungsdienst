"use client";

import { Erreichbar } from "@/components/feiertage/Sonderzeit";
import { brauchtVollmacht, unserTeil } from "@/lib/naechsteSchritte";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { followUpWhatsAppLink } from "@/lib/order";
import { zahlungAbfragen, type ZahlungAuskunft } from "@/lib/zahlungsstand";
import { bestellungErledigt, leseZugang, schreibeZugang } from "@/lib/auftragSpeicher";
import { getService } from "@/lib/services";
import { site } from "@/lib/site";
import { track } from "@/lib/analytics";
import { dankeSeite, zahlungMelden } from "@/lib/metaPixel";
import { adsBezahlt } from "@/lib/googleAds";
import NummernKarte from "../auftrag/NummernKarte";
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
      // Google Ads zählt nur Geld, das da ist: „wartet“ (Bank hat noch nicht bestätigt) wird nicht gemeldet.
      if (zurueckVonStripe && e.ok && e.stand === "bezahlt") adsBezahlt(e.reference || a.ref, e.betrag);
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
      <div className="aufruf min-h-[34rem] content-start" role="status">
        <div>
          <Loader2 className="h-9 w-9 animate-spin" aria-hidden />
          <h1 className="aufruf-titel mt-5">Wir prüfen den Stand Ihrer Zahlung …</h1>
        </div>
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
            : "Laden Sie jetzt Ihre Unterlagen hoch, dann können wir beginnen.",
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

  const leistung = getService(auskunft.leistung)?.name;
  const zeilen = [
    ...(leistung ? [{ name: "Leistung", wert: leistung }] : []),
    ...(betrag ? [{ name: fertig ? "Bezahlt" : "Betrag", wert: betrag }] : []),
  ];

  return (
    <div className="aufruf min-h-[34rem] content-start">
      <div>
        <h1 ref={titel} tabIndex={-1} className="aufruf-titel focus:outline-none">
          {inhalt.titel}
        </h1>
        <p className="mt-4 max-w-[36em] text-[1.0625rem] leading-relaxed lg:mt-6 lg:text-lg">{inhalt.text}</p>
      </div>

      <NummernKarte nummer={ref} zeilen={zeilen}>
        {offen && aufruf.link && (
          <button type="button" onClick={bezahlen} disabled={laedt} className="btn btn-primary btn-lg btn-block">
            {laedt && <Loader2 className="h-5 w-5 animate-spin" aria-hidden />}
            Jetzt sicher bezahlen
          </button>
        )}
        {fehler && (
          <p className="text-[0.9375rem] font-semibold text-danger" role="alert">
            {fehler}
          </p>
        )}
        {fertig && !allesDa && (
          <Link href={`/unterlagen/?ref=${ref}`} className="btn btn-primary btn-lg btn-block">
            Unterlagen hochladen
          </Link>
        )}
        {!auskunft.ok && (aufruf.sitzung || aufruf.link) && (
          <button type="button" onClick={() => void pruefen(aufruf)} className="btn btn-primary btn-lg btn-block">
            Noch einmal prüfen
          </button>
        )}
        <a href={followUpWhatsAppLink(ref || "ohne Auftragsnummer")} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-block">
          <WhatsAppIcon className="h-5 w-5" color="brand" />
          {fertig && !allesDa ? "Per WhatsApp senden" : "Per WhatsApp melden"}
        </a>
        <p className="text-[0.9375rem] leading-relaxed text-ink-800">
          Oder anrufen:{" "}
          <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="link whitespace-nowrap">
            {site.contact.phoneDisplay}
          </a>
          , per E-Mail:{" "}
          <a href={`mailto:${site.contact.email}`} className="link whitespace-nowrap">
            {site.contact.email}
          </a>
        </p>
      </NummernKarte>

      {(fertig || (offen && aufruf.link)) && (
        <div className="aufruf-danach">
          {!allesDa && (
            <ol className="folge folge-gross" aria-label="So geht es weiter">
              {[
                ...(offen ? ["Sie bezahlen sicher über Stripe und bekommen die Bestätigung per E‑Mail."] : []),
                offen
                  ? "Danach schicken Sie uns die Unterlagen als Handyfotos, per WhatsApp oder über die Upload-Seite."
                  : "Sie schicken die Unterlagen als Handyfotos, hier über die Upload-Seite oder per WhatsApp.",
                unserTeil(brauchtVollmacht(auskunft.leistung)),
              ].map((text, i) => (
                <li key={text}>
                  <span className="nummer" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="min-w-0">{text}</span>
                </li>
              ))}
            </ol>
          )}
          <p className="mt-6 text-[0.9375rem]">
            Wir sind für Sie da: <Erreichbar />.
          </p>
        </div>
      )}
    </div>
  );
}
