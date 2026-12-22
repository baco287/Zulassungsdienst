"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { Loader2, Lock, Phone } from "lucide-react";
import BehoerdenHinweis from "../BehoerdenHinweis";
import PaymentMethods from "../checkout/PaymentMethods";
import WhatsAppIcon from "../WhatsAppIcon";
import { Auswahlzeile, FieldError, Textfeld } from "./Felder";
import { ERSTATTUNG_KURZ } from "@/lib/payment";
import { site, whatsAppLink } from "@/lib/site";
import type { Auswahl } from "@/lib/auftragSpeicher";
import type { CodeArt } from "@/lib/codes";
import type { OrderRequest } from "@/lib/types";

export type BestellFehler = Partial<
  Record<keyof OrderRequest | `code_${CodeArt}` | "firma" | "sofortbeginn" | "summe" | "contact" | "dateien", string>
>;

interface Props {
  values: OrderRequest;
  auswahl: Auswahl;
  fehler: BestellFehler;
  setze: <K extends keyof OrderRequest>(feld: K, wert: OrderRequest[K]) => void;
  onAuswahl: (teil: Partial<Auswahl>) => void;
  sofortbeginn: boolean;
  onSofortbeginn: (an: boolean) => void;
  /** Bezahlung direkt bei der Bestellung (sonst Anfrage mit Festpreis-Bestätigung). */
  online: boolean;
  sendet: boolean;
  /** Leistung und Gesamtpreis – steht unmittelbar über dem Bestellknopf. */
  uebersicht: ReactNode;
  /** Meldung, wenn das Absenden gescheitert ist. */
  meldung?: ReactNode;
  /** Für die Leistung ist eine Vollmacht nötig (Zulassungen; nicht bei der Abmeldung). */
  mitVollmacht: boolean;
  onZurueck: () => void;
}

/** Schritt 3: Kontaktdaten, Einwilligungen, Übersicht und Bestellknopf. */
export default function SchrittBestellung({
  values,
  auswahl,
  fehler,
  setze,
  onAuswahl,
  sofortbeginn,
  onSofortbeginn,
  online,
  sendet,
  uebersicht,
  meldung,
  mitVollmacht,
  onZurueck,
}: Props) {
  const gewerbe = values.audience === "gewerblich";
  // Was nach dem Klick passiert, in drei Zeilen. Wer im letzten Schritt aufhört, sieht sonst nur
  // Pflichtfelder und eine Zahlung, aber nicht, wie es weitergeht (Analytics 17.–22.12.2026).
  const ablauf = [
    online
      ? "Sie bezahlen sicher über Stripe und bekommen die Bestätigung per E‑Mail."
      : "Wir schicken Ihnen eine verbindliche Festpreis-Bestätigung.",
    "Ihre Unterlagen schicken Sie danach als Handyfotos, per WhatsApp oder über die Upload-Seite.",
    mitVollmacht
      ? "Wir prüfen alles und erledigen den Rest bei der Behörde. Für die Vollmacht bestätigen Sie einmal digital Ihre Identität, den Link schicken wir Ihnen."
      : "Wir prüfen alles und erledigen den Rest bei der Behörde.",
  ];
  return (
    <div>
      <h2 tabIndex={-1} className="text-[1.375rem] font-bold leading-tight text-navy focus:outline-none sm:text-2xl">
        {online ? "Kontakt und Bestellung" : "Kontakt und Anfrage"}
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-600">Felder mit * sind Pflichtfelder.</p>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Textfeld
          id="name"
          className="sm:col-span-2"
          label="Vor- und Nachname"
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          required
          value={values.name}
          onWert={(w) => setze("name", w)}
          fehler={fehler.name}
        />
        <Textfeld
          id="phone"
          label="Telefon / WhatsApp"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="next"
          required
          value={values.phone}
          onWert={(w) => setze("phone", w)}
          fehler={fehler.phone ?? fehler.contact}
          hinweis="Nur für Rückfragen zu Ihrem Auftrag."
        />
        <Textfeld
          id="email"
          label="E-Mail-Adresse"
          zusatz={online ? undefined : "freiwillig"}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="done"
          required={online}
          value={values.email}
          onWert={(w) => setze("email", w)}
          fehler={fehler.email}
          hinweis={online ? "Hierhin schicken wir Ihre Bestellbestätigung." : undefined}
        />
      </div>

      <div className="mt-5">
        <Auswahlzeile
          typ="checkbox"
          name="audience"
          id="audience"
          checked={gewerbe}
          onChange={(an) => setze("audience", an ? "gewerblich" : "privat")}
          titel="Ich beauftrage für ein Autohaus oder Gewerbe"
        >
          {gewerbe ? "Sie erhalten eine Festpreis-Bestätigung und zahlen auf Rechnung." : undefined}
        </Auswahlzeile>
        {gewerbe && (
          <Textfeld
            id="firma"
            className="mt-4"
            label="Firma"
            type="text"
            autoComplete="organization"
            required
            value={auswahl.firma}
            onWert={(firma) => onAuswahl({ firma })}
            fehler={fehler.firma}
          />
        )}
      </div>

      <details className="mt-5 rounded-lg border border-ink-300 bg-white" open={Boolean(fehler.zip) || undefined}>
        <summary className="flex min-h-[3.25rem] cursor-pointer items-center px-4 text-[15px] font-semibold text-navy">
          Fahrzeug, Wohnort oder Anmerkung ergänzen
        </summary>
        <div className="border-t border-line p-4">
          <p className="text-sm leading-relaxed text-ink-600">Freiwillig. Es beschleunigt die Vorbereitung, kann aber auch später folgen.</p>
          <Textfeld
            id="vehicle"
            className="mt-4"
            label="Fahrzeug und Kennzeichen"
            type="text"
            autoComplete="off"
            value={values.vehicle}
            onWert={(w) => setze("vehicle", w)}
            placeholder="z. B. VW Golf, B-AB 1234"
          />
          <div className="mt-4 grid grid-cols-[7.5rem_1fr] gap-3 sm:gap-4">
            <Textfeld
              id="zip"
              label="PLZ"
              type="text"
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={values.zip}
              onWert={(w) => setze("zip", w)}
              fehler={fehler.zip}
            />
            <Textfeld
              id="city"
              label="Wohnort"
              type="text"
              autoComplete="address-level2"
              value={values.city}
              onWert={(w) => setze("city", w)}
              fehler={fehler.city}
            />
          </div>
          <div className="mt-4">
            <label htmlFor="message" className="field-label">
              Anmerkung
            </label>
            <textarea
              id="message"
              name="message"
              rows={3}
              maxLength={2000}
              value={values.message}
              onChange={(e) => setze("message", e.target.value)}
              className="field"
            />
          </div>
        </div>
      </details>

      <div className="mt-6">
        <PaymentMethods online={online} />
      </div>

      <div className="mt-5">
        <Auswahlzeile
          typ="checkbox"
          name="consent"
          id="consent"
          checked={values.consent}
          onChange={(an) => setze("consent", an)}
          fehler={!!fehler.consent}
          beschriebenDurch={fehler.consent ? "err-consent" : undefined}
          titel={
            <span className="font-normal leading-relaxed text-ink-800">
              Ich willige ein, dass meine Angaben und die übermittelten Unterlagen zur Bearbeitung meiner Anfrage verarbeitet
              werden. Details in der{" "}
              <Link href="/datenschutz/" target="_blank" className="link">
                Datenschutzerklärung
              </Link>
              . Widerruf jederzeit möglich. *
            </span>
          }
        />
        <FieldError id="err-consent" message={fehler.consent} />
      </div>

      {online && (
        <div className="mt-3">
          <Auswahlzeile
            typ="checkbox"
            name="sofortbeginn"
            id="sofortbeginn"
            checked={sofortbeginn}
            onChange={onSofortbeginn}
            fehler={!!fehler.sofortbeginn}
            beschriebenDurch={fehler.sofortbeginn ? "err-sofortbeginn" : undefined}
            titel={
              <span className="font-normal leading-relaxed text-ink-800">
                Ich verlange, dass Sie sofort beginnen. Mir ist bekannt, dass mein{" "}
                <Link href="/widerruf/" target="_blank" className="link">
                  Widerrufsrecht
                </Link>{" "}
                mit vollständiger Ausführung erlischt. *
              </span>
            }
          />
          <FieldError id="err-sofortbeginn" message={fehler.sofortbeginn} />
        </div>
      )}

      <div className="mt-6 rounded-lg border border-line bg-canvas p-4">
        <p className="text-[15px] font-semibold text-navy">So geht es weiter</p>
        <ol className="mt-2 space-y-1.5 text-sm leading-snug text-ink-700">
          {ablauf.map((text, i) => (
            <li key={text} className="flex gap-2.5">
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-navy ring-1 ring-line" aria-hidden>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">{text}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="mt-4">{uebersicht}</div>

      <button type="submit" disabled={sendet} className="btn btn-primary btn-lg btn-block mt-4">
        {sendet ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            {online ? "Zahlung wird vorbereitet…" : "Wird gesendet…"}
          </>
        ) : online ? (
          "Zahlungspflichtig bestellen"
        ) : (
          "Anfrage kostenlos absenden"
        )}
      </button>

      {meldung}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[15px] text-ink-700">
        <span>Noch eine Frage?</span>
        <a
          href={whatsAppLink("Hallo, ich habe eine Frage zur Bestellung.")}
          target="_blank"
          rel="noopener noreferrer"
          className="link inline-flex min-h-11 items-center gap-1.5"
          aria-label="Frage per WhatsApp"
        >
          <WhatsAppIcon className="h-4 w-4" />
          WhatsApp
        </a>
        <a href={`tel:${site.contact.phone.replace(/\s/g, "")}`} className="link inline-flex min-h-11 items-center gap-1.5" aria-label="Anrufen">
          <Phone className="h-4 w-4" aria-hidden />
          Anrufen
        </a>
      </div>

      <p className="mt-3 flex items-start justify-center gap-2 text-sm leading-relaxed text-ink-600">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />
        {online
          ? `Sie zahlen im nächsten Schritt über Stripe. ${ERSTATTUNG_KURZ}`
          : "Mit dem Absenden entstehen keine Kosten. Der Auftrag entsteht erst, wenn Sie unsere Festpreis-Bestätigung annehmen."}
      </p>
      <p className="mt-2 text-sm leading-relaxed text-ink-600">
        Informationen zu Ihrem{" "}
        <Link href="/widerruf/" target="_blank" className="link">
          Widerrufsrecht
        </Link>{" "}
        und zum Anbieter im{" "}
        <Link href="/impressum/" target="_blank" className="link">
          Impressum
        </Link>
        .
      </p>
      <BehoerdenHinweis className="mt-4" />

      <button type="button" onClick={onZurueck} disabled={sendet} className="btn btn-ghost btn-sm -ml-2 mt-3 px-2">
        Zurück
      </button>
    </div>
  );
}
