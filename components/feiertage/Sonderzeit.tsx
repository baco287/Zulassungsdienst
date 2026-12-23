"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SERVICEZEITEN_TEXT, SONDERZEIT, sonderzeitPhase } from "@/lib/servicezeit";

type Phase = ReturnType<typeof sonderzeitPhase>;

/**
 * Stand der Sonderzeit (config/betrieb.json). Startet mit dem Stand vom Build, damit das HTML
 * und die erste Darstellung im Browser gleich sind, und rechnet dann jede Minute neu. So
 * verschwinden Hinweise nach dem letzten Tag von selbst, auch ohne neuen Deploy.
 */
function usePhase(beimBau: Phase): Phase {
  const [phase, setPhase] = useState<Phase>(beimBau);
  useEffect(() => {
    const takt = () => setPhase(sonderzeitPhase(new Date()));
    takt();
    const id = window.setInterval(takt, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return phase;
}

/** Kasten auf anderen Seiten (z. B. /kfz-zulassung-24-7/): Verweis auf die Feiertagsseite, solange die Sonderzeit nicht vorbei ist. */
export function SonderzeitHinweis({ beimBau, className = "" }: { beimBau: Phase; className?: string }) {
  const phase = usePhase(beimBau);
  if (!SONDERZEIT || phase === null || phase === "vorbei") return null;
  return (
    <p className={`rounded-control border-l-4 border-mint bg-mint-50 px-4 py-3 leading-relaxed text-ink-700 ${className}`}>
      <strong className="font-semibold text-navy">
        Über die Feiertage: Vom {SONDERZEIT.vonText} bis {SONDERZEIT.bisText} bearbeitet unser Team Aufträge rund um die
        Uhr,
      </strong>{" "}
      auch an Heiligabend, Silvester und Neujahr.{" "}
      <Link href="/kfz-zulassung-feiertage/" className="link whitespace-nowrap">
        Alles zu den Feiertagen
      </Link>
    </p>
  );
}

/**
 * Wann wir antworten, als Satzteil: „innerhalb unserer Servicezeiten (Mo–Fr …)“ oder während der
 * Sonderzeit „über die Feiertage rund um die Uhr (bis 4. Januar)“. Für Sätze wie „Wir antworten …“.
 */
export function Antwortzeit({ beimBau }: { beimBau: Phase }) {
  const phase = usePhase(beimBau);
  if (SONDERZEIT && phase === "aktiv") {
    return <>über die Feiertage rund um die Uhr <span className="whitespace-nowrap">(bis {SONDERZEIT.bisText})</span></>;
  }
  return <>innerhalb unserer Servicezeiten <span className="whitespace-nowrap">({SERVICEZEITEN_TEXT})</span></>;
}

/**
 * Erreichbarkeit als Satzteil oder Zeile: die üblichen Servicezeiten, in der Sonderzeit „bis 4. Januar
 * rund um die Uhr, danach Mo–Fr …“. Startet immer mit den üblichen Zeiten (so steht es auch im HTML
 * und in der Suche) und wechselt im Browser, solange die Sonderzeit läuft.
 */
export function Erreichbar() {
  const phase = usePhase(null);
  if (SONDERZEIT && phase === "aktiv") {
    return (
      <>
        bis {SONDERZEIT.bisText.replace(" ", "\u00a0")} rund um die Uhr, danach{" "}
        <span className="whitespace-nowrap">{SERVICEZEITEN_TEXT}</span>
      </>
    );
  }
  return <span className="whitespace-nowrap">{SERVICEZEITEN_TEXT}</span>;
}

/** Auf der Feiertagsseite selbst: Hinweis, sobald die Sonderzeit vorbei ist. */
export function SonderzeitVorbei({ beimBau, className = "" }: { beimBau: Phase; className?: string }) {
  const phase = usePhase(beimBau);
  if (!SONDERZEIT || phase !== "vorbei") return null;
  return (
    <p
      role="status"
      className={`rounded-control border-l-4 border-hinweis-300 bg-hinweis-50 px-4 py-3 leading-relaxed text-hinweis-900 ${className}`}
    >
      <strong className="font-semibold">Der Feiertagsbetrieb ist beendet.</strong> Seit {SONDERZEIT.danach} gelten
      wieder unsere Servicezeiten: {SERVICEZEITEN_TEXT}. Beauftragen können Sie uns weiterhin rund um die Uhr.{" "}
      <Link href="/kfz-zulassung-24-7/" className="link whitespace-nowrap">
        So geht es außerhalb der Servicezeiten
      </Link>
    </p>
  );
}
