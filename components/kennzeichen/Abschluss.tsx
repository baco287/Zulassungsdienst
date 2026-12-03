"use client";

import { forwardRef, useId, useState } from "react";
import { ExternalLink } from "lucide-react";
import KennzeichenSchild from "./KennzeichenSchild";
import { BESTAETIGT, StatusZeile } from "./VorschlagKarte";
import { REGELN, schreibweise } from "@/lib/kennzeichen/regeln";
import { teile, whatsAppTeilLink } from "@/lib/kennzeichen/teilen";
import { pruefzeit } from "@/lib/kennzeichen/verfuegbarkeit";
import type { Behoerde, Bezirk, Kombination, Verfuegbarkeit } from "@/lib/kennzeichen/typen";
import { euro, officialFees, P } from "@/lib/pricing";

interface Props {
  auswahl: Kombination;
  bezirk: Bezirk;
  /** Behördenangaben – null, solange sie laden oder nicht ladbar sind. */
  behoerde: Behoerde | null;
  status: Verfuegbarkeit;
  /** Abfrage bei einer angebundenen Quelle läuft. */
  prueft: boolean;
  gemerkt: boolean;
  /** Wunschkennzeichen-Service ausdrücklich gewählt (nie vorbelegt). */
  service: boolean;
  onService: (an: boolean) => void;
  /** Nur bei angebundener Quelle: jetzt prüfen. */
  onPruefen: () => void;
  /** Link zum Portal bzw. zur Website der Behörde geöffnet (Statistik). */
  onBehoerdeGeoeffnet: () => void;
  onAehnliche: () => void;
  onWeiter: (leistung: "neuzulassung" | "ummeldung") => void;
  onMerken: () => void;
  onGeteilt: () => void;
}

/**
 * Nach der Auswahl: eine Frage – „Ist … noch frei?“ – mit zwei klaren Wegen
 * (wir prüfen und reservieren / selbst beim Amt prüfen) und danach der Weg in den Auftrag.
 *
 * Ohne angebundene Quelle behauptet der Abschluss nichts zur Verfügbarkeit. Ist eine
 * Quelle angebunden, steht hier das Ergebnis mit Quelle und Zeitpunkt.
 * Der kostenpflichtige Service ist ein Kästchen, das der Kunde selbst anhakt.
 */
const Abschluss = forwardRef<HTMLHeadingElement, Props>(function Abschluss(
  { auswahl, bezirk, behoerde, status, prueft, gemerkt, service, onService, onPruefen, onBehoerdeGeoeffnet, onAehnliche, onWeiter, onMerken, onGeteilt },
  ref,
) {
  const id = useId();
  const [teilMeldung, setTeilMeldung] = useState("");
  const name = schreibweise(auswahl);
  const kurz = auswahl.buchstaben.length + auswahl.ziffern.length <= REGELN.kurz.bisStellen;
  const gebuehr = euro(officialFees.customPlate[0]);

  const teilen = async () => {
    const ergebnis = await teile(auswahl);
    if (ergebnis === "geteilt" || ergebnis === "kopiert") onGeteilt();
    setTeilMeldung(
      ergebnis === "kopiert"
        ? "Text kopiert – du kannst ihn jetzt einfügen."
        : ergebnis === "nicht_moeglich"
          ? "Teilen ist auf diesem Gerät nicht möglich."
          : "",
    );
  };

  /** Selbst prüfen: Reservierungsportal, sonst Website der Behörde, sonst unsere Seite zur Zulassungsstelle. */
  const selbst = behoerde?.reservierung
    ? { href: behoerde.reservierung, text: "Zum Reservierungsportal", wo: `im Reservierungsportal der Zulassungsstelle ${bezirk.name}`, extern: true }
    : behoerde?.website
      ? { href: behoerde.website, text: `Zur Zulassungsstelle ${bezirk.name}`, wo: `über die Website der Zulassungsstelle ${bezirk.name}`, extern: true }
      : { href: `/zulassungsstelle/${bezirk.slug}/`, text: `Zulassungsstelle ${bezirk.name}`, wo: `bei der Zulassungsstelle ${bezirk.name}`, extern: false };

  return (
    <section aria-labelledby={`${id}-titel`} className="tafel tafel-breit mt-8">
      <div className="grid gap-x-10 gap-y-6 px-4 py-6 sm:px-8 sm:py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
        <div>
          <KennzeichenSchild kuerzel={auswahl.kuerzel} buchstaben={auswahl.buchstaben} ziffern={auswahl.ziffern} zusatz={auswahl.zusatz} wechsel={name} />
          {BESTAETIGT.has(status.status) && (
            <div className="mt-3">
              <StatusZeile v={status} />
            </div>
          )}
          <p className="mt-2 text-sm text-ink-600">Zulassungsbezirk {bezirk.name}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.9375rem]">
            <button type="button" className="link inline-flex min-h-11 items-center" onClick={teilen}>
              Vorschau teilen
            </button>
            <a href={whatsAppTeilLink(auswahl)} target="_blank" rel="noopener noreferrer" className="link inline-flex min-h-11 items-center" onClick={onGeteilt}>
              Per WhatsApp senden
            </a>
          </div>
          <p className="min-h-[1.25rem] text-sm text-ink-600" role="status">
            {teilMeldung}
          </p>
        </div>

        <div>
          <h2 ref={ref} id={`${id}-titel`} tabIndex={-1} className="h-abschnitt text-navy focus:outline-none">
            Ist {name} noch frei?
          </h2>

          <div className="mt-3 text-lg leading-relaxed text-ink-600" aria-live="polite">
            {prueft ? (
              <p role="status">Wird bei der Zulassungsstelle abgefragt …</p>
            ) : status.status === "verfuegbar" ? (
              <p>
                <strong className="font-semibold text-[var(--color-wa-ink)]">Ja, frei</strong> – laut {status.quelle}, geprüft am{" "}
                {pruefzeit(status.geprueftAm!)}. Reserviert ist es damit noch nicht.
              </p>
            ) : status.status === "reserviert" ? (
              <p>
                <strong className="font-semibold text-[var(--color-wa-ink)]">Reserviert</strong> – bestätigt von {status.quelle} am{" "}
                {pruefzeit(status.geprueftAm!)}.
              </p>
            ) : status.status === "nicht_verfuegbar" ? (
              <p>
                <strong className="font-semibold text-danger">Leider vergeben</strong> – laut {status.quelle}, geprüft am{" "}
                {pruefzeit(status.geprueftAm!)}.{" "}
                <button type="button" className="link" onClick={onAehnliche}>
                  Ähnliche zeigen
                </button>
              </p>
            ) : bezirk.echtzeit && status.status === "idee" ? (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onPruefen}>
                Jetzt prüfen
              </button>
            ) : bezirk.echtzeit ? (
              <p>Die Zulassungsstelle hat gerade keine eindeutige Antwort gegeben. Du hast zwei Wege:</p>
            ) : (
              <p>Das weiß nur die Zulassungsstelle {bezirk.name}. Du hast zwei Wege:</p>
            )}
          </div>

          {kurz && (
            <p className="mt-2 text-[0.9375rem] font-semibold leading-relaxed text-hinweis-900" title={REGELN.kurz.text}>
              {REGELN.kurz.kurztext}, oft auch nicht online.
            </p>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-[var(--radius-card)] border p-4 hover:border-navy ${service ? "border-brand-600 shadow-[inset_0_0_0_1px_var(--color-brand-600)]" : "border-line"}`}
            >
              <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-brand-600)]" checked={service} onChange={(e) => onService(e.target.checked)} />
              <span className="text-[0.9375rem] leading-snug">
                <strong className="block font-semibold text-navy">Wir prüfen und reservieren für dich</strong>
                <span className="mt-1 block font-semibold text-navy">+ {P.wunschkennzeichen}</span>
                <span className="mt-1.5 block text-ink-600">
                  Amtliche Gebühr inklusive. Ist es vergeben, stimmen wir eine Alternative mit dir ab.
                </span>
              </span>
            </label>

            <div className="flex flex-col rounded-[var(--radius-card)] border border-line p-4 text-[0.9375rem] leading-snug">
              <strong className="font-semibold text-navy">Selbst prüfen</strong>
              <span className="mt-1.5 text-ink-600">
                {selbst.wo[0].toUpperCase() + selbst.wo.slice(1)}. Amtlich {gebuehr} für Reservierung und Zuteilung.
              </span>
              {selbst.extern ? (
                <a href={selbst.href} target="_blank" rel="noopener noreferrer" onClick={onBehoerdeGeoeffnet} className="btn btn-secondary btn-sm mt-3 self-start">
                  {selbst.text}
                  <ExternalLink aria-hidden className="h-4 w-4" />
                  <span className="sr-only"> (öffnet in neuem Tab)</span>
                </a>
              ) : (
                <a href={selbst.href} className="btn btn-secondary btn-sm mt-3 self-start">
                  {selbst.text}
                </a>
              )}
            </div>
          </div>

          <p className="mt-6 font-semibold text-navy">Wir melden dein Fahrzeug an – ohne Behördentermin.</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button type="button" className="btn btn-primary" onClick={() => onWeiter("neuzulassung")}>
              Jetzt Fahrzeug anmelden
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => onWeiter("ummeldung")}>
              Ummeldung beauftragen
            </button>
          </div>
          <button type="button" className="link mt-2 inline-flex min-h-11 items-center text-[0.9375rem]" aria-pressed={gemerkt} onClick={onMerken}>
            {gemerkt ? "Steht auf deiner Merkliste" : "Kennzeichen für später merken"}
          </button>
          <p className="mt-1 text-sm text-ink-600">Bis zur Reservierung kann das Kennzeichen noch jemand anderes bekommen.</p>
        </div>
      </div>
    </section>
  );
});

export default Abschluss;
