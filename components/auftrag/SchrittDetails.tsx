"use client";

import { DocHintToggle, getDocHint } from "../DocHint";
import KennzeichenSchild from "../kennzeichen/KennzeichenSchild";
import Haken from "../ui/Haken";
import { Auswahlzeile, FieldError, Textfeld } from "./Felder";
import { leistungsPreis, P, PRICE_CONFIG } from "@/lib/pricing";
import { dauerKurz, ZEIT } from "@/lib/betrieb";
import type { Auswahl, CodesAntwort, KennzeichenWahl } from "@/lib/auftragSpeicher";
import type { Uebergabe } from "@/lib/kennzeichen/merkliste";
import type { Service } from "@/lib/types";

interface Props {
  service: Service;
  auswahl: Auswahl;
  onAuswahl: (teil: Partial<Auswahl>) => void;
  fehlerCodes?: string;
  /** Kennzeichen aus dem Kennzeichenassistenten. */
  wunsch: Uebergabe | null;
  onWunschEntfernen: () => void;
  /** Online-Zahlung für diese Leistung möglich (Festpreis, Privatkunde). */
  online: boolean;
}

const CODES: { wert: Exclude<CodesAntwort, "">; titel: string; text: string }[] = [
  { wert: "ja", titel: "Ja, das Codefeld ist da", text: "Graues Feld mit grünem Rand auf der Rückseite, links." },
  { wert: "nein", titel: "Nein, es fehlt", text: "Meist wurde das Fahrzeug dann zuletzt vor 2015 angemeldet." },
  { wert: "unsicher", titel: "Weiß ich nicht", text: "Wir sehen es auf Ihrem Foto." },
];

const scheinHinweis = getDocHint("Zulassungsbescheinigung Teil I");

/**
 * Schritt 2: Passt die Leistung, was wird gebraucht, welche Zusätze?
 * Die Fragen richten sich nach der Leistung. Kostenpflichtige Zusätze sind nie vorausgewählt.
 */
export default function SchrittDetails({ service, auswahl, onAuswahl, fehlerCodes, wunsch, onWunschEntfernen, online }: Props) {
  const cfg = leistungsPreis(service.slug);
  const dauer = dauerKurz(service.slug);
  const unterlagen = service.checklist.filter((punkt) => !punkt.startsWith("Bei Firmen"));
  const mitKennzeichen = Boolean(cfg?.wunschkennzeichenMoeglich);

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
    <div>
      <h2 tabIndex={-1} className="text-[1.375rem] font-bold leading-tight text-navy focus:outline-none sm:text-2xl">
        {service.name.replace(" / ", "\u00a0/ ")}
      </h2>
      {dauer && (
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink-600">
          Bearbeitung: {dauer}, {ZEIT.bezug}.
        </p>
      )}

      {service.slug === "abmeldung" && (
        <fieldset className="mt-6 min-w-0" aria-describedby={fehlerCodes ? "err-codes" : undefined}>
          <legend className="text-base font-semibold text-navy">Hat Ihr Fahrzeugschein ein Codefeld?</legend>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">
            Für die Online-Abmeldung brauchen wir den Sicherheitscode darunter.
            {scheinHinweis && <DocHintToggle hint={scheinHinweis} />}
          </p>
          <div className="mt-3 grid gap-2.5">
            {CODES.map((c) => (
              <Auswahlzeile
                key={c.wert}
                typ="radio"
                name="codes"
                id={`codes-${c.wert}`}
                checked={auswahl.codes === c.wert}
                onChange={() => onAuswahl({ codes: c.wert })}
                titel={c.titel}
                fehler={!!fehlerCodes}
              >
                {c.text}
              </Auswahlzeile>
            ))}
          </div>
          <FieldError id="err-codes" message={fehlerCodes} />
          {auswahl.codes === "nein" && (
            <p className="mt-3 rounded-lg border-2 border-hinweis-300 bg-hinweis-50 p-4 text-[15px] leading-relaxed text-hinweis-900" role="status">
              Ohne Codes geht die Abmeldung nicht online. Senden Sie uns eine kostenlose Anfrage, dann sagen wir Ihnen, welcher
              Weg für Ihr Fahrzeug bleibt.
            </p>
          )}
        </fieldset>
      )}

      <section className="mt-6" aria-labelledby="unterlagen-titel">
        <h3 id="unterlagen-titel" className="text-base font-semibold text-navy">
          Das brauchen wir von Ihnen
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-ink-600">
          Jetzt noch nichts hochladen: Das geht direkt nach der {online ? "Bestellung" : "Anfrage"}, Handyfotos genügen für den Start.
        </p>
        <ul className="mt-3 space-y-2 text-[15px] leading-snug text-ink-800">
          {unterlagen.map((punkt) => {
            const bild = getDocHint(punkt);
            return (
              <li key={punkt} className="flex items-start gap-2.5">
                <Haken className="mt-1.5 h-[0.6875rem] w-[0.9375rem]" />
                <span className="min-w-0 flex-1">
                  {punkt}
                  {bild && <DocHintToggle hint={bild} />}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      {mitKennzeichen && (
        <fieldset className="mt-7 min-w-0">
          <legend className="text-base font-semibold text-navy">Welches Kennzeichen möchten Sie?</legend>
          {wunsch && (
            <div className="mt-3 grid gap-x-5 gap-y-2 rounded-lg border border-line bg-canvas p-4 sm:grid-cols-[13.5rem_minmax(0,1fr)] sm:items-center">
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
          <div className="mt-3 grid gap-2.5">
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
                {k.text}
              </Auswahlzeile>
            ))}
          </div>
          {auswahl.kennzeichen !== "zuteilen" && !(wunsch && auswahl.kennzeichen === "service") && (
            <Textfeld
              id="kennzeichenText"
              className="mt-3"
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
        <fieldset className="mt-7 min-w-0">
          <legend className="text-base font-semibold text-navy">Neue Schilder?</legend>
          <div className="mt-3">
            <Auswahlzeile
              typ="checkbox"
              name="schilder"
              id="schilder"
              checked={auswahl.schilder}
              onChange={(schilder) => onAuswahl({ schilder })}
              titel="Kennzeichenschilder mitbestellen"
              preis={`+ ${P.kennzeichen}`}
            >
              {PRICE_CONFIG.zusatzleistungen.kennzeichenschilder.bezeichnung.replace(/^Kennzeichenschilder \(|\)$/g, "")}. Per Post, meist
              in {ZEIT.kennzeichenDativ}. Nicht nötig, wenn Sie Ihre Schilder behalten oder selbst prägen lassen.
            </Auswahlzeile>
          </div>
        </fieldset>
      )}
    </div>
  );
}
