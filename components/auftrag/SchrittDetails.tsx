"use client";

import { useState } from "react";
import KennzeichenSchild from "../kennzeichen/KennzeichenSchild";
import Aufklapper from "./Aufklapper";
import CodeFelder from "./CodeFelder";
import { Auswahlzeile, KleineWahl, Textfeld } from "./Felder";
import UnterlagenSpaeter from "./UnterlagenSpaeter";
import { leistungsPreis, P, PRICE_CONFIG } from "@/lib/pricing";
import { ZEIT } from "@/lib/betrieb";
import type { Auswahl, KennzeichenWahl } from "@/lib/auftragSpeicher";
import { codeFelder, codesPflicht, type CodeArt, type CodeEingabe, type CodeWerte } from "@/lib/codes";
import type { Uebergabe } from "@/lib/kennzeichen/merkliste";
import type { Service } from "@/lib/types";

interface Props {
  service: Service;
  auswahl: Auswahl;
  onAuswahl: (teil: Partial<Auswahl>) => void;
  /** Sicherheitscodes und Fahrgestellnummer (lib/codes.ts); nur im Arbeitsspeicher. */
  codes: CodeWerte;
  onCode: (art: CodeArt, eingabe: CodeEingabe) => void;
  codeFehler: Partial<Record<CodeArt, string>>;
  onCodeBusy: (art: CodeArt, busy: boolean) => void;
  /** Kennzeichen aus dem Kennzeichenassistenten. */
  wunsch: Uebergabe | null;
  onWunschEntfernen: () => void;
  /** Online-Zahlung für diese Leistung möglich (Festpreis, Privatkunde). */
  online: boolean;
}

/** Gibt es zu dieser Leistung vor dem Kontakt noch etwas zu fragen? Sonst entfällt der Schritt. */
export function hatDetails(slug: string): boolean {
  const cfg = leistungsPreis(slug);
  return Boolean(cfg?.wunschkennzeichenMoeglich || cfg?.schilderMoeglich || codeFelder(slug));
}

/** Name und Überschrift des Schritts, passend zur Leistung. */
export const detailsTitel = (slug: string) =>
  codesPflicht(slug)
    ? { name: "Codes", frage: "Codes und Fahrgestellnummer" }
    : { name: "Kennzeichen", frage: "Welches Kennzeichen möchten Sie?" };

/** Die Angaben des Schritts in einer Zeile. Codes werden nie wiederholt, nur ob sie da sind. */
export function detailsAntwort(slug: string, a: Auswahl, wunsch: Uebergabe | null): string {
  if (codesPflicht(slug)) return a.ohneCodes ? "Kein Codefeld im Fahrzeugschein" : "Alle Angaben sind da";
  const text = a.kennzeichenText.trim() || (wunsch && a.kennzeichen === "service" ? `${wunsch.kuerzel}-${wunsch.buchstaben} ${wunsch.ziffern}${wunsch.zusatz ?? ""}` : "");
  const kennzeichen =
    a.kennzeichen === "service"
      ? `Wunschkennzeichen${text ? ` ${text}` : ""}`
      : a.kennzeichen === "reserviert"
        ? `Schon reserviert${text ? `: ${text}` : ""}`
        : slug === "neuzulassung"
          ? "Wird zugeteilt"
          : "Behalten oder neu zuteilen";
  // Kennzeichen nicht am Bindestrich umbrechen
  return `${text ? kennzeichen.replace(text, text.replace(/-/g, "\u2011").replace(/\s+/g, "\u00a0")) : kennzeichen}, ${a.schilder ? "mit neuen Schildern" : "ohne neue Schilder"}`;
}

/**
 * Schritt 2: Kennzeichen und Schilder oder, bei der Abmeldung, die Pflicht-Codes. Kostenpflichtiges
 * ist nie vorausgewählt. Offen steht nur, was jeder beantworten muss; Unterlagen und freiwillige
 * Codes sind zugeklappt (am Handy verließen hier die meisten das Formular, Analytics 12/2026).
 */
export default function SchrittDetails({
  service,
  auswahl,
  onAuswahl,
  codes,
  onCode,
  codeFehler,
  onCodeBusy,
  wunsch,
  onWunschEntfernen,
  online,
}: Props) {
  const cfg = leistungsPreis(service.slug);
  const pflicht = codesPflicht(service.slug);
  const felder = codeFelder(service.slug);
  const mitFehler = Object.values(codeFehler).some(Boolean);
  const [codesOffen, setCodesOffen] = useState(() => Object.values(codes).some((c) => c && (c.text.trim() !== "" || c.datei)));

  const kennzeichen: { wert: KennzeichenWahl; titel: string; text?: string; preis?: string }[] = [
    {
      wert: "zuteilen",
      titel: service.slug === "neuzulassung" ? "Von der Behörde zuteilen lassen" : "Behalten oder neu zuteilen lassen",
      text: service.slug === "neuzulassung" ? undefined : "Ob Sie Ihr bisheriges Kennzeichen behalten möchten, klären wir mit Ihnen.",
    },
    { wert: "reserviert", titel: "Ich habe schon eins reserviert" },
    {
      wert: "service",
      titel: "Wunschkennzeichen reservieren lassen",
      preis: `+ ${P.wunschkennzeichen}`,
      text: "Wir prüfen und reservieren es bei der Behörde. Die amtliche Gebühr ist enthalten.",
    },
  ];

  return (
    <>
      {pflicht && felder && (
        <section aria-label="Codes und Fahrgestellnummer">
          {auswahl.ohneCodes ? (
            <p className="rounded-xl border border-hinweis-300 bg-hinweis-50 p-4 text-[0.9375rem] leading-relaxed text-hinweis-900" role="status">
              Ohne Codes geht die Abmeldung nicht online. Senden Sie uns eine kostenlose Anfrage, dann sagen wir Ihnen, welcher Weg für
              Ihr Fahrzeug bleibt.
            </p>
          ) : (
            <p className="weg-text">
              Je Feld genügt ein Foto oder die eingetippten Zeichen. Bei den Codes zählt Groß- und Kleinschreibung.
            </p>
          )}
          <CodeFelder
            felder={auswahl.ohneCodes ? [] : felder}
            ausgelassen={auswahl.einSchild ? ["vorne"] : []}
            werte={codes}
            onWert={onCode}
            fehler={codeFehler}
            onBusy={onCodeBusy}
            zusatz={{
              vorne: (
                <KleineWahl id="einschild" checked={auswahl.einSchild} onChange={(einSchild) => onAuswahl({ einSchild })}>
                  Vorne ist kein Kennzeichen (Motorrad, Roller, Anhänger)
                </KleineWahl>
              ),
            }}
          />
          <div className={auswahl.ohneCodes ? "mt-3" : "border-t border-line pt-2"}>
            <KleineWahl id="ohnecodes" checked={auswahl.ohneCodes} onChange={(ohneCodes) => onAuswahl({ ohneCodes })}>
              Mein Fahrzeugschein hat kein Codefeld (meist zuletzt vor 2015 angemeldet)
            </KleineWahl>
          </div>
          {!auswahl.ohneCodes && (
            <p className="mt-2 rounded-xl bg-canvas p-3.5 text-[0.9375rem] leading-relaxed text-ink-700">
              <strong className="font-semibold text-navy">Noch nicht freigelegt?</strong> Ziehen Sie die Plaketten erst ab, wenn das Auto auf
              privatem Grund steht. Danach darf es nicht mehr fahren.
            </p>
          )}
        </section>
      )}

      {cfg?.wunschkennzeichenMoeglich && (
        <fieldset className="min-w-0" aria-label="Welches Kennzeichen möchten Sie?">
          {wunsch && (
            <div className="mb-4 grid gap-x-5 gap-y-2 sm:grid-cols-[13.5rem_minmax(0,1fr)] sm:items-center">
              <KennzeichenSchild
                kuerzel={wunsch.kuerzel}
                buchstaben={wunsch.buchstaben}
                ziffern={wunsch.ziffern}
                zusatz={wunsch.zusatz}
                className="max-w-[16rem]"
              />
              <div>
                <p className="text-sm leading-snug text-ink-700">
                  Ihr Wunsch aus dem Kennzeichenassistenten, Zulassungsbezirk {wunsch.bezirkName}. Noch nicht reserviert.
                </p>
                <button type="button" className="link mt-1 inline-flex min-h-11 items-center text-sm" onClick={onWunschEntfernen}>
                  Kennzeichen entfernen
                </button>
              </div>
            </div>
          )}
          <div className="wahl">
            {kennzeichen.map((k) => (
              <Auswahlzeile
                key={k.wert}
                typ="radio"
                name="kennzeichen"
                id={`kennzeichen-${k.wert}`}
                checked={auswahl.kennzeichen === k.wert}
                onChange={() => onAuswahl({ kennzeichen: k.wert })}
                titel={k.titel}
                preis={k.preis}
              >
                {/* Erklärung nur zur gewählten Antwort: So bleiben die drei Zeilen auf einen Blick lesbar. */}
                {auswahl.kennzeichen === k.wert ? k.text : undefined}
              </Auswahlzeile>
            ))}
          </div>
          {auswahl.kennzeichen !== "zuteilen" && !(wunsch && auswahl.kennzeichen === "service") && (
            <Textfeld
              id="kennzeichenText"
              className="mt-4"
              label={auswahl.kennzeichen === "reserviert" ? "Ihr reserviertes Kennzeichen" : "Ihre Wunschkombination"}
              zusatz="freiwillig"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              value={auswahl.kennzeichenText}
              onWert={(kennzeichenText) => onAuswahl({ kennzeichenText })}
              placeholder="z. B. B-MX 2024"
              hinweis={
                auswahl.kennzeichen === "reserviert"
                  ? "Die Reservierungsnummer fragen wir später ab."
                  : "Gern mehrere Vorschläge. Ist Ihr Wunsch vergeben, melden wir uns."
              }
            />
          )}
        </fieldset>
      )}

      {cfg?.schilderMoeglich && (
        <fieldset className="mt-7 min-w-0" aria-labelledby="schilder-titel">
          <h3 id="schilder-titel" className="frage-titel">
            Neue Schilder dazu?
          </h3>
          <div className="wahl mt-3">
            <Auswahlzeile
              typ="checkbox"
              name="schilder"
              id="schilder"
              checked={auswahl.schilder}
              onChange={(schilder) => onAuswahl({ schilder })}
              titel="Kennzeichenschilder mitbestellen"
              preis={`+ ${P.kennzeichen}`}
            >
              {PRICE_CONFIG.zusatzleistungen.kennzeichenschilder.bezeichnung.replace(/^Kennzeichenschilder \(|\)$/g, "")}. Meist
              in {ZEIT.kennzeichenDativ}. Nicht nötig, wenn Sie Ihre Schilder behalten oder selbst prägen lassen.
            </Auswahlzeile>
          </div>
        </fieldset>
      )}

      <div className="mehr-liste">
        <UnterlagenSpaeter service={service} online={online} />
        {!pflicht && felder && (
          <Aufklapper
            id="codes"
            titel="Codes schon freigelegt?"
            zusatz="freiwillig"
            hinweis="Dann können Sie sie gleich hier eintragen."
            offen={codesOffen || mitFehler}
            onWechsel={(an) => {
              setCodesOffen(an);
              if (an) requestAnimationFrame(() => document.getElementById(`code_${felder[0].art}`)?.focus());
            }}
          >
            <p>Das macht es für uns einfacher. Legen Sie nichts extra frei, wir sagen Ihnen, ob wir einen Code brauchen.</p>
            <CodeFelder felder={felder} werte={codes} onWert={onCode} fehler={codeFehler} onBusy={onCodeBusy} />
          </Aufklapper>
        )}
      </div>
    </>
  );
}
