"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, CircleHelp, CircleX, RotateCcw } from "lucide-react";
import Haken from "@/components/ui/Haken";
import Streichpreis from "@/components/ui/Streichpreis";
import TrackedLink from "@/components/TrackedLink";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { euro, euroRange, leistungsPreis, officialFees, streichpreisText } from "@/lib/pricing";
import { whatsAppLink } from "@/lib/site";
import { PREIS_VORAB_SATZ } from "@/lib/payment";
import { useToolUsed } from "@/lib/useToolUsed";
import { vorgaenge } from "@/lib/vorgaenge";
import {
  auswerten,
  beantworten,
  ONLINE_TITEL,
  sichtbareFragen,
  type Antworten,
  type Ergebnis,
  type JaNein,
} from "@/lib/zulassungsCheck";

/**
 * Zulassungs-Check: wenige Fragen → passender Vorgang, Unterlagen für genau
 * diesen Fall und die Einschätzung, ob der Vorgang selbst über i-Kfz geht.
 * Logik und Texte in lib/zulassungsCheck.ts. Rein clientseitig: keine
 * Speicherung, keine Übertragung der Antworten.
 */

const STATUS_ICON: Record<JaNein, { Icon: typeof CircleCheck; farbe: string; text: string }> = {
  ja: { Icon: CircleCheck, farbe: "text-brand-700", text: "erfüllt" },
  nein: { Icon: CircleX, farbe: "text-danger", text: "nicht erfüllt" },
  unsicher: { Icon: CircleHelp, farbe: "text-hinweis-900", text: "offen" },
};

export default function ZulassungsCheck() {
  const markUsed = useToolUsed("zulassungs_check");
  const [antworten, setAntworten] = useState<Antworten>({});
  const baseId = useId();
  const formRef = useRef<HTMLDivElement>(null);

  // Auswahl, die vor dem Laden des Skripts getroffen wurde (langsame Verbindung), übernehmen –
  // sonst wäre die Option angehakt, ohne dass die nächste Frage erscheint.
  useEffect(() => {
    const frueh = formRef.current?.querySelector<HTMLInputElement>("input[type=radio]:checked");
    if (frueh) setAntworten((a) => (a.situation ? a : beantworten(a, "situation", frueh.value)));
  }, []);

  const fragen = sichtbareFragen(antworten);
  const ergebnis = auswerten(antworten);

  // Nach „Neu starten“ den Fokus auf die erste Frage setzen – der Knopf selbst verschwindet dabei.
  const [fokusErste, setFokusErste] = useState(false);
  useEffect(() => {
    if (!fokusErste) return;
    formRef.current?.querySelector<HTMLInputElement>("input[type=radio]")?.focus();
    setFokusErste(false);
  }, [fokusErste]);

  function neuStarten() {
    setAntworten({});
    setFokusErste(true);
  }

  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-5 sm:p-8" onChangeCapture={markUsed}>
      <div ref={formRef} className="space-y-7">
        {fragen.map((f, i) => {
          const hilfeId = `${baseId}-${f.id}-hilfe`;
          return (
            <fieldset key={f.fassung} aria-describedby={f.hilfe ? hilfeId : undefined}>
              <legend className="font-display text-base font-semibold text-ink-900">
                <span className="text-ink-500">{i + 1}. </span>
                {f.frage}
              </legend>
              {f.hilfe && (
                <p id={hilfeId} className="mt-1.5 text-sm leading-relaxed text-ink-600">
                  {f.hilfe}
                </p>
              )}
              <div className={`mt-3 grid gap-2 ${f.optionen.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
                {f.optionen.map((o) => (
                  <label
                    key={o.wert}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-ink-300 p-3 text-sm text-ink-800 transition-colors duration-200 hover:border-navy has-[:checked]:border-navy has-[:checked]:bg-canvas"
                  >
                    <input
                      type="radio"
                      name={`${baseId}-${f.id}`}
                      value={o.wert}
                      checked={antworten[f.id] === o.wert}
                      onChange={() => setAntworten((a) => beantworten(a, f.id, o.wert))}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-brand-700"
                    />
                    <span>
                      <span className="font-semibold">{o.label}</span>
                      {o.zusatz && <span className="mt-0.5 block text-ink-600">{o.zusatz}</span>}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
      </div>

      {/* Kurzfassung des Ergebnisses: wird Screenreadern angesagt, sobald sie erscheint oder sich ändert. */}
      <div aria-live="polite" aria-atomic="true" className="mt-8">
        {ergebnis ? (
          <Zusammenfassung ergebnis={ergebnis} />
        ) : (
          <p className="rounded-xl border border-dashed border-ink-300 p-4 text-sm text-ink-600">
            Beantworten Sie die Fragen – das Ergebnis erscheint dann hier.
          </p>
        )}
      </div>

      {ergebnis && <Details ergebnis={ergebnis} />}

      {Object.keys(antworten).length > 0 && (
        <button type="button" onClick={neuStarten} className="btn btn-ghost btn-sm mt-6">
          <RotateCcw className="h-4 w-4" aria-hidden />
          Neu starten
        </button>
      )}

      <p className="mt-4 text-xs leading-relaxed text-ink-500">
        Der Check ist eine Orientierung nach den allgemeinen Regeln der Fahrzeug-Zulassungsverordnung. Ob ein
        Online-Antrag möglich ist und welche Nachweise nötig sind, entscheidet die zuständige Zulassungsbehörde;
        einzelne Behörden können weitere Unterlagen verlangen. Ihre Antworten bleiben in Ihrem Browser.
      </p>
    </div>
  );
}

function Zusammenfassung({ ergebnis }: { ergebnis: Ergebnis }) {
  const { Icon, farbe } = STATUS_ICON[ergebnis.online];
  return (
    <div className="rounded-xl border-2 border-navy p-5 sm:p-6">
      <h2 className="font-display text-sm font-semibold text-ink-600">Ihr Ergebnis</h2>
      <p className="mt-1 font-display text-2xl font-bold text-navy">{ergebnis.vorgangName}</p>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-700">{ergebnis.vorgangText}</p>
      {ergebnis.vorgangHinweis && (
        <p className="mt-3 rounded-lg border border-hinweis-300 bg-hinweis-50 p-3 text-sm leading-relaxed text-hinweis-900">
          {ergebnis.vorgangHinweis}
        </p>
      )}
      <p className="mt-4 flex items-start gap-2 font-display text-base font-semibold text-ink-900">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${farbe}`} aria-hidden />
        {ONLINE_TITEL[ergebnis.online]}
      </p>
    </div>
  );
}

/** Amtliche Gebühr (Spanne) für den Vorgang – online bzw. am Schalter. */
function gebuehr(ergebnis: Ergebnis, weg: "online" | "schalter"): string {
  if (ergebnis.vorgang === "abmeldung") {
    return euroRange(weg === "online" ? officialFees.deregistrationOnline : officialFees.deregistrationCounter);
  }
  return euroRange(weg === "online" ? officialFees.onlineRegistration : officialFees.counterRegistration);
}

function schilderZusatz(ergebnis: Ergebnis): string {
  const cfg = leistungsPreis(ergebnis.vorgang);
  return cfg?.schilderMoeglich ? ", dazu die Kennzeichenschilder, falls neue nötig sind" : "";
}

function Details({ ergebnis }: { ergebnis: Ergebnis }) {
  const selbstZuerst = ergebnis.online === "ja";
  return (
    <div className="mt-6 space-y-6">
      <section aria-labelledby="zc-kriterien">
        <h3 id="zc-kriterien" className="font-display text-lg font-bold text-ink-900">
          Selbst online über i-Kfz?
        </h3>
        <ul className="mt-3 space-y-3">
          {ergebnis.kriterien.map((k) => {
            const { Icon, farbe, text } = STATUS_ICON[k.status];
            return (
              <li key={k.id} className="flex gap-3">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${farbe}`} aria-hidden />
                <div>
                  <p className="font-display text-sm font-semibold text-ink-900">
                    {k.titel}
                    <span className="sr-only">: {text}</span>
                  </p>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink-700">{k.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {!ergebnis.serviceMoeglich ? (
        <OhneCodesAbmeldung ergebnis={ergebnis} />
      ) : selbstZuerst ? (
        <>
          <SelbstKasten ergebnis={ergebnis} />
          <ServiceKasten ergebnis={ergebnis} zurueckhaltend />
        </>
      ) : (
        <>
          <ServiceKasten ergebnis={ergebnis} />
          {ergebnis.online === "unsicher" ? <SelbstKasten ergebnis={ergebnis} /> : <SchalterKasten ergebnis={ergebnis} />}
        </>
      )}

      <section aria-labelledby="zc-unterlagen">
        <h3 id="zc-unterlagen" className="font-display text-lg font-bold text-ink-900">
          Diese Unterlagen brauchen Sie
        </h3>
        {ergebnis.unterlagen.map((g) => (
          <div key={g.titel} className="mt-4">
            <h4 className="font-display text-sm font-bold text-ink-600">{g.titel}</h4>
            {g.hinweis && <p className="mt-1 text-sm text-ink-600">{g.hinweis}</p>}
            <ul className="mt-2 space-y-2 text-[0.9375rem] text-ink-800">
              {g.items.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <Haken className="mt-1.5 h-[0.8125rem] w-[1.0625rem]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="mt-4 text-sm text-ink-600">
          Alle Unterlagen auf einen Blick:{" "}
          <Link href="/vorlagen/checkliste-zulassung/" className="link font-semibold">
            Checkliste zum Ausdrucken
          </Link>
        </p>
      </section>
    </div>
  );
}

function IkfzZusatz({ ergebnis }: { ergebnis: Ergebnis }) {
  return (
    <>
      <p className="mt-4 font-display text-sm font-semibold text-ink-900">Für den Online-Antrag brauchen Sie außerdem:</p>
      <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-700">
        {ergebnis.ikfzZusatz.map((z) => (
          <li key={z}>{z}</li>
        ))}
      </ul>
      {ergebnis.ikfzGrenzen && <p className="mt-3 text-xs leading-relaxed text-ink-600">{ergebnis.ikfzGrenzen}</p>}
    </>
  );
}

function SelbstKasten({ ergebnis }: { ergebnis: Ergebnis }) {
  const ja = ergebnis.online === "ja";
  return (
    <section aria-labelledby="zc-selbst" className="rounded-xl bg-ink-50 p-5">
      <h3 id="zc-selbst" className="font-display text-lg font-bold text-navy">
        {ja ? "Selbst über i-Kfz erledigen" : "Selbst versuchen?"}
      </h3>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-700">
        {ja ? "" : "Klären Sie zuerst die offenen Punkte oben. Passt alles, gilt: "}
        Selbst über i-Kfz ist in der Regel der günstigere Weg. Sie zahlen nur die amtliche Gebühr für{" "}
        {ergebnis.vorgang === "abmeldung"
          ? `die Online-Abmeldung, ${gebuehr(ergebnis, "online")}`
          : `den Onlinevorgang, je nach Behörde und Vorgang ${gebuehr(ergebnis, "online")}${schilderZusatz(ergebnis)}`}
        . Den Antrag stellen Sie im Portal Ihrer Zulassungsbehörde – nicht jede Behörde bietet i-Kfz an.
      </p>
      <IkfzZusatz ergebnis={ergebnis} />
      <Link href="/zulassungsstelle/" className="btn btn-navy mt-5 w-full sm:w-auto">
        Zuständige Zulassungsstelle finden
      </Link>
    </section>
  );
}

function SchalterKasten({ ergebnis }: { ergebnis: Ergebnis }) {
  return (
    <section aria-labelledby="zc-schalter" className="rounded-xl bg-ink-50 p-5">
      <h3 id="zc-schalter" className="font-display text-lg font-bold text-navy">
        Alternativ: an der Zulassungsstelle
      </h3>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-700">
        Sie legen die Unterlagen vor Ort im Original vor. Die amtliche Gebühr am Schalter liegt je nach Behörde
        und Vorgang bei {gebuehr(ergebnis, "schalter")}
        {schilderZusatz(ergebnis)}. Je nach Behörde brauchen Sie dafür einen Termin.
      </p>
      <Link href="/zulassungsstelle/" className="btn btn-secondary mt-5 w-full sm:w-auto">
        Zuständige Zulassungsstelle finden
      </Link>
    </section>
  );
}

function ServiceKasten({ ergebnis, zurueckhaltend = false }: { ergebnis: Ergebnis; zurueckhaltend?: boolean }) {
  const slug = ergebnis.vorgang;
  const cfg = leistungsPreis(slug);
  const kurzname = vorgaenge.find((v) => v.slug === slug)?.label ?? ergebnis.vorgangName;
  if (!cfg) return null;
  const abmeldung = slug === "abmeldung";
  return (
    <section
      aria-labelledby="zc-service"
      className={`rounded-xl p-5 ${zurueckhaltend ? "border border-ink-200" : "bg-brand-50"}`}
    >
      <h3 id="zc-service" className="font-display text-lg font-bold text-navy">
        {zurueckhaltend ? "Lieber abgeben?" : "Wir übernehmen das für Sie"}
      </h3>
      <p className="mt-2 font-display text-sm font-semibold text-ink-700">{kurzname} über KFZ-Zulassungsprofis</p>
      <p className="mt-1 font-display text-3xl font-bold text-navy tabular-nums">
        <Streichpreis betrag={streichpreisText(slug)} />
        {euro(cfg.preis)}
      </p>
      <p className="mt-1 text-sm text-ink-700">
        inkl. amtlicher Gebühren{cfg.enthaeltVersand ? " und Versand" : ""}
        {cfg.schilderMoeglich ? "; Kennzeichenschilder sind nicht enthalten" : ""}
      </p>
      <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-700">
        {abmeldung
          ? "Sie senden uns Fotos von Fahrzeugschein und Plaketten mit freigelegten Codes, wir melden das Fahrzeug bei der zuständigen Zulassungsbehörde ab. Legen Sie die Codes erst frei, wenn das Fahrzeug auf privatem Grund steht."
          : "Sie senden uns Fotos Ihrer Unterlagen und erteilen uns eine Vollmacht, die wir Ihnen digital bereitstellen. Wir reichen den Antrag bei der zuständigen Zulassungsbehörde ein; sie entscheidet über die Zulassung."}{" "}
        {PREIS_VORAB_SATZ}
      </p>
      {ergebnis.ohneCodes && !abmeldung && (
        <p className="mt-2 text-sm leading-relaxed text-ink-700">
          Fehlen Sicherheitscodes, kann die Behörde die Originalpapiere verlangen – das sagen wir Ihnen vorab.
        </p>
      )}
      <TrackedLink
        href={`/auftrag/?leistung=${slug}`}
        event="cta_click"
        props={{ position: "zulassungs_check", service: slug }}
        className={`btn mt-5 w-full sm:w-auto ${zurueckhaltend ? "btn-secondary" : "btn-primary"}`}
      >
        {kurzname} beauftragen
      </TrackedLink>
    </section>
  );
}

function OhneCodesAbmeldung({ ergebnis }: { ergebnis: Ergebnis }) {
  return (
    <section aria-labelledby="zc-weiter" className="rounded-xl bg-ink-50 p-5">
      <h3 id="zc-weiter" className="font-display text-lg font-bold text-navy">
        So geht es weiter
      </h3>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-700">
        Ohne Sicherheitscodes läuft die Abmeldung in der Regel über die Zulassungsbehörde vor Ort; die amtliche
        Gebühr am Schalter liegt bei {gebuehr(ergebnis, "schalter")}. Schildern Sie uns gern Ihre Situation: Wir
        sagen Ihnen offen, ob wir die Abmeldung übernehmen können oder ob Sie besser direkt zur Behörde gehen.
      </p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <Link href="/zulassungsstelle/" className="btn btn-navy">
          Zuständige Zulassungsstelle finden
        </Link>
        <TrackedLink
          href={whatsAppLink(
            "Hallo KFZ-Zulassungsprofis, ich möchte ein Fahrzeug abmelden, meine Papiere haben aber keine Sicherheitscodes.",
          )}
          event="whatsapp_click"
          props={{ position: "zulassungs_check" }}
          external
          className="btn btn-secondary"
        >
          <WhatsAppIcon className="h-5 w-5" color="brand" />
          Situation per WhatsApp schildern
        </TrackedLink>
      </div>
    </section>
  );
}
