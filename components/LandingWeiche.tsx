"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { istLandingpage } from "@/lib/landing";

/** Zeigt den Inhalt überall außer auf Anzeigen-Landingpages (lib/landing.ts). */
export function AusserhalbLanding({ children }: { children: ReactNode }) {
  return istLandingpage(usePathname()) ? null : <>{children}</>;
}
