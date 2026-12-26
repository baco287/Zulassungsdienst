/**
 * Übermittlung von Aufträgen und Unterlagen an den Posteingang.
 *
 * Ablauf (WhatsApp bleibt der Hauptkanal, geht aber nie am Posteingang vorbei):
 *   1. Die Anfrage wird an `public/api/auftrag.php` gesendet. Das Skript
 *      stellt sie samt Anhängen an unser Postfach (site.contact.email) zu und vergibt
 *      eine Referenznummer.
 *   2. Danach führen wir die Kundin oder den Kunden in den WhatsApp-Chat –
 *      mit der Referenz in der vorbefüllten Nachricht, damit das Team den
 *      Chat sofort der eingegangenen E-Mail zuordnen kann.
 *
 * Fällt Schritt 1 aus (Staging auf GitHub Pages, PHP deaktiviert, Netzfehler),
 * greift der bisherige Weg: vorbefüllte WhatsApp-Nachricht bzw. mailto:.
 * Der Kunde bleibt so in jedem Fall handlungsfähig.
 */

import { analyseSitzung } from "./eigeneAnalyse";
import { klickKennung } from "./googleAds";
import { getService } from "./services";
import { site, whatsAppLink } from "./site";
import type { OrderRequest } from "./types";
import { codeFeldName, codeNormal, type CodeArt, type CodeEingabe, type CodeWerte } from "./codes";

/** Neue (KZP-…) und frühere (DZ-…) Referenznummern. */
export const REFERENZ = new RegExp(
  `^(?:${site.referencePrefix}|${site.legacy.referencePrefix})-\\d{8}-[A-Z0-9]{4}$`,
  "i",
);

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Auf GitHub Pages läuft kein PHP – dort direkt den Fallback nutzen. */
export const endpointAvailable = process.env.NEXT_PUBLIC_STAGING !== "1";

export const ENDPOINT = `${basePath}/api/auftrag.php`;

export const UPLOAD_LIMITS = {
  maxFiles: 12,
  maxFileBytes: 10 * 1024 * 1024,
  maxTotalBytes: 25 * 1024 * 1024,
  /** Muss zu ALLOWED in auftrag.php passen. */
  accept: ".jpg,.jpeg,.png,.heic,.heif,.webp,.pdf,image/*,application/pdf",
  extensions: ["jpg", "jpeg", "png", "heic", "heif", "webp", "pdf"],
} as const;

/** Nur eine echte Stripe-Adresse übernehmen – nie auf eine beliebige Seite weiterleiten. */
export function stripeAdresse(url: unknown): string | undefined {
  return typeof url === "string" && url.startsWith("https://checkout.stripe.com/") ? url : undefined;
}

export type SubmitKind = "auftrag" | "unterlagen";

/**
 * Technische Angaben zu einem gescheiterten Versand – für die eigene Auswertung.
 * Enthält nie Formularinhalte oder Dateinamen, nur Zahlen und die Meldung des Browsers.
 */
export interface SubmitDiagnose {
  /** Anzahl der angehängten Dateien. */
  files: number;
  /** Gesamtgröße der Dateien in MB (eine Nachkommastelle). */
  mb: number;
  /** Zeit vom Absenden bis zum Fehler in Millisekunden – sofort gescheitert oder mitten im Upload? */
  ms: number;
  /** HTTP-Statuscode, falls der Server überhaupt geantwortet hat. */
  code?: number;
  /** Meldung des Browsers, z. B. „TypeError: Failed to fetch“. */
  msg?: string;
}

export interface SubmitResult {
  ok: boolean;
  /** Referenznummer, z. B. "KZP-20261120-A7F3". Nur bei ok: true. */
  reference?: string;
  /** Online-Zahlung: Adresse der Stripe-Zahlungsseite, auf die weitergeleitet wird. */
  checkoutUrl?: string;
  /** Online-Zahlung angefordert, aber Stripe hat keine Zahlungsseite geliefert. Die Anfrage ist trotzdem eingegangen. */
  zahlungFehler?: boolean;
  /** Signierter Schlüssel dieser Bestellung: damit lässt sich die Zahlung später fortsetzen (lib/zahlungsstand.ts). */
  zahlungslink?: string;
  error?: string;
  /** Feldname, auf den sich der Fehler bezieht (für die Fehleranzeige). */
  field?: string;
  /** true = Zustellung fehlgeschlagen, Fallback-Kanäle anbieten. */
  fallback?: boolean;
  /**
   * Grund eines Fehlschlags für die Analyse (keine Inhalte).
   *   netz          – die Anfrage kam nicht beim Server an (Verbindung, abgebrochener Upload,
   *                   Datei vom Gerät nicht mehr lesbar)
   *   antwort       – der Server hat geantwortet, aber nicht mit JSON (z. B. Fehlerseite des Hosters)
   *   unbestaetigt  – JSON ohne Bestätigung
   *   server        – der Server hat die Anfrage mit einer Meldung abgelehnt
   */
  reason?: "vorschau" | "server" | "unbestaetigt" | "netz" | "antwort";
  /** Nur bei Fehlschlägen: technische Angaben für die Auswertung. */
  diagnose?: SubmitDiagnose;
}

/** Menschenlesbare Zusammenfassung – für WhatsApp, mailto und die Kopieren-Funktion. */
export function buildMessage(v: OrderRequest, reference?: string): string {
  const service = getService(v.serviceSlug);
  return [
    `Neue Auftragsanfrage über ${site.domain}`,
    reference ? `Referenz: ${reference}` : null,
    "",
    `Leistung: ${service?.name ?? v.serviceSlug}`,
    `Kundenart: ${v.audience === "privat" ? "Privatkunde" : "Gewerbekunde"}`,
    `Name: ${v.name}`,
    v.email ? `E-Mail: ${v.email}` : null,
    v.phone ? `Telefon: ${v.phone}` : null,
    v.zip || v.city ? `PLZ/Ort: ${[v.zip, v.city].filter(Boolean).join(" ")}` : null,
    v.vehicle ? `Fahrzeug: ${v.vehicle}` : null,
    v.message ? `Anmerkung: ${v.message}` : null,
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

/** Kurznachricht, mit der der Chat nach erfolgreicher Übermittlung startet. */
export function followUpMessage(reference: string, serviceName?: string): string {
  return [
    `Hallo KFZ-Zulassungsprofis, ich habe gerade eine Anfrage über die Website gesendet.`,
    serviceName ? `Leistung: ${serviceName}` : null,
    `Referenz: ${reference}`,
  ]
    .filter((l): l is string => l !== null)
    .join("\n");
}

export function followUpWhatsAppLink(reference: string, serviceName?: string): string {
  return whatsAppLink(followUpMessage(reference, serviceName));
}

export function mailtoLink(v: OrderRequest, reference?: string): string {
  const service = getService(v.serviceSlug);
  const subject = `Auftragsanfrage: ${service?.name ?? "Kfz-Zulassung"}${
    reference ? ` (${reference})` : ""
  }`;
  return `mailto:${site.contact.email}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(buildMessage(v, reference))}`;
}

/** Prüft Anzahl, Größe und Endungen, bevor überhaupt hochgeladen wird. */
export function validateFiles(files: File[]): string | null {
  if (files.length > UPLOAD_LIMITS.maxFiles) {
    return `Bitte höchstens ${UPLOAD_LIMITS.maxFiles} Dateien auf einmal.`;
  }
  let total = 0;
  for (const file of files) {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!UPLOAD_LIMITS.extensions.includes(ext as (typeof UPLOAD_LIMITS.extensions)[number])) {
      return `„${file.name}“ hat ein nicht unterstütztes Format. Erlaubt sind Fotos (JPG, PNG, HEIC, WEBP) und PDF.`;
    }
    if (file.size > UPLOAD_LIMITS.maxFileBytes) {
      return `„${file.name}“ ist größer als 10 MB. Bitte verkleinern oder als PDF senden.`;
    }
    total += file.size;
  }
  if (total > UPLOAD_LIMITS.maxTotalBytes) {
    return "Die Dateien sind zusammen größer als 25 MB. Bitte in zwei Schritten senden.";
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/** Anzahl und Gesamtgröße (MB, eine Nachkommastelle) – für die Auswertung, ohne Dateinamen. */
export function dateiAngaben(files: File[]): { files: number; mb: number } {
  const bytes = files.reduce((sum, f) => sum + f.size, 0);
  return { files: files.length, mb: Math.round((bytes / (1024 * 1024)) * 10) / 10 };
}

/** Meldung eines Browserfehlers in Kurzform, z. B. „TypeError: Failed to fetch“. */
export function fehlerText(e: unknown): string {
  const name = e instanceof Error || e instanceof DOMException ? e.name : "";
  const text = e instanceof Error || e instanceof DOMException ? e.message : String(e ?? "");
  return [name, text].filter(Boolean).join(": ").replace(/\s+/g, " ").trim().slice(0, 140) || "unbekannt";
}

/** So lange darf das Einlesen einer Auswahl dauern (Dateien aus der Cloud laden erst nach). */
const LESE_FRIST_MS = 45_000;

function lesen(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") return file.arrayBuffer();
  // Ältere Browser (Safari vor 14.1) kennen File.arrayBuffer() nicht.
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error("Datei nicht lesbar"));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Kopiert eine ausgewählte Datei in den Arbeitsspeicher des Browsers.
 *
 * Hintergrund (Fall vom 29.11.2026): Das Formular hielt bisher nur den Verweis auf die Datei
 * des Geräts. Zwischen Auswahl und „Absenden“ vergehen Minuten; kann das Handy die Datei dann
 * nicht mehr lesen (Foto aus der Cloud, geänderte Datei, Seite lag im Hintergrund), scheitert
 * der ganze Versand sofort – und zwar erst beim Absenden. Mit der Kopie hängt der Versand nicht
 * mehr vom Gerät ab, und eine nicht lesbare Datei fällt schon bei der Auswahl auf.
 *
 * Wirft, wenn die Datei nicht (vollständig) gelesen werden kann.
 */
export async function imSpeicherHalten(file: File): Promise<File> {
  let frist: ReturnType<typeof setTimeout> | undefined;
  const zuLangsam = new Promise<never>((_, reject) => {
    frist = setTimeout(() => reject(new Error("Zeitüberschreitung beim Einlesen")), LESE_FRIST_MS);
  });
  try {
    const daten = await Promise.race([lesen(file), zuLangsam]);
    if (daten.byteLength === 0 && file.size > 0) throw new Error("Datei leer gelesen");
    return new File([daten], file.name, { type: file.type, lastModified: file.lastModified });
  } finally {
    clearTimeout(frist);
  }
}

interface SubmitInput {
  kind: SubmitKind;
  values: OrderRequest;
  files: File[];
  /** Zeitpunkt, an dem das Formular geöffnet wurde (einfache Bot-Erkennung). */
  startedAt: number;
  /** Vorhandene Referenz, wenn Unterlagen nachgereicht werden. */
  reference?: string;
  /**
   * Sicherheitscodes und Fahrgestellnummer aus Schritt 2 (lib/codes.ts). Gehen als eigene Felder und Fotos an
   * api/auftrag.php, das sie prüft und nur in die E-Mail an das Team schreibt.
   */
  codes?: {
    fuer: "abmeldung" | "zulassung";
    fehlen: boolean;
    einSchild: boolean;
    werte: CodeWerte;
  };
  /**
   * Online-Zahlung (Stripe): nur die Auswahl, nie der Betrag – den berechnet der Server
   * selbst aus config/preise.json. Siehe docs/STRIPE-ZAHLUNG.md.
   */
  zahlung?: {
    leistung: string;
    schilder: boolean;
    wunschkennzeichen: boolean;
    /** Ausdrücklicher Wunsch nach sofortigem Beginn (§ 356 Abs. 4 BGB). */
    sofortbeginn: boolean;
    /** Angezeigter Gesamtpreis in Cent – der Server lehnt ab, wenn seine Preisliste etwas anderes sagt. */
    anzeigeCent: number;
  };
  /**
   * Kennung dieses Absendens. Kommt dieselbe Bestellung zweimal an (zweiter Klick, Verbindung
   * brach vor der Antwort ab), legt der Server keinen zweiten Auftrag an.
   */
  vorgang?: string;
}

/**
 * Sendet die Anfrage an den Posteingang.
 * Wirft nicht – Fehler kommen als `{ ok: false, ... }` zurück, damit die UI
 * immer einen brauchbaren Fallback anbieten kann.
 */
export async function submitOrder({
  zahlung,
  kind,
  values,
  files,
  startedAt,
  reference,
  vorgang,
  codes,
}: SubmitInput): Promise<SubmitResult> {
  if (!endpointAvailable) {
    return {
      ok: false,
      fallback: true,
      error: "Der Versand ist in dieser Vorschau-Umgebung nicht aktiv.",
      reason: "vorschau",
    };
  }

  const service = getService(values.serviceSlug);
  const body = new FormData();
  body.set("kind", kind);
  body.set("service", service?.name ?? values.serviceSlug);
  body.set("audience", values.audience === "privat" ? "Privatkunde" : "Autohaus / Gewerbe");
  body.set("name", values.name);
  body.set("email", values.email);
  body.set("phone", values.phone);
  body.set("zip", values.zip);
  body.set("city", values.city);
  body.set("vehicle", values.vehicle);
  body.set("message", values.message);
  body.set("consent", values.consent ? "ja" : "nein");
  body.set("startedAt", String(Math.floor(startedAt / 1000)));
  body.set("website", ""); // Honeypot – bleibt für Menschen leer
  if (reference) body.set("reference", reference);
  // Eigene Webanalyse: Damit api/auftrag.php die Zustellung derselben (anonymen) Sitzung
  // zuordnen kann. Leistung als Kürzel, nicht als Klartext. Siehe lib/eigeneAnalyse.ts.
  const sid = analyseSitzung();
  if (sid) {
    body.set("analyse_sid", sid);
    body.set("analyse_service", values.serviceSlug);
  }
  // Klick-Kennung der Google-Anzeige: nur mit Einwilligung und eingeschaltetem Schalter (lib/googleAds.ts).
  // Der Server legt sie zur Auftragsnummer und schreibt sie bei bezahltem Auftrag ins Protokoll.
  const klick = zahlung ? klickKennung() : null;
  if (klick) {
    body.set("ads_klick", `${klick.art}:${klick.id}`);
    body.set("ads_zeit", String(Math.floor(klick.zeit / 1000)));
    if (klick.kampagne) body.set("ads_kampagne", klick.kampagne);
    if (klick.gruppe) body.set("ads_gruppe", klick.gruppe);
    if (klick.keyword) body.set("ads_keyword", klick.keyword);
  }
  if (zahlung) {
    body.set("zahlung", "online");
    body.set("leistung", zahlung.leistung);
    body.set("schilder", zahlung.schilder ? "lieferung" : "behalten");
    body.set("wunschkennzeichen", zahlung.wunschkennzeichen ? "ja" : "nein");
    body.set("sofortbeginn", zahlung.sofortbeginn ? "ja" : "nein");
    body.set("anzeige_cent", String(zahlung.anzeigeCent));
  }
  if (vorgang) body.set("vorgang", vorgang);
  for (const file of files) body.append("dateien[]", file, file.name);
  const codeFotos: File[] = [];
  if (codes) {
    body.set("codes_fuer", codes.fuer);
    if (codes.fehlen) body.set("codes_fehlen", "ja");
    if (codes.einSchild) body.set("einschild", "ja");
    for (const [art, eingabe] of Object.entries(codes.werte) as [CodeArt, CodeEingabe | undefined][]) {
      if (!eingabe) continue;
      const text = codeNormal(art, eingabe.text);
      if (text) body.set(codeFeldName(art), text);
      if (eingabe.datei) {
        body.set(`codefoto[${art}]`, eingabe.datei, eingabe.datei.name);
        codeFotos.push(eingabe.datei);
      }
    }
  }
  return senden(body, [...files, ...codeFotos]);
}

/** Angebotsanfrage eines Betriebs (components/GewerbeFormular.tsx). */
export interface GewerbeAnfrage {
  firma: string;
  name: string;
  phone: string;
  email: string;
  ort: string;
  /** Ungefähre Anzahl im Monat, als Text aus dem Feld; leer = keine Angabe. */
  anmeldungen: string;
  abmeldungen: string;
  message: string;
  consent: boolean;
}

/** Sendet eine Angebotsanfrage. Wirft nicht, siehe submitOrder. */
export async function submitGewerbe(v: GewerbeAnfrage, startedAt: number, vorgang: string): Promise<SubmitResult> {
  if (!endpointAvailable) {
    return { ok: false, fallback: true, error: "Der Versand ist in dieser Vorschau-Umgebung nicht aktiv.", reason: "vorschau" };
  }
  const body = new FormData();
  body.set("kind", "gewerbe");
  body.set("firma", v.firma.trim());
  body.set("name", v.name.trim());
  body.set("phone", v.phone.trim());
  body.set("email", v.email.trim());
  body.set("city", v.ort.trim());
  body.set("anmeldungen", v.anmeldungen.trim());
  body.set("abmeldungen", v.abmeldungen.trim());
  body.set("message", v.message);
  body.set("consent", v.consent ? "ja" : "nein");
  body.set("startedAt", String(Math.floor(startedAt / 1000)));
  body.set("website", ""); // Honeypot
  body.set("vorgang", vorgang);
  const sid = analyseSitzung();
  if (sid) body.set("analyse_sid", sid);
  return senden(body, []);
}

/** Widerruf eines Vertrags (components/WiderrufFormular.tsx). Wirft nicht, siehe submitOrder. */
export async function submitWiderruf(
  v: { name: string; vertrag: string; email: string },
  startedAt: number,
  vorgang: string,
): Promise<SubmitResult> {
  if (!endpointAvailable) {
    return { ok: false, fallback: true, error: "Der Versand ist in dieser Vorschau-Umgebung nicht aktiv.", reason: "vorschau" };
  }
  const body = new FormData();
  body.set("kind", "widerruf");
  body.set("name", v.name.trim());
  body.set("vertrag", v.vertrag.trim());
  body.set("email", v.email.trim());
  body.set("startedAt", String(Math.floor(startedAt / 1000)));
  body.set("website", ""); // Honeypot
  body.set("vorgang", vorgang);
  return senden(body, []);
}

/** Überträgt ein fertiges Formular an api/auftrag.php und deutet die Antwort. */
async function senden(body: FormData, files: File[]): Promise<SubmitResult> {
  // Für die Auswertung: Was war angehängt, wie lange lief der Versuch, was meldete der Browser?
  const beginn = Date.now();
  const diagnose = (extra: Partial<SubmitDiagnose> = {}): SubmitDiagnose => ({
    ...dateiAngaben(files),
    ms: Date.now() - beginn,
    ...extra,
  });

  let response: Response;
  try {
    response = await fetch(ENDPOINT, { method: "POST", body });
  } catch (e) {
    // Die Anfrage kam nicht an: Netzfehler, abgebrochener Upload, Datei nicht lesbar.
    // Der Kunde darf nicht im Nichts landen.
    return {
      ok: false,
      fallback: true,
      error: "Die Verbindung zum Server kam nicht zustande.",
      reason: "netz",
      diagnose: diagnose({ msg: fehlerText(e) }),
    };
  }

  // Der Server hat geantwortet. Ist die Antwort kein JSON (Fehlerseite des Hosters, kein PHP,
  // abgebrochene Antwort), ist das ein anderer Fall als „keine Verbindung“ – getrennt erfassen.
  let data: SubmitResult | null = null;
  let leseFehler = "";
  try {
    const roh: unknown = await response.json();
    if (roh !== null && typeof roh === "object") data = roh as SubmitResult;
  } catch (e) {
    leseFehler = fehlerText(e);
  }
  if (!data) {
    return {
      ok: false,
      fallback: true,
      error: "Der Server hat nicht wie erwartet geantwortet.",
      reason: "antwort",
      diagnose: diagnose({ code: response.status, msg: leseFehler || "Antwort ohne Inhalt" }),
    };
  }

  // „Gesendet“ nur bei ausdrücklicher Bestätigung: HTTP 2xx UND ok === true UND eine
  // Referenznummer. auftrag.php meldet ok erst, nachdem der Mailserver die Nachricht angenommen
  // hat. HTTP 200 allein (z. B. Fehlerseite des Hosters) zählt nicht.
  if (response.ok && data.ok === true && typeof data.reference === "string" && data.reference !== "") {
    return {
      ok: true,
      reference: data.reference,
      checkoutUrl: stripeAdresse(data.checkoutUrl),
      zahlungFehler: data.zahlungFehler === true,
      zahlungslink: typeof data.zahlungslink === "string" && data.zahlungslink !== "" ? data.zahlungslink : undefined,
    };
  }
  if (response.ok) {
    return {
      ok: false,
      fallback: true,
      error: "Der Server hat den Eingang nicht bestätigt.",
      reason: "unbestaetigt",
      diagnose: diagnose({ code: response.status }),
    };
  }
  // Feldfehler (422/413/415) sind korrigierbar – kein Fallback anbieten,
  // sonst umgeht der Kunde die Prüfung statt die Eingabe zu berichtigen.
  const correctable = response.status >= 400 && response.status < 500;
  return {
    ok: false,
    error: typeof data.error === "string" && data.error !== "" ? data.error : "Die Anfrage konnte nicht übermittelt werden.",
    field: typeof data.field === "string" ? data.field : undefined,
    fallback: !correctable,
    reason: "server",
    diagnose: diagnose({ code: response.status }),
  };
}
