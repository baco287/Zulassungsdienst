"use client";

import { useEffect, useState } from "react";
import { servicestand, type Servicestand } from "@/lib/servicezeit";

/**
 * Aktueller Stand der Servicezeit, jede halbe Minute erneuert. Beim Bauen der Seite und bis zum
 * ersten Takt im Browser null: Das fertige HTML darf keine Uhrzeit vom Build-Tag zeigen.
 */
export function useServicestand(): Servicestand | null {
  const [stand, setStand] = useState<Servicestand | null>(null);
  useEffect(() => {
    const takt = () => setStand(servicestand(new Date()));
    takt();
    const id = window.setInterval(takt, 30_000);
    return () => window.clearInterval(id);
  }, []);
  return stand;
}
