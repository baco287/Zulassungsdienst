"use client";

import { useState } from "react";
import Aufklapper from "./Aufklapper";
import { KleineWahl, Textfeld } from "./Felder";
import type { BestellFehler } from "./SchrittAbschluss";
import type { Auswahl } from "@/lib/auftragSpeicher";
import type { OrderRequest } from "@/lib/types";

interface Props {
  values: OrderRequest;
  auswahl: Auswahl;
  fehler: BestellFehler;
  setze: <K extends keyof OrderRequest>(feld: K, wert: OrderRequest[K]) => void;
  onAuswahl: (teil: Partial<Auswahl>) => void;
  /** Bezahlung direkt bei der Bestellung (sonst Anfrage mit Festpreis-Bestätigung). */
  online: boolean;
}

/** Schritt 3: drei Pflichtfelder. Alles Freiwillige steht zugeklappt darunter. */
export default function SchrittKontakt({ values, auswahl, fehler, setze, onAuswahl, online }: Props) {
  const gewerbe = values.audience === "gewerblich";
  const [mehr, setMehr] = useState(Boolean(values.vehicle || values.zip || values.city || values.message));

  return (
    <>
      <p className="mb-3 text-[0.875rem] leading-snug text-ink-600">Felder mit * sind Pflichtfelder.</p>
      <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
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
          enterKeyHint="next"
          required={online}
          value={values.email}
          onWert={(w) => setze("email", w)}
          fehler={fehler.email}
          hinweis={online ? "Hierhin schicken wir Ihre Bestellbestätigung." : undefined}
        />
      </div>

      <div className="mt-3">
        <KleineWahl id="audience" checked={gewerbe} onChange={(an) => setze("audience", an ? "gewerblich" : "privat")}>
          Ich beauftrage für ein Autohaus oder Gewerbe
        </KleineWahl>
        {gewerbe && (
          <>
            <p className="rounded-xl bg-canvas p-3.5 text-[0.9375rem] leading-relaxed text-ink-700">
              Sie erhalten eine Festpreis-Bestätigung und zahlen auf Rechnung.
            </p>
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
          </>
        )}
      </div>

      <div className="mehr-liste">
        <Aufklapper
          id="zusatz"
          titel="Fahrzeug, Wohnort oder Anmerkung"
          zusatz="freiwillig"
          offen={mehr || Boolean(fehler.zip || fehler.city)}
          onWechsel={setMehr}
        >
          <p>Es beschleunigt die Vorbereitung, kann aber auch später folgen.</p>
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
        </Aufklapper>
      </div>
    </>
  );
}
