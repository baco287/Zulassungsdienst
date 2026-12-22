"use client";

import { useRef, useState } from "react";
import { DocHintToggle, getDocHint } from "../DocHint";
import KennzeichenSchild from "../kennzeichen/KennzeichenSchild";
import Haken from "../ui/Haken";
import CodeFelder from "./CodeFelder";
import { Auswahlzeile, Textfeld } from "./Felder";
import { leistungsPreis, P, PRICE_CONFIG } from "@/lib/pricing";
import { dauerKurz, ZEIT } from "@/lib/betrieb";
import { track } from "@/lib/analytics";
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

const scheinHinweis = getDocHint("Zulassungsbescheinigung Teil I");

function Unterlagenliste({ punkte }: { punkte: string[] }) {
  return (
    <ul className="mt-3 space-y-2 text-[15px] leading-snug text-ink-800">
      {punkte.map((punkt) => {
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
  );
}

/**
 * Schritt 2: Passt die Leistung, welche Zusätze, was wird später gebraucht?
 * Die Fragen richten sich nach der Leistung. Kostenpflichtige Zusätze sind nie vorausgewählt.
 * Reihenfolge seit 12/2026: erst die Entscheidungen (Kennzeichen, Schilder), dann die Unterlagen als
 * zugeklappte Liste. Vorher stand die Liste oben, und am Handy verließen die meisten Besucher hier
 * das Formular (Analytics 17.–22.12.2026). Bei der Abmeldung bleiben die Pflicht-Codes oben.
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
  const dauer = dauerKurz(service.slug);
  const pflicht = codesPflicht(service.slug);
  const felder = codeFelder(service.slug);
  // Bei der Abmeldung stehen die Codes schon oben im Formular, hier bleibt nur der Rest.
  const unterlagen = service.checklist.filter((punkt) => !punkt.startsWith("Bei Firmen") && !(pflicht && /Sicherheitscode/.test(punkt)));
  const mitKennzeichen = Boolean(cfg?.wunschkennzeichenMoeglich);
  const schonEingetragen = Object.values(codes).some((c) => c && (c.text.trim() !== "" || c.datei));
  const [codesOffen, setCodesOffen] = useState(schonEingetragen || Object.keys(codeFehler).length > 0);
  const offen = codesOffen || schonEingetragen || Object.values(codeFehler).some(Boolean);
  const listeGezaehlt = useRef(false);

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

      {pflicht && felder && (
        <section className="mt-6 min-w-0" aria-labelledby="codes-titel">
          <h3 id="codes-titel" className="text-base font-semibold text-navy">
            Codes und Fahrgestellnummer
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">
            Für die Online-Abmeldung brauchen wir die Sicherheitscodes. Wählen Sie je Feld ein Foto oder tippen Sie die Zeichen ein,
            eins von beidem genügt. Bei den Codes zählt Groß- und Kleinschreibung.
            {scheinHinweis && <DocHintToggle hint={scheinHinweis} />}
          </p>
          {!auswahl.ohneCodes && (
            <>
              <CodeFelder
                felder={auswahl.einSchild ? felder.filter((f) => f.art !== "vorne") : felder}
                werte={codes}
                onWert={onCode}
                fehler={codeFehler}
                onBusy={onCodeBusy}
              />
              <p className="mt-3 text-sm leading-relaxed text-ink-600">
                Noch nicht freigelegt? Ziehen Sie die Plaketten erst ab, wenn das Auto auf privatem Grund steht. Danach darf es nicht mehr
                fahren.
              </p>
            </>
          )}
          <div className="mt-3 grid gap-2.5">
            {!auswahl.ohneCodes && (
              <Auswahlzeile
                typ="checkbox"
                name="einschild"
                id="einschild"
                checked={auswahl.einSchild}
                onChange={(einSchild) => onAuswahl({ einSchild })}
                titel="Nur hinten ein Kennzeichen"
              >
                Bei Motorrad, Roller und Anhänger. Das Siegel vorne entfällt dann.
              </Auswahlzeile>
            )}
            <Auswahlzeile
              typ="checkbox"
              name="ohnecodes"
              id="ohnecodes"
              checked={auswahl.ohneCodes}
              onChange={(ohneCodes) => onAuswahl({ ohneCodes })}
              titel="Mein Fahrzeugschein hat kein Codefeld"
            >
              Meist wurde das Fahrzeug dann zuletzt vor 2015 angemeldet.
            </Auswahlzeile>
          </div>
          {auswahl.ohneCodes && (
            <p className="mt-3 rounded-lg border-2 border-hinweis-300 bg-hinweis-50 p-4 text-[15px] leading-relaxed text-hinweis-900" role="status">
              Ohne Codes geht die Abmeldung nicht online. Senden Sie uns eine kostenlose Anfrage, dann sagen wir Ihnen, welcher
              Weg für Ihr Fahrzeug bleibt.
            </p>
          )}
        </section>
      )}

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

      {pflicht ? (
        <section className="mt-6" aria-labelledby="unterlagen-titel">
          <h3 id="unterlagen-titel" className="text-base font-semibold text-navy">
            Außerdem, falls zutreffend
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">Das schicken Sie uns direkt nach der {online ? "Bestellung" : "Anfrage"}.</p>
          <Unterlagenliste punkte={unterlagen} />
        </section>
      ) : (
        <section className="mt-7 rounded-lg border border-line bg-canvas p-4 sm:p-5" aria-labelledby="unterlagen-titel">
          <h3 id="unterlagen-titel" className="text-base font-semibold text-navy">
            Unterlagen: jetzt noch nichts nötig
          </h3>
          <p className="mt-1 text-[15px] leading-relaxed text-ink-700">
            Nach der {online ? "Bestellung" : "Anfrage"} schicken Sie uns Handyfotos, per WhatsApp oder über die Upload-Seite. Den Link
            bekommen Sie mit der Bestätigung.
            {unterlagen.some((punkt) => /eVB/.test(punkt)) && " Die eVB-Nummer bekommen Sie von Ihrer Kfz-Versicherung."}
          </p>
          <details
            className="mt-2"
            onToggle={(e) => {
              if (e.currentTarget.open && !listeGezaehlt.current) {
                listeGezaehlt.current = true;
                track("tool_used", { tool: "unterlagenliste", service: service.slug });
              }
            }}
          >
            <summary className="link inline-flex min-h-11 cursor-pointer items-center text-[15px] font-semibold">
              Was wir später brauchen ({unterlagen.length} Punkte)
            </summary>
            <Unterlagenliste punkte={unterlagen} />
          </details>
        </section>
      )}

      {!pflicht && felder && (
        <section className="mt-6 rounded-lg border border-line bg-canvas p-4 sm:p-5" aria-labelledby="codes-titel">
          <h3 id="codes-titel" className="text-base font-semibold text-navy">
            Codes schon freigelegt? <span className="font-normal text-ink-600">(freiwillig)</span>
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">
            Dann tragen Sie sie gern schon hier ein, das macht es für uns einfacher. Legen Sie nichts extra frei, wir sagen Ihnen, ob
            wir einen Code brauchen.
          </p>
          {offen ? (
            <CodeFelder felder={felder} werte={codes} onWert={onCode} fehler={codeFehler} onBusy={onCodeBusy} />
          ) : (
            <button
              type="button"
              className="btn btn-secondary mt-3 px-4 text-[15px]"
              aria-expanded={false}
              onClick={() => {
                setCodesOffen(true);
                requestAnimationFrame(() => document.getElementById(`code_${felder[0].art}`)?.focus());
              }}
            >
              Codes eintragen
            </button>
          )}
        </section>
      )}
    </div>
  );
}
