"use client";

import { useEffect, useState } from "react";
import NummernKarte from "./NummernKarte";
import Auftragskarte from "../ui/Auftragskarte";
import { REFERENZ } from "@/lib/order";

/**
 * Karte neben dem Upload (nur am Computer, am Handy steht der Streifen im Formular): Mit einem Link aus
 * Bestätigung oder Chat zeigt sie die Auftragsnummer, sonst erklärt sie das Abgeben.
 */
export default function UnterlagenKarte() {
  const [nummer, setNummer] = useState("");
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref") ?? "";
    if (REFERENZ.test(ref)) setNummer(ref.toUpperCase());
  }, []);
  if (nummer) return <NummernKarte nummer={nummer} titel="Ihr Vorgang" />;
  return (
    <div className="aufruf-karte">
      <Auftragskarte kennung="abgeben">
        <p className="karte-leistung">Unterlagen hier abgeben</p>
        <p className="karte-zeile mt-2">Mit Ihrer Auftragsnummer ordnen wir die Fotos sofort zu.</p>
      </Auftragskarte>
    </div>
  );
}
