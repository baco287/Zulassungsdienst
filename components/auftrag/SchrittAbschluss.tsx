"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Auswahlzeile, FieldError } from "./Felder";
import { ERSTATTUNG_KURZ } from "@/lib/payment";
import type { CodeArt } from "@/lib/codes";
import type { OrderRequest } from "@/lib/types";

export type BestellFehler = Partial<
  Record<keyof OrderRequest | `code_${CodeArt}` | "firma" | "sofortbeginn" | "summe" | "contact" | "dateien", string>
>;

/**
 * Letzter Schritt: zustimmen, Preis sehen, bestellen. Der Kasten (`kasse`) mit Leistung, Gesamtpreis
 * und Bestellknopf kommt aus AuftragForm.tsx und steht direkt unter den Einwilligungen
 * (§ 312j Abs. 2 BGB: Leistung und Gesamtpreis unmittelbar über dem Knopf).
 */
export default function SchrittAbschluss({
  consent,
  onConsent,
  sofortbeginn,
  onSofortbeginn,
  fehler,
  online,
  kasse,
}: {
  consent: boolean;
  onConsent: (an: boolean) => void;
  sofortbeginn: boolean;
  onSofortbeginn: (an: boolean) => void;
  fehler: BestellFehler;
  online: boolean;
  kasse: ReactNode;
}) {
  return (
    <>
      <div className="wahl wahl-klein">
        <Auswahlzeile
          typ="checkbox"
          name="consent"
          id="consent"
          checked={consent}
          onChange={onConsent}
          fehler={!!fehler.consent}
          beschriebenDurch={fehler.consent ? "err-consent" : undefined}
          titel={
            <span className="font-normal text-ink-800">
              Ich willige ein, dass meine Angaben und die übermittelten Unterlagen zur Bearbeitung meiner Anfrage verarbeitet
              werden. Details in der{" "}
              <Link href="/datenschutz/" target="_blank" className="link">
                Datenschutzerklärung
              </Link>
              . Widerruf jederzeit möglich.&nbsp;*
            </span>
          }
        />
        <FieldError id="err-consent" message={fehler.consent} />
        {online && (
          <>
            <Auswahlzeile
              typ="checkbox"
              name="sofortbeginn"
              id="sofortbeginn"
              checked={sofortbeginn}
              onChange={onSofortbeginn}
              fehler={!!fehler.sofortbeginn}
              beschriebenDurch={fehler.sofortbeginn ? "err-sofortbeginn" : undefined}
              titel={
                <span className="font-normal text-ink-800">
                  Ich verlange, dass Sie sofort beginnen. Mir ist bekannt, dass mein{" "}
                  <Link href="/widerruf/" target="_blank" className="link">
                    Widerrufsrecht
                  </Link>{" "}
                  mit vollständiger Ausführung erlischt.&nbsp;*
                </span>
              }
            />
            <FieldError id="err-sofortbeginn" message={fehler.sofortbeginn} />
          </>
        )}
      </div>

      {kasse}

      <div className="mt-5 space-y-2 text-[0.875rem] leading-relaxed text-ink-600">
        {online && <p>{ERSTATTUNG_KURZ}</p>}
        <p>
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
      </div>
    </>
  );
}
