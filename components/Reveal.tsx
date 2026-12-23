import type { ReactNode } from "react";

/**
 * Hülle für Abschnitte und Karten, die beim Scrollen einmal sanft einblenden sollen.
 * Die Bewegung selbst steckt in SanftEinblenden.tsx und app/globals.css.
 */
export default function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: ReactNode;
  /** Verzögerung in Sekunden, für Karten nebeneinander. */
  delay?: number;
  className?: string;
  /** Element-Typ, z. B. "li" innerhalb einer Liste. */
  as?: "div" | "li" | "section";
}) {
  return (
    <Tag className={className} data-ein={Math.round(Math.min(delay, 0.3) * 1000)}>
      {children}
    </Tag>
  );
}
