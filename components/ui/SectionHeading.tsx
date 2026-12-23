import type { ReactNode } from "react";

/**
 * Einheitlicher Abschnittskopf: Überschrift und optionaler Einleitungstext.
 * Bewusst ohne Mini-Label darüber. `as` steuert die Ebene, damit die
 * Überschriften-Hierarchie je Seite stimmt. `strich` setzt den kurzen mintgrünen Strich darunter.
 */
export default function SectionHeading({
  id,
  title,
  children,
  strich = false,
  as: Tag = "h2",
  className = "",
}: {
  id?: string;
  title: ReactNode;
  children?: ReactNode;
  strich?: boolean;
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div className={`max-w-[44rem] ${className}`}>
      <Tag id={id} className="h-abschnitt text-navy">
        {title}
      </Tag>
      {strich && <span className="mint-strich" aria-hidden />}
      {children && (
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-600 sm:text-lg sm:leading-relaxed">{children}</p>
      )}
    </div>
  );
}
