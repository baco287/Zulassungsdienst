"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { istAuftrag, istLandingpage } from "@/lib/landing";

/** Zeigt den Inhalt überall außer auf Anzeigen-Landingpages und im Auftrag (lib/landing.ts). */
export function AusserhalbLanding({ children }: { children: ReactNode }) {
  const pfad = usePathname();
  return istLandingpage(pfad) || istAuftrag(pfad) ? null : <>{children}</>;
}
