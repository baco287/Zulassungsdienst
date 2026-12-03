"use client";

import { Heart } from "lucide-react";
import KennzeichenSchild from "./KennzeichenSchild";
import { schreibweise } from "@/lib/kennzeichen/regeln";
import { pruefzeit } from "@/lib/kennzeichen/verfuegbarkeit";
import { STATUS_TEXT, type Status, type Verfuegbarkeit, type Vorschlag } from "@/lib/kennzeichen/typen";

/** Zustände, die nur eine angebundene Quelle melden kann – sie tragen immer Quelle und Zeitpunkt. */
export const BESTAETIGT = new Set<Status>(["verfuegbar", "nicht_verfuegbar", "reserviert"]);

/** Zustand mit Punkt und Text. „Verfügbar“ & Co. tragen immer Quelle und Zeitpunkt. */
export function StatusZeile({ v }: { v: Verfuegbarkeit }) {
  const belegt = v.quelle && v.geprueftAm;
  return (
    <p className="kz-status" data-status={v.status}>
      <span>
        {STATUS_TEXT[v.status].label}
        {belegt && (
          <span className="font-normal">
            {" "}
            · {v.quelle}, geprüft am {pruefzeit(v.geprueftAm!)}
          </span>
        )}
      </span>
    </p>
  );
}

interface Props {
  v: Vorschlag;
  status: Verfuegbarkeit;
  gemerkt: boolean;
  gewaehlt: boolean;
  onAehnliche: () => void;
  onMerken: () => void;
  onWaehlen: () => void;
}

/**
 * Ein Vorschlag als Karte: Kennzeichen, ein Satz zur Idee, drei Aktionen.
 *
 * Bewusst ohne Verfügbarkeit: Ob ein Kennzeichen frei ist, klärt der Abschluss –
 * einmal, für das gewählte Kennzeichen. Nur ein von einer angebundenen Quelle
 * bestätigter Zustand erscheint auch hier.
 */
export default function VorschlagKarte({ v, status, gemerkt, gewaehlt, onAehnliche, onMerken, onWaehlen }: Props) {
  const name = schreibweise(v);
  const herkunft = v.herkunft === "ki" ? "Idee der KI" : v.herkunft === "eingabe" ? "Deine Eingabe" : null;

  return (
    <li className="kz-karte kz-karte-neu" data-gewaehlt={gewaehlt}>
      {herkunft && <p className={`mb-2 text-[0.8125rem] font-semibold ${v.herkunft === "ki" ? "text-brand-700" : "text-ink-600"}`}>{herkunft}</p>}

      <KennzeichenSchild kuerzel={v.kuerzel} buchstaben={v.buchstaben} ziffern={v.ziffern} zusatz={v.zusatz} />

      <p className="mt-3 text-[0.9375rem] leading-snug text-ink-700">{v.idee}</p>
      {v.hinweise.map((h) => (
        <p key={h.code} className="mt-1.5 text-[0.8125rem] font-semibold leading-snug text-hinweis-900">
          {h.kurztext ?? h.text}
        </p>
      ))}

      {BESTAETIGT.has(status.status) && (
        <div className="mt-3">
          <StatusZeile v={status} />
        </div>
      )}

      <div className="mt-auto flex items-center gap-2 pt-4">
        <button type="button" className={`btn btn-sm min-w-0 flex-1 ${gewaehlt ? "btn-navy" : "btn-primary"}`} aria-pressed={gewaehlt} onClick={onWaehlen}>
          {gewaehlt ? "Gewählt" : "Nehmen"}
          <span className="sr-only">: {name}</span>
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0 px-3"
          aria-pressed={gemerkt}
          aria-label={`Merken: ${name}`}
          title={gemerkt ? "Gemerkt" : "Merken"}
          onClick={onMerken}
        >
          <Heart aria-hidden className="h-5 w-5" fill={gemerkt ? "currentColor" : "none"} strokeWidth={2} />
        </button>
        <button type="button" className="btn btn-secondary btn-sm shrink-0 px-3.5" onClick={onAehnliche}>
          Ähnliche<span className="sr-only"> wie {name}</span>
        </button>
      </div>
    </li>
  );
}
