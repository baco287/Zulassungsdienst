/* Typen für inhalte/ratgeber-regeln.mjs (die Regeln selbst stehen dort). */
export declare const GRENZEN: Record<string, number | [number, number]>;
export declare const QUELLEN_ERLAUBT: string[];
export declare const VERBOTEN: [RegExp, string][];
export declare function texteVon(eintrag: unknown): [string, string][];
export declare function pruefeRatgeber(
  eintrag: unknown,
  bekannt?: { leistungen?: string[]; ratgeber?: string[]; vergeben?: string[] },
): string[];
