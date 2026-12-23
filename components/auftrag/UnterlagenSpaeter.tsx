"use client";

import { useRef, useState } from "react";
import { DocHintToggle, getDocHint } from "../DocHint";
import Haken from "../ui/Haken";
import Aufklapper from "./Aufklapper";
import { track } from "@/lib/analytics";
import { codesPflicht } from "@/lib/codes";
import type { Service } from "@/lib/types";

/** Was wir nach der Bestellung brauchen, zugeklappt: Vor der Bestellung muss niemand Unterlagen suchen. */
export default function UnterlagenSpaeter({ service, online }: { service: Service; online: boolean }) {
  const [offen, setOffen] = useState(false);
  const gezaehlt = useRef(false);
  const pflicht = codesPflicht(service.slug);
  // Bei der Abmeldung stehen die Codes schon im Formular, hier bleibt nur der Rest.
  const punkte = service.checklist.filter((punkt) => !punkt.startsWith("Bei Firmen") && !(pflicht && /Sicherheitscode/.test(punkt)));
  if (punkte.length === 0) return null;
  const danach = `nach der ${online ? "Bestellung" : "Anfrage"}`;

  return (
    <Aufklapper
      id="unterlagen"
      titel={pflicht ? "Außerdem, falls zutreffend" : "Unterlagen: jetzt noch nichts nötig"}
      hinweis={pflicht ? `Schicken Sie uns direkt ${danach}.` : `Handyfotos genügen, erst ${danach}.`}
      offen={offen}
      onWechsel={(an) => {
        setOffen(an);
        if (an && !gezaehlt.current) {
          gezaehlt.current = true;
          track("tool_used", { tool: "unterlagenliste", service: service.slug });
        }
      }}
    >
      {!pflicht && (
        <p>
          Sie schicken die Fotos per WhatsApp oder über die Upload-Seite. Den Link bekommen Sie mit der Bestätigung.
          {punkte.some((punkt) => /eVB/.test(punkt)) && " Die eVB-Nummer bekommen Sie von Ihrer Kfz-Versicherung."}
        </p>
      )}
      <ul className="mt-3 space-y-2 leading-snug text-ink-800">
        {punkte.map((punkt) => {
          const bild = getDocHint(punkt);
          return (
            <li key={punkt} className="flex items-start gap-2.5">
              <Haken className="mt-0.5 h-5 w-5" />
              <span className="min-w-0 flex-1">
                {punkt}
                {bild && <DocHintToggle hint={bild} />}
              </span>
            </li>
          );
        })}
      </ul>
    </Aufklapper>
  );
}
