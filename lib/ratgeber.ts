import type { QA, ContentSection } from "./serviceContent";
import { addRanges, euroRange, officialFees, P, plateCosts, wunschkennzeichenHinweis } from "./pricing";
import { ABMELDUNG_GLEICH, BETRIEB, KENNZEICHEN_HINWEIS, ZEIT } from "@/lib/betrieb";
import { isOfficial } from "./indexGate";
import { services } from "./services";
import centerDatei from "@/inhalte/ratgeber.json";
import { pruefeRatgeber } from "@/inhalte/ratgeber-regeln.mjs";
import { PREIS_VORAB, STRIPE_ENABLED } from "./payment";
import {
  gepruefteStellen,
  samstagsMitTermin,
  samstagsPruefdatum,
  samstagsStellen,
  sonntagsStellenAnzahl,
} from "./samstagsoeffnung";

/**
 * Ratgeber-Artikel (SEO/GEO-Content).
 *
 * Jeder Artikel beantwortet eine konkrete Suchfrage rund um die Kfz-Zulassung
 * und verlinkt intern auf passende Leistungen. Die Artikel werden als
 * Article- und FAQPage-JSON-LD ausgezeichnet.
 *
 * Neue Artikel: Objekt ergänzen, eindeutigen `slug` vergeben – Übersicht,
 * Detailseite und Sitemap aktualisieren sich automatisch.
 */

export interface Guide {
  slug: string;
  /** H1 und Meta-Title. */
  title: string;
  /** Meta-Description und Teaser in der Übersicht. */
  description: string;
  /** ISO-Datum der Erstveröffentlichung. */
  datePublished: string;
  /** ISO-Datum der letzten inhaltlichen Aktualisierung. */
  dateModified: string;
  sections: ContentSection[];
  faq: QA[];
  /** Slugs passender Leistungen (CTA-Verlinkung). */
  relatedServices: string[];
  /** Slugs weiterführender Artikel. */
  relatedGuides: string[];
  keywords: string[];
  /** Offizielle Quellen (KBA, BMDV, Gesetze) – als Trust-Signal gerendert. */
  sources?: { label: string; href: string }[];
  /** Kurze Antwort oben im Artikel (nur Artikel aus dem SEO Center). */
  summary?: string;
}

/** Servicezeiten aus config/betrieb.json (z. B. „Mo–Fr 8:00–18:00 Uhr“). */
const SERVICEZEITEN = BETRIEB.abwicklung.servicezeiten.wert;

const FZV = "https://www.gesetze-im-internet.de/fzv_2023";

/* ── Daten für „Zulassungsstelle am Samstag geöffnet“ (berechnet, siehe lib/samstagsoeffnung.ts) ── */

const samstagsAnzahl = samstagsStellen.length;
const samstagsTabelle: ContentSection["table"] =
  samstagsAnzahl > 0
    ? {
        headers: ["Zulassungsstelle", "Bundesland", "Samstag laut Behörde"],
        rows: samstagsStellen.map((s) => [s.stelle.stadt, s.stelle.bundesland, s.angaben.join(" · ")]),
        rowLinks: samstagsStellen.map((s) => `/zulassungsstelle/${s.stelle.slug}/`),
      }
    : undefined;
/** Offizielle Quellen der Samstagsangaben (eine je Behördenseite). */
const samstagsQuellen = [
  ...new Map(
    samstagsStellen
      .filter((s) => isOfficial(s.stelle.oeffnungszeiten?.quelle))
      .map((s) => [
        s.stelle.oeffnungszeiten!.quelle,
        { label: `${s.stelle.stadt}: Öffnungszeiten der Zulassungsbehörde`, href: s.stelle.oeffnungszeiten!.quelle },
      ]),
  ).values(),
];
const samstagsKurz =
  samstagsAnzahl > 0
    ? `Von den ${gepruefteStellen.length} Zulassungsbehörden, deren Angaben wir anhand ihrer offiziellen Seiten geprüft haben, nennen ${samstagsAnzahl} Öffnungszeiten am Samstag.`
    : `Unter den ${gepruefteStellen.length} Zulassungsbehörden, deren Angaben wir anhand ihrer offiziellen Seiten geprüft haben, nennt derzeit keine Öffnungszeiten am Samstag.`;
const sonntagsKurz =
  sonntagsStellenAnzahl === 0
    ? "Öffnungszeiten am Sonntag nennt keine von ihnen."
    : sonntagsStellenAnzahl === 1
      ? "Öffnungszeiten am Sonntag nennt eine von ihnen."
      : `Öffnungszeiten am Sonntag nennen ${sonntagsStellenAnzahl} von ihnen.`;

/** Fest im Code gepflegte Artikel. */
const festeGuides: Guide[] = [
  {
    slug: "was-kostet-eine-kfz-zulassung",
    title: "Was kostet eine Kfz-Zulassung? (2026)",
    description:
      "Amtliche Gebühren, Kennzeichen, Wunschkennzeichen und Zulassungsdienst: Was eine Kfz-Zulassung 2026 wirklich kostet – mit konkreten Beträgen und Spartipps.",
    summary:
      `Die Kosten setzen sich aus amtlicher Gebühr, Kennzeichenschildern und gegebenenfalls dem Servicepreis eines Zulassungsdienstes zusammen. Selbst erledigt kostet die Gebühr je nach Behörde online ${euroRange(officialFees.onlineRegistration)} oder am Schalter ${euroRange(officialFees.counterRegistration)}, dazu kommen ${euroRange(plateCosts)} pro Schilderpaar. Bei KFZ-Zulassungsprofis kostet eine Zulassung ${P.zulassung} inklusive amtlicher Gebühren und Versand, neue Schilder ${P.kennzeichen} pro Paar.`,
    datePublished: "2026-08-13",
    dateModified: "2026-11-23",
    sections: [
      {
        heading: "Die Kosten einer Kfz-Zulassung auf einen Blick",
        paragraphs: [
          "Die Gesamtkosten einer Zulassung setzen sich aus drei Bausteinen zusammen: den amtlichen Gebühren der Zulassungsbehörde, den Kennzeichenschildern und – falls Sie den Vorgang nicht selbst erledigen – dem Servicepreis eines Zulassungsdienstes. Je nach Vorgang und Kommune ergeben sich daraus typischerweise folgende Beträge:",
        ],
        table: {
          headers: ["Vorgang", "i-Kfz online (selbst)", "Am Schalter (selbst)", "Über KFZ-Zulassungsprofis"],
          rows: [
            ["Neuzulassung", `${euroRange(officialFees.onlineRegistration)} + Kennzeichen`, `${euroRange(officialFees.counterRegistration)} + Kennzeichen`, `${P.zulassung} + Kennzeichen`],
            ["Umschreibung / Halterwechsel", `${euroRange(officialFees.onlineRegistration)} + ggf. Kennzeichen`, `${euroRange(officialFees.counterRegistration)} + ggf. Kennzeichen`, `${P.zulassung} + ggf. Kennzeichen`],
            ["Ummeldung nach Umzug", euroRange(officialFees.onlineRegistration), euroRange(officialFees.counterRegistration), `${P.zulassung} komplett`],
            ["Abmeldung", euroRange(officialFees.deregistrationOnline), euroRange(officialFees.deregistrationCounter), `${P.abmeldung} komplett`],
            ["Wunschkennzeichen (Zusatz)", "ca. 12,80 € + Schilder", "ca. 12,80 € + Schilder", `${P.wunschkennzeichen} inkl. amtl. Gebühr + ggf. Schilder`],
            ["Kennzeichenschilder (Paar)", "ca. 20 – 35 €", "ca. 20 – 35 €", `${P.kennzeichen}`],
          ],
        },
      },
      {
        heading: "Selbst machen oder machen lassen? Der ehrliche Vergleich",
        paragraphs: [
          "Welcher Weg der richtige ist, hängt weniger vom Geld ab als von Ihren Voraussetzungen und Ihrer Zeit:",
        ],
        table: {
          headers: ["Kriterium", "i-Kfz online (selbst)", "Behörde vor Ort", "Zulassungsdienst"],
          rows: [
            ["Voraussetzungen", "eID-Ausweis mit PIN, Sicherheitscodes, ePayment", "Termin (Vorlauf je nach Behörde)", "keine – Fotos der Unterlagen genügen"],
            ["Zeitaufwand", "30–60 Min., wenn alles klappt", "halber Tag inkl. Anfahrt/Wartezeit", "ca. 10 Min. für die Beauftragung"],
            ["Dauer bis zur Zulassung", "sofort (vorläufiger Nachweis), Plaketten per Post", "am Termin selbst", `meist ${ZEIT.zulassung}, Schilder per Post in ${ZEIT.kennzeichenDativ}`],
            ["Gesamtkosten (Zulassung)", euroRange(addRanges(officialFees.onlineRegistration, plateCosts)), euroRange(addRanges(officialFees.counterRegistration, plateCosts)), `${P.zulassung} + ggf. Kennzeichen`],
            ["Scheitert häufig an …", "eID-PIN, alten Papieren, Portal-Fehlern", "Terminmangel", "–"],
          ],
        },
      },
      {
        heading: "Selbst zulassen oder Zulassungsdienst beauftragen?",
        paragraphs: [
          `Wer Zeit hat, einen Termin bekommt und alle Unterlagen beisammen hat, zahlt beim Selbermachen nur Gebühren und Schilder – zusammen je nach Behörde und Weg ${euroRange([officialFees.onlineRegistration[0] + plateCosts[0], officialFees.counterRegistration[1] + plateCosts[1]])}. In der Praxis kommt oft etwas dazwischen: Wie schnell es einen Termin gibt, ist je nach Behörde sehr unterschiedlich, und für den Behördengang geht leicht ein halber Arbeitstag verloren.`,
          `Ein Zulassungsdienst übernimmt den kompletten Vorgang gegen einen Servicepreis. Bei KFZ-Zulassungsprofis kosten Neuzulassung, Umschreibung, Ummeldung und Wiederzulassung je ${P.zulassung} – amtliche Gebühren und versicherter Versand sind darin bereits enthalten. Werden neue Kennzeichenschilder benötigt, kommen ${P.kennzeichen} pro Paar dazu. Die Abmeldung kostet ${P.abmeldung} inklusive Gebühren. Sie wissen also vorher genau, was auf Sie zukommt.`,
        ],
      },
      {
        heading: "Versteckte Kosten vermeiden",
        paragraphs: [
          "Achten Sie beim Vergleich von Anbietern darauf, ob amtliche Gebühren und Kennzeichen im Preis enthalten sind oder zusätzlich berechnet werden – hier unterscheiden sich die Angebote erheblich. Seriöse Anbieter bestätigen den Endpreis verbindlich, bevor Sie beauftragen. Zusatzkosten können bei Sonderfällen entstehen, etwa bei Sondergrößen der Kennzeichen, besonders eiligen Aufträgen oder wenn eine Behörde Originaldokumente verlangt.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet es, ein Auto selbst anzumelden?",
        answer:
          `Beim Selbermachen zahlen Sie die amtliche Gebühr (online ${euroRange(officialFees.onlineRegistration)}, am Schalter ${euroRange(officialFees.counterRegistration)}, je nach Behörde) plus Kennzeichenschilder (${euroRange(plateCosts)} pro Paar). Dazu kommt Ihr Zeitaufwand für Termin und Behördengang.`,
      },
      {
        question: "Was kostet ein Zulassungsdienst?",
        answer:
          `KFZ-Zulassungsprofis berechnet ${P.zulassung} inkl. Gebühren und Versand, zzgl. ${P.kennzeichen} für neue Kennzeichenschilder; die Abmeldung kostet ${P.abmeldung}.`,
      },
      {
        question: "Ist die Online-Zulassung (i-Kfz) günstiger als der Schalter?",
        answer:
          `Ja, die amtliche Gebühr für vollständig digitale Vorgänge ist niedriger (${euroRange(officialFees.onlineRegistration)} statt ${euroRange(officialFees.counterRegistration)}, je nach Behörde). Voraussetzung ist eine elektronische Identifizierung – der Online-Ausweis mit PIN oder eine BundID mit ELSTER-Zertifikat – und Fahrzeugdokumente mit Sicherheitscodes.`,
      },
      {
        question: "Wer zahlt die Kfz-Steuer und wann?",
        answer:
          "Die Kfz-Steuer wird ab dem Tag der Zulassung fällig und per SEPA-Lastschrift vom Hauptzollamt eingezogen. Ein SEPA-Mandat ist deshalb Pflichtbestandteil jeder Zulassung.",
      },
    ],
    relatedServices: ["neuzulassung", "halterwechsel", "abmeldung"],
    relatedGuides: ["auto-anmelden-unterlagen", "i-kfz-online-zulassung", "wunschkennzeichen-reservieren"],
    keywords: [
      "Kfz-Zulassung Kosten",
      "Auto anmelden Kosten",
      "Zulassung Gebühren 2026",
      "was kostet Auto ummelden",
    ],
    sources: [
      { label: "Kraftfahrt-Bundesamt: i-Kfz – internetbasierte Fahrzeugzulassung", href: "https://www.kba.de/DE/Themen/ZentraleRegister/Digitale_Fahrzeugzulassung/iKfz/ikfz_node.html" },
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
      { label: "Gebührenordnung für Maßnahmen im Straßenverkehr (GebOSt)", href: "https://www.gesetze-im-internet.de/stgebo_2011/" },
    ],
  },

  {
    slug: "auto-anmelden-unterlagen",
    title: "Auto anmelden: Unterlagen-Checkliste",
    description:
      "Checkliste für die Kfz-Anmeldung: Zulassungsbescheinigung, eVB-Nummer, SEPA-Mandat & Co. – plus Sonderfälle für Neuwagen, Gebrauchtwagen und Importe.",
    summary:
      "Für jede Zulassung brauchen Sie Personalausweis (oder Reisepass mit Meldebescheinigung), die eVB-Nummer Ihrer Kfz-Haftpflicht, ein SEPA-Lastschriftmandat für die Kfz-Steuer und die Zulassungsbescheinigung Teil II, beim Neuwagen gegebenenfalls das CoC-Papier. Beim Gebrauchtwagenkauf kommen Zulassungsbescheinigung Teil I, Kaufvertrag und der Nachweis einer gültigen Hauptuntersuchung hinzu. Erledigt ein Zulassungsdienst die Anmeldung, ist zusätzlich eine Vollmacht nötig.",
    datePublished: "2026-08-13",
    dateModified: "2026-08-13",
    sections: [
      {
        heading: "Die Grundausstattung für jede Zulassung",
        paragraphs: [
          "Egal ob Neuwagen, Gebrauchtwagen oder Wiederzulassung – diese Unterlagen verlangt jede Zulassungsbehörde:",
        ],
        list: [
          "Personalausweis oder Reisepass (bei Reisepass zusätzlich Meldebescheinigung)",
          "eVB-Nummer: die elektronische Versicherungsbestätigung Ihrer Kfz-Haftpflicht",
          "SEPA-Lastschriftmandat für die Kfz-Steuer",
          "Zulassungsbescheinigung Teil II (Fahrzeugbrief) – beim Neuwagen ggf. das CoC-Papier",
        ],
        image: {
          src: "/images/fahrzeugschein-fahrzeugbrief.webp",
          alt: "Muster von Fahrzeugschein (Teil I, Vorder- und Rückseite) und Fahrzeugbrief (Teil II) im gleichen Maßstab nebeneinander",
          caption:
            "Muster im gleichen Maßstab: links der Fahrzeugschein (Teil I, gehört ins Auto) von vorne und hinten, rechts der größere Fahrzeugbrief (Teil II, gehört sicher nach Hause).",
        },
      },
      {
        heading: "Zusätzliche Unterlagen je nach Fall",
        paragraphs: [
          "Je nach Vorgang kommen weitere Dokumente hinzu. Beim Gebrauchtwagenkauf (Umschreibung): Zulassungsbescheinigung Teil I, Kaufvertrag und der Nachweis einer gültigen Hauptuntersuchung (HU). Bei abgemeldeten Fahrzeugen: zusätzlich die Abmeldebescheinigung, falls vorhanden. Bei Firmenfahrzeugen: Gewerbeanmeldung oder Handelsregisterauszug. Bei Importen aus der EU: das CoC-Papier; bei Nicht-EU-Importen ein Vollgutachten nach § 21 StVZO.",
          "Lassen Sie einen Zulassungsdienst den Vorgang erledigen, kommt lediglich eine Vollmacht hinzu – bei KFZ-Zulassungsprofis stellen wir sie Ihnen digital vorbereitet zur Verfügung. Für den Start genügen Fotos oder Scans aller Dokumente; Originale sind nur nötig, wenn die Behörde sie ausdrücklich verlangt.",
        ],
        links: [
          {
            href: "/vorlagen/vollmacht-zulassung/",
            label: "Vollmacht Kfz-Zulassung: Muster, wenn jemand anderes zur Zulassungsstelle geht",
          },
        ],
      },
      {
        heading: "Die häufigsten Stolpersteine",
        paragraphs: [
          "Drei Fehler verzögern Zulassungen immer wieder: Erstens eine fehlende oder abgelaufene eVB-Nummer – sie ist meist nur wenige Monate gültig und muss zum Vorgang passen (z. B. spezielle eVB für Kurzzeitkennzeichen). Zweitens eine abgelaufene HU beim Gebrauchtwagen – ohne gültige Prüfplakette keine Umschreibung. Drittens fehlende Unterschriften, etwa auf dem SEPA-Mandat oder der Vollmacht. Ein guter Zulassungsdienst prüft die Unterlagen deshalb vor der Einreichung auf Vollständigkeit.",
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich ein Auto ohne eVB-Nummer anmelden?",
        answer:
          "Nein. Die eVB-Nummer ist der Nachweis der gesetzlich vorgeschriebenen Kfz-Haftpflicht und für jede Zulassung Pflicht. Sie erhalten sie kostenlos von Ihrer Versicherung, oft innerhalb von Minuten.",
      },
      {
        question: "Brauche ich für die Anmeldung eine gültige HU?",
        answer:
          "Bei Gebrauchtwagen ja – ohne gültige Hauptuntersuchung keine Umschreibung oder Wiederzulassung. Neuwagen sind davon ausgenommen, die erste HU steht erst nach drei Jahren an.",
      },
      {
        question: "Kann jemand anderes mein Auto für mich anmelden?",
        answer:
          "Ja, mit einer schriftlichen Vollmacht plus Ausweiskopie des Halters kann eine bevollmächtigte Person oder ein Zulassungsdienst die Anmeldung übernehmen. Genau so funktioniert unser Service.",
      },
      {
        question: "Was ist das CoC-Papier?",
        answer:
          "Das Certificate of Conformity ist die EG-Übereinstimmungsbescheinigung des Herstellers. Es belegt, dass ein Fahrzeug einer EU-Typgenehmigung entspricht, und ersetzt bei fabrikneuen oder importierten Fahrzeugen die noch nicht vorhandene deutsche Zulassungsbescheinigung Teil II.",
      },
    ],
    relatedServices: ["neuzulassung", "halterwechsel", "wiederzulassung"],
    relatedGuides: ["auto-anmelden-ohne-fahrzeugschein", "evb-nummer", "was-kostet-eine-kfz-zulassung", "fahrzeugpapiere-sicherheitscodes", "fahrzeugzulassung-unternehmen", "auto-anmelden-ohne-tuev", "auto-zulassen-ohne-fahrzeugbrief"],
    keywords: [
      "Auto anmelden Unterlagen",
      "Kfz anmelden was brauche ich",
      "Auto zulassen Checkliste",
      "Dokumente Kfz-Zulassung",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 6 Antrag auf Zulassung", href: `${FZV}/__6.html` },
      { label: "Straßenverkehrs-Zulassungs-Ordnung (StVZO), Anlage VIII (Fristen der Hauptuntersuchung)", href: "https://www.gesetze-im-internet.de/stvzo_2012/anlage_viii.html" },
      { label: "Verwaltungsverfahrensgesetz (VwVfG), § 14 Bevollmächtigte und Beistände", href: "https://www.gesetze-im-internet.de/vwvfg/__14.html" },
    ],
  },

  {
    slug: "auto-ummelden-nach-umzug",
    title: "Auto ummelden nach Umzug: Fristen, Kosten und Ablauf",
    description:
      "Nach dem Umzug das Auto ummelden: welche Frist gilt, was es kostet, ob Sie Ihr Kennzeichen behalten können – und wie die Ummeldung ohne Behördengang funktioniert.",
    summary:
      `Nach einem Umzug müssen Sie die neue Adresse unverzüglich der Zulassungsbehörde mitteilen; eine feste Tagesfrist gibt es nicht. Bleiben Sie im bisherigen Zulassungsbezirk, genügt die Adressänderung in der Zulassungsbescheinigung Teil I, ziehen Sie in einen anderen Bezirk, wird das Fahrzeug umgemeldet – Ihr Kennzeichen dürfen Sie behalten. Über KFZ-Zulassungsprofis kostet die Ummeldung ${P.zulassung} inklusive Gebühren und Versand.`,
    datePublished: "2026-08-13",
    dateModified: "2026-12-29",
    sections: [
      {
        heading: "Muss ich mein Auto nach dem Umzug ummelden?",
        paragraphs: [
          "Ja. Die Fahrzeug-Zulassungsverordnung verpflichtet Halter, eine Adressänderung unverzüglich der Zulassungsbehörde mitzuteilen. Dabei gibt es zwei Fälle: Ziehen Sie innerhalb Ihres bisherigen Zulassungsbezirks um, genügt die Adressänderung in der Zulassungsbescheinigung Teil I. Ziehen Sie in einen anderen Bezirk, wird das Fahrzeug umgemeldet – Ihr Kennzeichen dürfen Sie dank bundesweiter Kennzeichenmitnahme trotzdem behalten.",
          "Wer die Ummeldung aufschiebt, riskiert ein Verwarnungsgeld und praktische Probleme: HU-Erinnerungen, Rückrufe oder Bußgeldbescheide erreichen Sie nicht mehr, und im Schadenfall kann die veraltete Adresse Diskussionen mit der Versicherung auslösen.",
        ],
      },
      {
        heading: "So läuft die Ummeldung ohne Behördengang",
        paragraphs: [
          `Statt einen Termin bei der neuen Zulassungsstelle zu jagen, können Sie die Ummeldung komplett digital erledigen lassen: Sie fotografieren Zulassungsbescheinigung Teil I und II sowie Ihren Ausweis mit neuer Adresse (oder die Meldebescheinigung), erteilen eine digitale Vollmacht – und der Zulassungsdienst übernimmt den Rest. Bei KFZ-Zulassungsprofis dauert das in der Regel ${ZEIT.zulassung}; die aktualisierten Papiere und gegebenenfalls neue Kennzeichen kommen per versichertem Versand.`,
        ],
        list: [
          "Zulassungsbescheinigung Teil I (Fahrzeugschein)",
          "Zulassungsbescheinigung Teil II (Fahrzeugbrief)",
          "Ausweis mit neuer Adresse oder Meldebescheinigung",
          "SEPA-Mandat für die Kfz-Steuer",
          "eVB-Nummer: bei Versichererwechsel nötig, manche Behörden verlangen sie auch sonst",
        ],
      },
      {
        heading: "Ummelden vergessen: Was jetzt droht",
        paragraphs: [
          "Liegt der Umzug schon Monate oder Jahre zurück, holen Sie die Meldung einfach nach. Die Pflicht erledigt sich nicht von selbst: Sie besteht, bis die Behörde Bescheid weiß (§ 15 Abs. 1 FZV). Der Ablauf und die Unterlagen sind dieselben wie bei einer rechtzeitigen Ummeldung. Je länger Sie warten, desto unangenehmer kann es werden:",
        ],
        table: {
          headers: ["Situation", "Was passieren kann"],
          rows: [
            ["Änderung nicht gemeldet", "Verwarnungsgeld, Regelsatz 15 € (Nr. 180 Bußgeldkatalog)"],
            ["Behörde wird tätig", "Sie kann den Betrieb des Fahrzeugs untersagen, bis Sie die Pflicht erfüllt haben (§ 15 Abs. 1 und 4 FZV)"],
            ["Trotz Untersagung gefahren", "Regelsatz 40 € (Nr. 178a Bußgeldkatalog)"],
            ["Umzug in einen anderen Bezirk, Anordnung ignoriert", "Die Behörde kann die Zulassungsbescheinigung mit einer Frist von vier Wochen aufbieten. Läuft sie erfolglos ab, endet die Zulassung (§ 15 Abs. 4 FZV)"],
          ],
        },
      },
      {
        heading: "So holen Sie die Ummeldung nach",
        paragraphs: ["Auch nach langer Zeit sind es nur wenige Schritte:"],
        list: [
          "Prüfen Sie zuerst, ob die Hauptuntersuchung noch gültig ist.",
          "Halten Sie Fahrzeugschein und Ausweis mit neuer Adresse oder Meldebescheinigung bereit; den Fahrzeugbrief brauchen Sie bei einem neuen Kennzeichen.",
          "Haben Sie schon Post von der Zulassungsbehörde, halten Sie die Frist darin ein und melden Sie sich dort.",
          "Teilen Sie die neue Adresse auch Ihrer Kfz-Versicherung mit.",
        ],
      },
    ],
    faq: [
      {
        question: "Ich habe vergessen, mein Auto umzumelden, seit zwei Jahren. Was passiert?",
        answer:
          "Holen Sie die Ummeldung sofort nach, das geht auch nach Jahren ganz normal. Der Bußgeldkatalog sieht für die versäumte Meldung einen Regelsatz von 15 € vor. Reagieren Sie auf eine Anordnung der Behörde nicht, kann sie den Betrieb des Autos untersagen; nach einem Umzug in einen anderen Bezirk kann am Ende die Zulassung erlöschen (§ 15 FZV).",
      },
      {
        question: "Welche Frist gilt für die Ummeldung nach dem Umzug?",
        answer:
          "Gesetzlich gilt „unverzüglich“ – eine feste Tagesfrist gibt es nicht. Erledigen Sie die Ummeldung am besten innerhalb der ersten Wochen nach dem Umzug, spätestens zusammen mit der Anmeldung beim Einwohnermeldeamt.",
      },
      {
        question: "Kann ich mein Kennzeichen beim Umzug behalten?",
        answer:
          "Ja, seit 2015 bundesweit. Das Kennzeichen bleibt auch beim Wechsel in einen anderen Zulassungsbezirk bestehen – nur die Adresse in den Papieren wird geändert.",
      },
      {
        question: "Was kostet das Ummelden nach einem Umzug?",
        answer:
          `Am Schalter zahlen Sie amtliche Gebühren von rund 26 – 30 € plus ggf. neue Kennzeichen. Über KFZ-Zulassungsprofis kostet die Ummeldung ${P.zulassung} inklusive Gebühren und Versand (neue Schilder ggf. zzgl. ${P.kennzeichen}) – ganz ohne Behördentermin.`,
      },
      {
        question: "Muss ich bei der Ummeldung die Versicherung wechseln?",
        answer:
          "Nein. Ihre Kfz-Versicherung bleibt bestehen; teilen Sie ihr nur die neue Adresse mit, da sich durch die Regionalklasse der Beitrag ändern kann. Eine neue eVB-Nummer brauchen Sie bei einem Versichererwechsel; manche Zulassungsbehörden verlangen sie aber auch ohne Wechsel – fordern Sie sie vorsorglich kostenlos an.",
      },
    ],
    relatedServices: ["ummeldung", "adressaenderung", "wunschkennzeichen"],
    relatedGuides: ["kennzeichen-mitnehmen", "was-kostet-eine-kfz-zulassung", "wunschkennzeichen-reservieren"],
    keywords: [
      "Auto ummelden Umzug",
      "Kfz ummelden Frist",
      "Auto ummelden Kosten",
      "Ummeldung andere Stadt",
      "Auto ummelden vergessen",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 15 Mitteilungspflichten bei Änderungen", href: `${FZV}/__15.html` },
      { label: "Bußgeldkatalog-Verordnung (BKatV), Anlage", href: "https://www.gesetze-im-internet.de/bkatv_2013/anlage.html" },
      { label: "Bundesministerium für Verkehr: Überblick über die Kraftfahrzeugkennzeichen", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/ueberblick-ueber-die-kraftfahrzeugkennzeichen" },
    ],
  },

  {
    slug: "evb-nummer",
    title: "eVB-Nummer: Was sie ist und wie Sie sie sofort bekommen",
    description:
      "Die elektronische Versicherungsbestätigung (eVB) einfach erklärt: wofür die 7-stellige Nummer nötig ist, wie Sie sie kostenlos erhalten und wie lange sie gültig ist.",
    summary:
      "Die eVB-Nummer ist ein 7-stelliger Code aus Buchstaben und Ziffern, mit dem Ihre Kfz-Versicherung der Zulassungsbehörde die Haftpflichtversicherung bestätigt – ohne gültige eVB gibt es keine Zulassung. Sie erhalten sie kostenlos und unverbindlich von Ihrem Versicherer, online sofort oder telefonisch über die Hotline. Je nach Versicherer ist sie mehrere Wochen bis Monate gültig und gilt für genau einen Zulassungsvorgang.",
    datePublished: "2026-08-13",
    dateModified: "2026-08-13",
    sections: [
      {
        heading: "Was ist die eVB-Nummer?",
        paragraphs: [
          "Die eVB-Nummer (elektronische Versicherungsbestätigung) ist ein 7-stelliger Code aus Buchstaben und Ziffern, mit dem Ihre Kfz-Versicherung der Zulassungsbehörde bestätigt, dass für das Fahrzeug eine Haftpflichtversicherung besteht. Ohne gültige eVB führt keine Behörde eine Zulassung durch – sie ist damit neben den Fahrzeugpapieren das wichtigste Dokument jedes Zulassungsvorgangs.",
          "Die Nummer ersetzt die frühere Doppelkarte aus Papier: Die Behörde ruft die hinterlegten Versicherungsdaten elektronisch ab, sobald Sie die eVB angeben.",
        ],
      },
      {
        heading: "So erhalten Sie Ihre eVB – meist in Minuten",
        paragraphs: [
          "Die eVB-Nummer ist kostenlos und unverbindlich. Sie erhalten sie auf drei Wegen: online über die Website oder App Ihres Versicherers (sofort), telefonisch bei der Hotline oder im Rahmen eines Versicherungsvergleichs beim Abschluss eines neuen Vertrags. Die Nummer kommt in der Regel per E-Mail oder SMS und ist je nach Versicherer mehrere Wochen bis Monate gültig.",
          "Wichtig: Die eVB ist zweckgebunden. Für ein Kurzzeitkennzeichen brauchen Sie eine spezielle Kurzzeit-eVB, für ein Saisonkennzeichen muss der Saisonzeitraum zum Vertrag passen. Geben Sie bei der Anforderung deshalb immer an, wofür Sie die eVB benötigen.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet eine eVB-Nummer?",
        answer:
          "Nichts. Die eVB ist eine kostenlose Bestätigung Ihrer Versicherung und verpflichtet Sie nicht zum Vertragsabschluss – bezahlt wird erst die tatsächliche Versicherungsprämie ab Zulassung.",
      },
      {
        question: "Wie lange ist eine eVB-Nummer gültig?",
        answer:
          "Je nach Versicherer meist zwischen einem und sechs Monaten. Ist die Nummer abgelaufen, fordern Sie einfach kostenlos eine neue an.",
      },
      {
        question: "Kann ich mit einer eVB mehrere Fahrzeuge zulassen?",
        answer:
          "Nein, jede eVB gilt für genau einen Zulassungsvorgang bzw. ein Fahrzeug. Für ein zweites Fahrzeug benötigen Sie eine weitere eVB.",
      },
      {
        question: "Brauche ich die eVB auch für die Abmeldung?",
        answer:
          "Nein. Für die Außerbetriebsetzung ist keine Versicherungsbestätigung nötig – die eVB brauchen Sie nur bei An-, Um- und Wiederzulassungen.",
      },
    ],
    relatedServices: ["neuzulassung", "halterwechsel", "kurzzeitkennzeichen"],
    relatedGuides: ["evb-nummer-erhalten-was-nun", "auto-anmelden-unterlagen", "was-kostet-eine-kfz-zulassung", "halterwechsel-nach-autokauf"],
    keywords: ["eVB-Nummer", "elektronische Versicherungsbestätigung", "eVB sofort online", "eVB kostenlos"],
  },

  {
    slug: "evb-nummer-erhalten-was-nun",
    title: "eVB-Nummer erhalten – was jetzt?",
    description:
      "Die eVB-Nummer ist da – was nun? Schritt für Schritt von der Versicherungsbestätigung zur fertigen Zulassung: Unterlagen, Wege, Fristen, typische Fehler.",
    summary:
      "Prüfen Sie zuerst, ob die eVB zum geplanten Vorgang passt, auf den künftigen Halter ausgestellt ist und wie lange sie gilt. Dann stellen Sie die übrigen Unterlagen zusammen – Ausweis, Fahrzeugbrief oder CoC-Papier, beim Gebrauchtwagen Fahrzeugschein und HU-Nachweis, dazu das SEPA-Mandat – und wählen den Weg: Termin bei der Zulassungsstelle, Online-Zulassung über i-Kfz oder Zulassungsdienst. Fahren dürfen Sie erst, wenn das Fahrzeug zugelassen ist.",
    datePublished: "2026-08-19",
    dateModified: "2026-08-19",
    sections: [
      {
        heading: "Schritt 1: eVB-Nummer prüfen",
        paragraphs: [
          "Bevor Sie weitermachen, ein kurzer Check der 7-stelligen Nummer: Passt die eVB zum geplanten Vorgang? Eine normale Kfz-eVB gilt nicht für Kurzzeitkennzeichen, und bei Saisonkennzeichen muss der Saisonzeitraum zum Versicherungsvertrag passen. Prüfen Sie außerdem, auf wen die eVB ausgestellt ist – sie muss zum künftigen Halter gehören – und notieren Sie sich, wie lange sie gültig ist: Je nach Versicherer sind das wenige Wochen bis mehrere Monate.",
          "Wichtig zu wissen: Die eVB allein ist noch kein Versicherungsschutz zum Losfahren. Der Schutz beginnt mit der Zulassung des Fahrzeugs – bis dahin ist die eVB nur die Bestätigung, dass Ihre Versicherung einspringen wird.",
        ],
      },
      {
        heading: "Schritt 2: Restliche Unterlagen zusammenstellen",
        paragraphs: [
          "Mit der eVB haben Sie das wichtigste Puzzlestück – für die Zulassung fehlen aber noch ein paar Dokumente:",
        ],
        list: [
          "Personalausweis oder Reisepass (mit Meldebescheinigung)",
          "Zulassungsbescheinigung Teil II (Fahrzeugbrief) bzw. CoC-Papier beim Neuwagen",
          "Zulassungsbescheinigung Teil I und HU-Nachweis beim Gebrauchtwagen",
          "SEPA-Lastschriftmandat für die Kfz-Steuer",
          "Kaufvertrag (bei Umschreibung empfohlen)",
        ],
      },
      {
        heading: "Schritt 3: Zulassungsweg wählen",
        paragraphs: [
          "Jetzt haben Sie drei Möglichkeiten. Erstens der Schaltertermin bei der Zulassungsstelle: der klassische Weg – mit Terminsuche, Anfahrt und Wartezeit. Zweitens die Online-Zulassung über das i-Kfz-Portal Ihrer Behörde: die günstigste Option, aber nur mit Personalausweis mit aktivierter Online-Funktion, Dokumenten mit Sicherheitscodes und funktionierendem ePayment. Drittens ein Zulassungsdienst: Sie senden Fotos Ihrer Unterlagen samt eVB, erteilen eine digitale Vollmacht – und bekommen gestempelte Kennzeichen und Papiere nach Hause geliefert, ohne Termin und ohne eID.",
          `Bei KFZ-Zulassungsprofis geben Sie die eVB-Nummer einfach im Online-Auftrag oder per WhatsApp an – wir übernehmen ab hier den kompletten Behördenvorgang, in der Regel in ${ZEIT.zulassungDativ}.`,
        ],
      },
      {
        heading: "Nicht zu lange warten – und diese Fehler vermeiden",
        paragraphs: [
          "Die eVB läuft ab: Wer die Zulassung monatelang aufschiebt, braucht irgendwann eine neue Nummer (kostenlos, aber vermeidbarer Aufwand). Drei Fehler sehen wir immer wieder: Erstens Zahlendreher beim Abtippen – die eVB besteht aus Buchstaben und Ziffern, am besten kopieren statt abtippen. Zweitens die falsche eVB-Art, etwa eine normale eVB für ein Kurzzeitkennzeichen. Drittens der Irrglaube, mit eVB dürfe man schon fahren – gefahren wird erst mit gültiger Zulassung und gestempelten Kennzeichen.",
        ],
      },
    ],
    faq: [
      {
        question: "Darf ich mit der eVB-Nummer schon fahren?",
        answer:
          "Nein. Die eVB bestätigt nur, dass Versicherungsschutz ab Zulassung besteht. Gefahren werden darf erst, wenn das Fahrzeug zugelassen ist – mit gestempelten Kennzeichen oder, nach einer i-Kfz-Online-Zulassung, mit dem vorläufigen Zulassungsnachweis.",
      },
      {
        question: "Wie schnell sollte ich die eVB nach Erhalt einlösen?",
        answer:
          `Möglichst zeitnah. Die eVB ist je nach Versicherer nur wenige Wochen bis Monate gültig; eine abgelaufene Nummer müssen Sie kostenlos neu anfordern. Über einen Zulassungsdienst ist die Zulassung meist in ${ZEIT.zulassungDativ} erledigt.`,
      },
      {
        question: "Kann ich dieselbe eVB für ein anderes Fahrzeug verwenden?",
        answer:
          "Nein, jede eVB gilt für genau einen Zulassungsvorgang. Wenn sich das Fahrzeug ändert (z. B. anderer Gebrauchtwagen gekauft), fordern Sie bei Ihrer Versicherung einfach eine neue eVB an.",
      },
      {
        question: "Was passiert nach der Zulassung mit meiner Versicherung?",
        answer:
          "Die Zulassungsbehörde meldet die Zulassung elektronisch an Ihren Versicherer; damit beginnt der Vertrag automatisch. Sie müssen die Versicherung nicht separat informieren – die erste Beitragsrechnung kommt von selbst.",
      },
    ],
    relatedServices: ["neuzulassung", "halterwechsel", "wiederzulassung"],
    relatedGuides: ["evb-nummer", "auto-anmelden-unterlagen", "i-kfz-online-zulassung", "halterwechsel-nach-autokauf"],
    keywords: [
      "eVB-Nummer erhalten was nun",
      "eVB einlösen",
      "mit eVB Auto anmelden",
      "eVB-Nummer nächste Schritte",
      "wie lange eVB gültig",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 3 Notwendigkeit einer Zulassung", href: `${FZV}/__3.html` },
      { label: "FZV, § 31 Zulässigkeit der sofortigen Inbetriebsetzung", href: `${FZV}/__31.html` },
      { label: "FZV, § 32 Vorläufiger Zulassungsnachweis", href: `${FZV}/__32.html` },
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung (i-Kfz)", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
    ],
  },

  {
    slug: "i-kfz-online-zulassung",
    title: "i-Kfz: Auto online zulassen – so geht es",
    description:
      "Seit 2023 gehen alle Zulassungsvorgänge online (i-Kfz Stufe 4). Welche Voraussetzungen gelten, wo das Portal an Grenzen stößt und welche Alternativen es gibt.",
    summary:
      "Über das i-Kfz-Portal Ihrer Zulassungsbehörde lassen sich seit September 2023 grundsätzlich alle Zulassungsvorgänge online erledigen. Nötig sind ein Personalausweis mit aktivierter Online-Funktion und bekannter PIN, die AusweisApp mit NFC-Smartphone oder Kartenlesegerät, Fahrzeugpapiere mit Sicherheitscodes und die Online-Bezahlung der Gebühren. Fehlt eine Voraussetzung, bleibt der Termin bei der Zulassungsstelle oder ein Zulassungsdienst, der den Vorgang mit Ihrer Vollmacht übernimmt.",
    datePublished: "2026-08-13",
    dateModified: "2026-11-03",
    sections: [
      {
        heading: "Was ist i-Kfz?",
        paragraphs: [
          "i-Kfz („internetbasierte Fahrzeugzulassung“) ist das Online-Portal der Zulassungsbehörden. Seit September 2023 (Ausbaustufe 4) lassen sich damit grundsätzlich alle Vorgänge digital erledigen: Neuzulassung, Umschreibung, Ummeldung, Wiederzulassung und Abmeldung – für Privatpersonen wie Unternehmen. Nach erfolgreicher Online-Zulassung dürfen Sie mit einem vorläufigen Zulassungsnachweis sogar sofort losfahren, bis Plaketten und Dokumente per Post eintreffen.",
        ],
      },
      {
        heading: "Diese Voraussetzungen müssen Sie erfüllen",
        paragraphs: [
          "In der Praxis scheitert die Selbst-Zulassung über i-Kfz häufig an den technischen Voraussetzungen:",
        ],
        list: [
          "Personalausweis (oder eID-Karte) mit aktivierter Online-Funktion und bekannter PIN",
          "AusweisApp plus Smartphone mit NFC oder Kartenlesegerät",
          "Fahrzeugdokumente mit verdeckten Sicherheitscodes (neuere Zulassungsbescheinigungen)",
          "Online-Bezahlung der Gebühren (ePayment der jeweiligen Behörde)",
          "Für Fahrzeuge mit älteren Papieren ohne Sicherheitscode ist der Online-Weg versperrt",
        ],
      },
      {
        heading: "i-Kfz oder Zulassungsdienst – was passt zu wem?",
        paragraphs: [
          "Wenn Sie alle Voraussetzungen erfüllen und sich der Vorgang fehlerfrei durchklicken lässt, ist i-Kfz die günstigste Option. Sobald aber die eID-PIN fehlt, Papiere alt sind, ein Import zugelassen werden soll oder das Portal der jeweiligen Behörde technische Probleme hat, bleibt nur der Schaltertermin – oder ein Zulassungsdienst. Der arbeitet unabhängig von Ihren technischen Voraussetzungen: Sie senden Fotos der Unterlagen und eine Vollmacht, den Rest übernimmt der Dienst bei der Behörde. Für Autohäuser und Fuhrparks mit vielen Vorgängen ist der Dienst ohnehin meist wirtschaftlicher als einzelne Portalvorgänge.",
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich mein Auto komplett online zulassen?",
        answer:
          "Ja, über das i-Kfz-Portal Ihrer Zulassungsbehörde – vorausgesetzt, Sie haben einen Ausweis mit aktivierter Online-Funktion, die passenden Dokumente mit Sicherheitscodes und die Gebühren lassen sich online bezahlen. Alternativ übernimmt ein Zulassungsdienst den Vorgang ohne diese Voraussetzungen.",
      },
      {
        question: "Darf ich nach der Online-Zulassung sofort fahren?",
        answer:
          "Ja. Nach erfolgreichem i-Kfz-Vorgang erhalten Sie einen vorläufigen Zulassungsnachweis zum Ausdrucken und dürfen damit für eine begrenzte Zeit im Inland fahren, bis Plaketten und Papiere per Post ankommen – die Frist steht auf dem Nachweis. Die ungestempelten Kennzeichen müssen dafür bereits montiert sein.",
      },
      {
        question: "Warum funktioniert i-Kfz bei mir nicht?",
        answer:
          "Häufigste Gründe: fehlende oder gesperrte eID-PIN, Fahrzeugpapiere ohne Sicherheitscodes (ältere Dokumente), Importfahrzeuge ohne deutsche Papiere oder technische Störungen im Portal der Behörde. In diesen Fällen bleibt der Schaltertermin oder die Beauftragung eines Zulassungsdienstes.",
      },
    ],
    relatedServices: ["neuzulassung", "abmeldung", "gewerbekunden"],
    relatedGuides: ["auto-anmelden-unterlagen", "was-kostet-eine-kfz-zulassung", "fahrzeugpapiere-sicherheitscodes", "wie-lange-dauert-eine-kfz-zulassung", "sicherheitscode-nicht-lesbar"],
    keywords: ["i-Kfz", "Auto online zulassen", "Online-Zulassung Voraussetzungen", "Kfz online anmelden"],
    sources: [
      { label: "Kraftfahrt-Bundesamt: i-Kfz – internetbasierte Fahrzeugzulassung", href: "https://www.kba.de/DE/Themen/ZentraleRegister/Digitale_Fahrzeugzulassung/iKfz/ikfz_node.html" },
      { label: "AusweisApp des Bundes (eID-Funktion)", href: "https://www.ausweisapp.bund.de/" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV)", href: "https://www.gesetze-im-internet.de/fzv_2023/" },
    ],
  },

  {
    slug: "kennzeichen-mitnehmen",
    title: "Kennzeichen mitnehmen: bei Umzug und Autokauf erklärt",
    description:
      "Kennzeichenmitnahme bundesweit: Wann Sie Ihr Kfz-Kennzeichen bei Umzug oder Halterwechsel behalten können, was es kostet und wann sich neue Schilder lohnen.",
    summary:
      "Seit 2015 dürfen Sie Ihr Kennzeichen beim Umzug bundesweit mitnehmen, seit Oktober 2019 auch beim Halterwechsel – der Käufer kann das bisherige Kennzeichen behalten, selbst über Bundesländergrenzen hinweg. Voraussetzung ist, dass das Fahrzeug zugelassen bleibt. Nach einer Abmeldung wird das Kennzeichen frei und kann nur im selben Zulassungsbezirk und auf Antrag wieder zugeteilt werden.",
    datePublished: "2026-08-13",
    dateModified: "2026-08-13",
    sections: [
      {
        heading: "Kennzeichen behalten – so ist die Rechtslage",
        paragraphs: [
          "Früher bedeutete jeder Umzug in einen anderen Zulassungsbezirk zwingend neue Schilder. Das ist Geschichte: Seit 2015 dürfen Halter ihr Kennzeichen beim Umzug bundesweit mitnehmen, seit Oktober 2019 gilt das auch beim Halterwechsel – der Käufer eines Fahrzeugs kann das bisherige Kennzeichen also einfach behalten, selbst über Bundesländergrenzen hinweg. Voraussetzung ist, dass das Fahrzeug noch zugelassen ist; nach einer Abmeldung wird das Kennzeichen frei und kann nur im selben Bezirk und auf Antrag wieder zugeteilt werden.",
        ],
      },
      {
        heading: "Behalten oder neue Schilder? Eine kurze Entscheidungshilfe",
        paragraphs: [
          "Die Mitnahme spart die Kosten für neue Schilder (ca. 20 – 35 €) und die Montage. Neue Kennzeichen lohnen sich dagegen, wenn Sie ein Wunschkennzeichen möchten, das alte Kennzeichen beschädigt ist oder Sie mit dem Kürzel Ihrer neuen Heimat unterwegs sein möchten. Steuerlich oder versicherungstechnisch macht das Kennzeichen keinen Unterschied – die Regionalklasse Ihrer Versicherung richtet sich nach dem Wohnort, nicht nach dem Schild.",
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich mein Kennzeichen in ein anderes Bundesland mitnehmen?",
        answer:
          "Ja, die Kennzeichenmitnahme gilt bundesweit – sowohl beim Umzug (seit 2015) als auch beim Halterwechsel (seit 2019). Das Fahrzeug muss dafür durchgehend zugelassen bleiben.",
      },
      {
        question: "Kostet die Kennzeichenmitnahme extra?",
        answer:
          "Die amtliche Gebühr der Ummeldung bzw. Umschreibung fällt ohnehin an; die Mitnahme selbst kostet keine nennenswerte Zusatzgebühr. Sie sparen die Kosten für neue Schilder. Bei KFZ-Zulassungsprofis gilt derselbe Komplettpreis – mit oder ohne Kennzeichenmitnahme.",
      },
      {
        question: "Kann ich mein altes Kennzeichen nach einer Abmeldung wiederbekommen?",
        answer:
          "Nur, wenn Sie es bei der Abmeldung reservieren lassen (in der Regel bis zu 12 Monate) und die Wiederzulassung im selben Zulassungsbezirk erfolgt. Ohne Reservierung kann die Kombination anderweitig vergeben werden.",
      },
    ],
    relatedServices: ["ummeldung", "halterwechsel", "wunschkennzeichen"],
    relatedGuides: ["auto-ummelden-nach-umzug", "was-kostet-eine-kfz-zulassung", "wunschkennzeichen-reservieren", "halterwechsel-nach-autokauf"],
    keywords: [
      "Kennzeichen mitnehmen Umzug",
      "Kennzeichenmitnahme Halterwechsel",
      "Kennzeichen behalten",
      "Nummernschild mitnehmen",
    ],
    sources: [
      { label: "Bundesministerium für Verkehr: Überblick über die Kraftfahrzeugkennzeichen", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/ueberblick-ueber-die-kraftfahrzeugkennzeichen" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 15 Mitteilungspflichten bei Änderungen", href: `${FZV}/__15.html` },
    ],
  },

  {
    slug: "kein-termin-zulassungsstelle",
    title: "Kein Termin bei der Zulassungsstelle?",
    description:
      "Kein freier Termin bei der Zulassungsstelle? Vier Wege führen trotzdem zur Zulassung – von Storno-Slots über i-Kfz bis zum Zulassungsdienst ohne Termin.",
    summary:
      "Ohne freien Termin können Sie im Terminportal nach stornierten Terminen und an anderen Standorten der Behörde suchen oder ohne Termin über i-Kfz online zulassen – vorausgesetzt, Sie haben einen Ausweis mit Online-Funktion samt PIN, Papiere mit Sicherheitscodes und Online-Bezahlung. Ein Zulassungsdienst braucht weder Ihren Termin noch Ihre eID und übernimmt den Vorgang mit Ihrer Vollmacht. Ob Sie ohne Termin an den Schalter kommen, regelt jede Behörde selbst.",
    datePublished: "2026-08-20",
    dateModified: "2026-12-29",
    sections: [
      {
        heading: "Warum Termine bei Zulassungsstellen knapp sein können",
        paragraphs: [
          "Wie schnell Sie einen Termin bekommen, ist von Behörde zu Behörde sehr unterschiedlich und hängt auch von der Nachfrage ab – etwa durch Umzüge, Fahrzeugkäufe und Saisongeschäft. Ob Sie ohne Termin an den Schalter kommen, regelt jede Behörde selbst; prüfen Sie das vorab auf ihrer Website.",
          "Wer ein frisch gekauftes Auto vor der Tür stehen hat oder eine Frist einhalten muss, braucht deshalb einen Plan B. Vier Optionen gibt es – geordnet von „mit Glück“ bis „funktioniert immer“.",
        ],
      },
      {
        heading: "Option 1: Storno-Termine und Nachbar-Standorte",
        paragraphs: [
          "Viele Terminportale geben stornierte Termine ohne Ankündigung wieder frei – oft früh morgens. Wer mehrmals täglich prüft (besonders zwischen 6 und 8 Uhr), erwischt manchmal einen kurzfristigen Slot. In größeren Städten lohnt außerdem der Blick auf alle Standorte der Behörde: Ein weiter entfernter Standort hat oft frühere Termine als der beliebte in der Innenstadt.",
          "Verlassen sollte man sich darauf nicht – es bleibt Glückssache, und der Zeitaufwand für die tägliche Portal-Jagd summiert sich schnell.",
        ],
      },
      {
        heading: "Option 2: Die Online-Zulassung i-Kfz – ganz ohne Termin",
        paragraphs: [
          "Alle Standardvorgänge lassen sich seit 2023 über das i-Kfz-Portal der Behörde online erledigen – ein Termin ist dafür nicht nötig. Der Haken sind die Voraussetzungen: Personalausweis mit aktivierter Online-Funktion samt PIN, Fahrzeugdokumente mit Sicherheitscodes und funktionierende Online-Bezahlung. Scheitert einer dieser Punkte – bei älteren Papieren, Importen oder vergessener eID-PIN –, ist der Weg versperrt.",
        ],
      },
      {
        heading: "Option 3: Zulassungsdienst – der Weg, der immer funktioniert",
        paragraphs: [
          `Ein Zulassungsdienst braucht weder Ihren Termin noch Ihre eID: Sie fotografieren die Unterlagen, erteilen eine digitale Vollmacht, und der Dienst führt den Vorgang bei der Behörde durch – über eigene Zugänge, unabhängig von der öffentlichen Terminvergabe. Bei KFZ-Zulassungsprofis startet Ihr Vorgang sofort nach Auftragseingang; ${ABMELDUNG_GLEICH ? `Zulassungen und Abmeldungen sind in der Regel ${ZEIT.abmeldung} erledigt` : `die Zulassung ist in der Regel in ${ZEIT.zulassungDativ} erledigt, Abmeldungen meist ${ZEIT.abmeldung}`}.`,
          `Das kostet mit ${P.zulassung} zzgl. ggf. ${P.kennzeichen} für Kennzeichen mehr als der Schalter – dafür entfallen Terminsuche, Anfahrt und Wartezeit vollständig. Gerade wenn das neue Auto schon bezahlt vor der Tür steht, ist das oft der Unterschied zwischen „fährt diese Woche“ und „steht noch einen Monat“.`,
        ],
      },
      {
        heading: "Option 4: Für Eilige – vorrangige Einreichung",
        paragraphs: [
          "Wenn es besonders schnell gehen muss – etwa für eine Fahrzeugübergabe oder einen Auslieferungstermin –, kennzeichnen Sie den Auftrag bei uns als eilig. Eilige Vorgänge reichen wir vorrangig ein; wie schnell die Behörde dann entscheidet, können wir nicht beeinflussen.",
        ],
      },
      {
        heading: "Kein Termin bei der Zulassungsstelle Berlin: Was Sie tun können",
        paragraphs: [
          "In Berlin gibt es eine Kfz-Zulassungsbehörde mit zwei Standorten: Friedrichshain-Kreuzberg (Jüterboger Straße 3) und Lichtenberg (Ferdinand-Schultze-Straße 55). Finden Sie online keinen freien Termin, gehen Sie in dieser Reihenfolge vor:",
        ],
        list: [
          "Beide Standorte prüfen: Bei der Buchung wählen Sie einen Standort aus. Ist an dem einen nichts frei, sehen Sie beim anderen nach.",
          "Regelmäßig neu laden: Laut Service-Portal Berlin werden im Rahmen vorhandener Kapazitäten täglich weitere zeitnahe Termine freigegeben. Die Behörde empfiehlt selbst, die Terminplattform regelmäßig zu überprüfen.",
          "Online beantragen: Eine Umschreibung geht in Berlin auch ohne Termin über das Internet. Sie brauchen dafür unter anderem ein BundID-Konto, den Online-Ausweis mit PIN und Papiere mit Sicherheitscodes.",
          "Abgeben: Ein Zulassungsdienst stellt den Antrag mit Ihrer Vollmacht. Einen eigenen Termin brauchen Sie dann nicht.",
        ],
      },
    ],
    faq: [
      {
        question: "Ich bekomme keinen Termin bei der Zulassungsstelle Berlin, was kann ich tun?",
        answer:
          "Prüfen Sie beide Standorte, Friedrichshain-Kreuzberg und Lichtenberg, und sehen Sie mehrmals am Tag nach: Die Behörde gibt laut Service-Portal Berlin täglich weitere Termine frei, soweit Kapazitäten vorhanden sind. Ohne Termin geht es online mit BundID und Online-Ausweis oder über einen Zulassungsdienst mit Ihrer Vollmacht.",
      },
      {
        question: "Kann ich ohne Termin einfach zur Zulassungsstelle gehen?",
        answer:
          "Das regelt jede Behörde selbst: Manche arbeiten nur mit gebuchten Terminen, andere vergeben auch Wartemarken vor Ort. Prüfen Sie das vor dem Besuch auf der Website Ihrer Zulassungsstelle.",
      },
      {
        question: "Wie komme ich am schnellsten an einen kurzfristigen Behördentermin?",
        answer:
          "Storno-Slots abpassen: mehrmals täglich das Terminportal prüfen, besonders früh morgens, und alle Standorte der Behörde durchsuchen. Garantien gibt es dabei keine – wer es eilig hat, fährt mit i-Kfz (falls die Voraussetzungen passen) oder einem Zulassungsdienst sicherer.",
      },
      {
        question: "Was kostet die Zulassung ohne eigenen Termin über einen Dienst?",
        answer:
          `Bei KFZ-Zulassungsprofis ${P.zulassung} inklusive amtlicher Gebühren und Versand, zzgl. ${P.kennzeichen} für neue Kennzeichenschilder – ganz ohne Behördentermin; die Bearbeitung dauert in der Regel ${ZEIT.zulassung} ab vollständigen Unterlagen. Die Abmeldung kostet ${P.abmeldung} und ist meist ${ZEIT.abmeldung} erledigt.`,
      },
      {
        question: "Gilt das auch für meine Stadt?",
        answer:
          "Ja – wir arbeiten mit jeder deutschen Zulassungsbehörde zusammen, von Berlin bis in den kleinsten Landkreis. Auf unseren Stadtseiten finden Sie Details zu den 40 größten Städten.",
      },
    ],
    relatedServices: ["neuzulassung", "halterwechsel", "abmeldung"],
    relatedGuides: ["i-kfz-online-zulassung", "was-kostet-eine-kfz-zulassung", "auto-anmelden-unterlagen", "wie-lange-dauert-eine-kfz-zulassung", "zulassungsstelle-samstag-geoeffnet"],
    keywords: [
      "Zulassungsstelle kein Termin",
      "Auto zulassen ohne Termin",
      "Zulassungsstelle Termin ausgebucht",
      "Kfz-Zulassung Termin Alternative",
      "kurzfristiger Termin Zulassungsstelle",
      "kein Termin Zulassungsstelle Berlin",
    ],
    sources: [
      { label: "Service-Portal Berlin: Kraftfahrzeug – Umschreibung beantragen (Termine, Online-Antrag)", href: "https://service.berlin.de/dienstleistung/329036/" },
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung (i-Kfz)", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
    ],
  },

  {
    slug: "kfz-zulassung-glossar",
    title: "Kfz-Zulassung von A bis Z: Glossar",
    description:
      "eVB, ZB I/II, CoC, HU, i-Kfz, GebOSt: Das Glossar erklärt alle wichtigen Begriffe rund um die Kfz-Zulassung – kurz, verständlich und aktuell.",
    summary:
      "Die Zulassungsbescheinigung Teil I (früher Fahrzeugschein) gehört ins Auto und belegt die Zulassung, Teil II (früher Fahrzeugbrief) wird zu Hause aufbewahrt und bei Verkauf und Zulassung gebraucht. Die eVB-Nummer bestätigt Ihre Kfz-Haftpflicht, i-Kfz ist die internetbasierte Fahrzeugzulassung der Behörden. Außerbetriebsetzung ist der amtliche Begriff für die Abmeldung, die Umschreibung überträgt die Zulassung auf einen neuen Halter.",
    datePublished: "2026-08-13",
    dateModified: "2026-11-03",
    sections: [
      {
        heading: "Zulassungsbescheinigung Teil I (ZB I)",
        paragraphs: [
          "Der frühere „Fahrzeugschein“. Die ZB I gehört ins Fahrzeug und weist bei Kontrollen nach, dass das Fahrzeug zugelassen ist. Sie enthält die technischen Daten sowie Name und Anschrift des Halters – und seit 2015 einen verdeckten Sicherheitscode für digitale Vorgänge.",
        ],
      },
      {
        heading: "Zulassungsbescheinigung Teil II (ZB II)",
        paragraphs: [
          "Der frühere „Fahrzeugbrief“ und das wichtigste Eigentumsindiz am Fahrzeug. Die ZB II wird zu Hause aufbewahrt (nie im Auto!) und bei Verkauf, Zulassung oder Beleihung benötigt. Bei Verlust verlangt die Behörde eine Versicherung an Eides statt.",
        ],
      },
      {
        heading: "eVB-Nummer",
        paragraphs: [
          "Die 7-stellige elektronische Versicherungsbestätigung Ihrer Kfz-Haftpflicht. Ohne eVB keine Zulassung – Sie erhalten sie kostenlos und meist sofort von Ihrer Versicherung.",
        ],
      },
      {
        heading: "CoC-Papier (Certificate of Conformity)",
        paragraphs: [
          "Die EG-Übereinstimmungsbescheinigung des Herstellers. Sie bestätigt die EU-Typgenehmigung eines Fahrzeugs und wird bei Neuzulassungen und EU-Importen anstelle einer deutschen ZB II vorgelegt.",
        ],
      },
      {
        heading: "HU – Hauptuntersuchung",
        paragraphs: [
          "Die regelmäßige technische Prüfung („TÜV“): beim Neuwagen erstmals nach 3 Jahren, danach alle 2 Jahre. Für Umschreibungen und Wiederzulassungen verlangt die Behörde den Nachweis einer gültigen HU.",
        ],
      },
      {
        heading: "i-Kfz",
        paragraphs: [
          "Die internetbasierte Fahrzeugzulassung der Behörden. Seit Ausbaustufe 4 (September 2023) sind alle Standardvorgänge online möglich – vorausgesetzt, Halter verfügen über eID-Funktion, Sicherheitscodes und Online-Bezahlmöglichkeit.",
        ],
      },
      {
        heading: "Außerbetriebsetzung",
        paragraphs: [
          "Der amtliche Begriff für die Abmeldung eines Fahrzeugs. Mit ihr enden Kfz-Steuer und Versicherungspflicht; das Fahrzeug darf anschließend nicht mehr im öffentlichen Raum stehen oder fahren.",
        ],
      },
      {
        heading: "Sicherheitscode",
        paragraphs: [
          "Verdeckter Code auf ZB I, ZB II und den Stempelplaketten der Kennzeichen. Er wird freigelegt (Siegel bzw. Plakette abziehen), um digitale Vorgänge wie die Online-Abmeldung zu autorisieren. Achtung: Ein freigelegter Code entwertet das jeweilige Dokument.",
        ],
      },
      {
        heading: "GebOSt",
        paragraphs: [
          "Die Gebührenordnung für Maßnahmen im Straßenverkehr – sie regelt, was Behörden für Zulassungsvorgänge berechnen. Deshalb unterscheiden sich die amtlichen Gebühren je nach Vorgang und Kommune innerhalb festgelegter Rahmen.",
        ],
      },
      {
        heading: "SEPA-Mandat (Kfz-Steuer)",
        paragraphs: [
          "Die Einzugsermächtigung für die Kfz-Steuer zugunsten des Hauptzollamts. Ohne SEPA-Mandat nimmt die Zulassungsbehörde keine An- oder Ummeldung vor.",
        ],
      },
    ],
    faq: [
      {
        question: "Was ist der Unterschied zwischen Fahrzeugschein und Fahrzeugbrief?",
        answer:
          "Der Fahrzeugschein (heute Zulassungsbescheinigung Teil I) gehört ins Auto und belegt die Zulassung. Der Fahrzeugbrief (Teil II) ist das Eigentumsdokument und wird sicher zu Hause aufbewahrt.",
      },
      {
        question: "Was bedeutet Umschreibung?",
        answer:
          "Die Umschreibung (Halterwechsel) überträgt die Zulassung eines Fahrzeugs auf eine neue Halterin oder einen neuen Halter – der Standardvorgang nach jedem Gebrauchtwagenkauf.",
      },
    ],
    relatedServices: ["neuzulassung", "abmeldung", "halterwechsel"],
    relatedGuides: ["auto-anmelden-unterlagen", "evb-nummer", "i-kfz-online-zulassung", "fahrzeugpapiere-sicherheitscodes"],
    keywords: ["Kfz-Zulassung Begriffe", "Zulassungsbescheinigung erklärt", "Fahrzeugbrief Fahrzeugschein Unterschied"],
    sources: [
      { label: "Kraftfahrt-Bundesamt: Zulassungsdokumente (Glossar)", href: "https://www.kba.de/SharedDocs/Glossareintraege/DE/Z/Zulassungsdokumente.html" },
      { label: "Kraftfahrt-Bundesamt: i-Kfz – internetbasierte Fahrzeugzulassung", href: "https://www.kba.de/DE/Themen/ZentraleRegister/Digitale_Fahrzeugzulassung/iKfz/ikfz_node.html" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 21 Sicherheitscodes", href: `${FZV}/__21.html` },
      { label: "Straßenverkehrs-Zulassungs-Ordnung (StVZO), Anlage VIII (Fristen der Hauptuntersuchung)", href: "https://www.gesetze-im-internet.de/stvzo_2012/anlage_viii.html" },
      { label: "Gebührenordnung für Maßnahmen im Straßenverkehr (GebOSt)", href: "https://www.gesetze-im-internet.de/stgebo_2011/" },
    ],
  },

  {
    slug: "fahrzeugpapiere-sicherheitscodes",
    title: "Fahrzeugpapiere und Sicherheitscodes erklärt",
    description:
      "Zulassungsbescheinigung Teil I und II und Kennzeichen-Plaketten: wo die Sicherheitscodes sitzen, wann Sie sie brauchen und was bei alten Papieren gilt.",
    summary:
      "Verdeckte Sicherheitscodes tragen die Zulassungsbescheinigung Teil I (in der Regel ab 2015), Teil II (in der Regel ab 2018) und die Stempelplaketten der Kennzeichen (§ 21 FZV). Gebraucht werden sie nur für Online-Vorgänge über i-Kfz, am Schalter legen Sie nichts frei. Das Freilegen ist unumkehrbar und entwertet das Dokument; ist der Code einer Plakette sichtbar, gilt das Kennzeichen als ungestempelt.",
    datePublished: "2026-11-03",
    dateModified: "2026-12-12",
    sections: [
      {
        heading: "Zulassungsbescheinigung Teil I und Teil II: Was ist was?",
        paragraphs: [
          "Seit Oktober 2005 heißen die Fahrzeugpapiere in Deutschland Zulassungsbescheinigung Teil I und Teil II. Sie haben Fahrzeugschein und Fahrzeugbrief abgelöst, damit die Dokumente EU-weit einheitlich und schwerer zu fälschen sind. Im Alltag sind die alten Namen geblieben – gemeint sind dieselben Papiere.",
          "Die Zulassungsbescheinigung Teil I (ZB I) gehört ins Fahrzeug: Wer fährt, muss sie mitführen und bei einer Kontrolle aushändigen. Sie enthält Halterdaten, Kennzeichen und die wichtigsten technischen Angaben. Mit der Zulassungsbescheinigung Teil II (ZB II) weisen Sie dagegen nach, dass Sie über das Fahrzeug verfügen dürfen. Sie wird bei der Zulassung, beim Halterwechsel und beim Verkauf gebraucht und gehört sicher nach Hause – nicht ins Handschuhfach.",
        ],
        table: {
          headers: ["Merkmal", "Teil I (Fahrzeugschein)", "Teil II (Fahrzeugbrief)"],
          rows: [
            ["Aufbewahrung", "im Fahrzeug mitführen", "sicher zu Hause"],
            ["Zweck", "Nachweis der Zulassung bei Kontrollen", "Nachweis der Verfügungsberechtigung"],
            ["Verdeckter Sicherheitscode", "in der Regel auf Exemplaren ab 2015", "in der Regel auf Exemplaren ab 2018"],
            ["Gebraucht bei", "Abmeldung, Umschreibung, Ummeldung, Wiederzulassung", "Erstzulassung, Halterwechsel, meist auch Wiederzulassung"],
          ],
        },
        papiere: true,
      },
      {
        heading: "Wo sitzen die Sicherheitscodes auf den Papieren?",
        paragraphs: [
          "Für Online-Vorgänge tragen die Dokumente verdeckte Sicherheitscodes. Die Fahrzeug-Zulassungsverordnung nennt drei Arten: den Code auf der ZB I, den Code auf der ZB II und den Code unter der Stempelplakette des Kennzeichens (§ 21 FZV). Mit ihnen belegen Sie im internetbasierten Verfahren, dass Sie die Papiere tatsächlich besitzen beziehungsweise das Kennzeichen entstempelt haben.",
          "Auf der ZB I steht eine Druckstücknummer, darunter liegt das verdeckte Codefeld. Die Abdeckung trägt den Hinweis „Nur für internetbasierte Zulassungsverfahren freilegen. Dokument nur unbeschädigt gültig.“ Auf der ZB II verdeckt ebenfalls ein Abdeckfeld den Code. Freigelegt wird je nach Ausführung durch vorsichtiges Abziehen oder Freirubbeln – und zwar unumkehrbar: Unter der Abdeckung erscheint der Schriftzug „Dokument nicht mehr gültig“.",
        ],
        image: {
          src: "/images/sicherheitscode-zb1.webp",
          alt: "Freigelegtes Sicherheitscode-Feld auf einer Zulassungsbescheinigung Teil I, daneben eine Ein-Euro-Münze",
          caption:
            "Beispielbild: Unter der silbernen Abdeckung der ZB I kommt der Sicherheitscode zum Vorschein. Nach dem Freilegen gilt das Dokument als entwertet.",
        },
      },
      {
        heading: "Der Code unter der Kennzeichen-Plakette",
        paragraphs: [
          "Auch die Stempelplakette auf dem Kennzeichen trägt einen verdeckten Code. Die Plakette zeigt das Landeswappen sowie die Bezeichnung von Land und Zulassungsbehörde und ist so befestigt, dass sie beim Entfernen zerstört wird. Gebraucht werden die Plakettencodes vor allem bei der Online-Abmeldung und bei einem Kennzeichenwechsel – sie belegen dann die Entstempelung.",
          "Wichtig: Sobald der Code einer Plakette sichtbar ist, gilt das Kennzeichen als ungestempelt (§ 21 Abs. 3 FZV). Mit dem Fahrzeug darf dann nicht mehr am Straßenverkehr teilgenommen werden. Legen Sie Plakettencodes deshalb erst frei, wenn das Auto auf privatem Grund steht und die Abmeldung wirklich erfolgen soll.",
        ],
        image: {
          src: "/images/sicherheitscode-kennzeichen.webp",
          alt: "Teilweise abgelöste Stempelplakette auf einem Kfz-Kennzeichen, darunter ein Zahlencode und ein Datamatrix-Code",
          caption:
            "Beispielbild: Unter der Stempelplakette liegt der Plakettencode. Jede Plakette hat ihren eigenen Code.",
        },
      },
      {
        heading: "Wann brauchen Sie welchen Code?",
        paragraphs: [
          "Die Codes sind ausschließlich für internetbasierte Verfahren gedacht, also für Vorgänge über das i-Kfz-Portal der Behörden. Am Schalter legen Sie die Originaldokumente und gegebenenfalls die Kennzeichen vor – freilegen müssen Sie dort nichts. Welche Codes ein Online-Vorgang verlangt, hängt vom Anlass ab (siehe Tabelle).",
          "Nach Abschluss eines Online-Vorgangs sind die genutzten Dokumente entwertet; bei einer Zulassung kommen neue Papiere und Plaketten per Post. Nach einer Online-Abmeldung sollten Sie die entwertete ZB I trotzdem aufheben: Für eine spätere Wiederzulassung wird sie wieder gebraucht.",
          "Der digitale Fahrzeugschein in der i-Kfz-App ändert daran nichts. Laut Kraftfahrt-Bundesamt ersetzt er im Zulassungsprozess die ZB I aus Papier nicht, weil nur das Papierdokument den Sicherheitscode enthält.",
        ],
        table: {
          headers: ["Vorgang (online)", "Benötigte Codes"],
          rows: [
            ["Abmeldung", "ZB I und Plakettencodes der Kennzeichen"],
            ["Halterwechsel / Umschreibung", "ZB I und ZB II"],
            ["Kennzeichenwechsel", "zusätzlich Plakettencode des bisherigen Kennzeichens"],
            ["Wiederzulassung", "ZB I, bei neuem Halter auch ZB II"],
            ["Erstzulassung", "ZB II"],
          ],
        },
      },
      {
        heading: "Alte Papiere ohne Code oder beschädigter Code – was nun?",
        paragraphs: [
          "Ältere Fahrzeugscheine und -briefe bleiben gültig, bis am Fahrzeug eine Änderung eingetragen wird, etwa ein Halterwechsel. Einen Sicherheitscode haben sie aber nicht. Fehlt das Codefeld, ist der jeweilige Vorgang über das i-Kfz-Portal nicht möglich; er läuft dann über die Zulassungsbehörde vor Ort oder über einen Zulassungsdienst mit Vollmacht.",
          "Ein beschädigtes oder versehentlich freigelegtes Codefeld macht das Dokument ungültig. Wenden Sie sich in diesem Fall an Ihre Zulassungsbehörde. Für die ZB II sieht die Verordnung vor, dass bei Beschädigung eine neue Bescheinigung ausgestellt und die alte entwertet wird. Ist an einer Plakette der Code sichtbar geworden, klären Sie mit der Behörde, wie es weitergeht, bevor Sie wieder fahren.",
          "Damit es gar nicht erst so weit kommt, helfen ein paar einfache Regeln:",
        ],
        list: [
          "Codes erst freilegen, wenn der konkrete Vorgang unmittelbar ansteht",
          "vorher prüfen, ob das Codefeld vorhanden und unbeschädigt ist",
          "freigelegte Codes vollständig und gut lesbar fotografieren",
          "entwertete Papiere aufbewahren, bis der Vorgang abgeschlossen ist",
        ],
      },
      {
        heading: "Sicherheitscodes und Zulassungsdienst",
        paragraphs: [
          `Wenn Sie KFZ-Zulassungsprofis beauftragen, brauchen Sie keinen Personalausweis mit Online-Funktion. Sie senden Handyfotos Ihrer Unterlagen und erteilen uns eine Vollmacht; wir reichen den Vorgang bei der zuständigen Behörde ein, die über die Zulassung entscheidet. Für die Abmeldung genügen in der Regel Fotos der ZB I und der Plakettencodes. Sie kostet ${P.abmeldung} inklusive amtlicher Gebühren und ist meist ${ZEIT.abmeldung} erledigt.`,
          `Unsicher, ob Ihre Papiere einen Code haben oder ob Sie ihn schon freilegen sollten? Fragen Sie uns vorher – Montag bis Freitag von 8 bis 18 Uhr. Sie beauftragen über das Online-Formular oder per WhatsApp und ${PREIS_VORAB}.`,
        ],
      },
    ],
    faq: [
      {
        question: "Wo finde ich den Sicherheitscode im Fahrzeugschein?",
        answer:
          "Auf der Zulassungsbescheinigung Teil I liegt der Code unter einem verdeckten Feld mit dem Hinweis, es nur für internetbasierte Zulassungsverfahren freizulegen. Fehlt ein solches Feld, wurde Ihr Dokument vermutlich vor 2015 ausgestellt und hat keinen Code.",
      },
      {
        question: "Darf ich den Sicherheitscode schon vorab freilegen?",
        answer:
          "Besser nicht. Das Freilegen ist unumkehrbar und entwertet das Dokument beziehungsweise die Plakette. Bei einer Plakette gilt das Kennzeichen danach als ungestempelt, das Auto darf nicht mehr fahren. Legen Sie Codes erst frei, wenn der Vorgang unmittelbar ansteht.",
      },
      {
        question: "Brauche ich die Codes auch bei einem Termin in der Zulassungsstelle?",
        answer:
          "Nein. Die Sicherheitscodes sind für Online-Verfahren gedacht. Am Schalter legen Sie die Dokumente und gegebenenfalls die gestempelten Kennzeichen im Original vor.",
      },
      {
        question: "Mein Fahrzeugbrief hat keinen Sicherheitscode – ist er ungültig?",
        answer:
          "Nein. Ältere Fahrzeugbriefe und Zulassungsbescheinigungen bleiben gültig, bis eine Änderung eingetragen wird. Ohne Code ist nur der Online-Weg über i-Kfz versperrt; der Vorgang lässt sich bei der Behörde oder über einen Zulassungsdienst erledigen.",
      },
      {
        question: "Ersetzt der digitale Fahrzeugschein die Papiere?",
        answer:
          "Im Zulassungsprozess nicht. Nach Angaben des Kraftfahrt-Bundesamts enthält nur die Papierform der ZB I den Sicherheitscode. Für Online-Vorgänge brauchen Sie deshalb weiterhin das Papierdokument.",
      },
    ],
    relatedServices: ["abmeldung", "halterwechsel", "ersatz-dokumente"],
    relatedGuides: ["i-kfz-online-zulassung", "auto-verkauft-abmelden", "kfz-zulassung-glossar", "sicherheitscode-nicht-lesbar", "auto-zulassen-ohne-fahrzeugbrief"],
    keywords: [
      "Sicherheitscode Fahrzeugschein",
      "Sicherheitscode Zulassungsbescheinigung Teil II",
      "Sicherheitscode Kennzeichen Plakette",
      "Zulassungsbescheinigung Teil I und II",
      "Fahrzeugpapiere ohne Sicherheitscode",
    ],
    sources: [
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung (i-Kfz)", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
      { label: "Kraftfahrt-Bundesamt: Zulassungsdokumente (Glossar)", href: "https://www.kba.de/SharedDocs/Glossareintraege/DE/Z/Zulassungsdokumente.html" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 21 Sicherheitscodes", href: "https://www.gesetze-im-internet.de/fzv_2023/__21.html" },
    ],
  },

  {
    slug: "halterwechsel-nach-autokauf",
    title: "Halterwechsel nach dem Autokauf: Pflichten und Ablauf",
    description:
      "Gebrauchtwagen gekauft? Was Käufer und Verkäufer beim Halterwechsel tun müssen, welche Unterlagen nötig sind und wie es mit Kennzeichen, eVB und Steuer läuft.",
    summary:
      "Nach dem Kauf beantragt der Käufer unverzüglich die Umschreibung, der Verkäufer meldet den Verkauf, sofern der Käufer nicht schon umgeschrieben hat; eine feste Tagesfrist gibt es nicht. Nötig sind Zulassungsbescheinigung Teil I und II, Ausweis, eine eVB auf den neuen Halter, ein SEPA-Mandat und eine gültige Hauptuntersuchung. Das bisherige Kennzeichen können Sie übernehmen, solange das Auto noch zugelassen ist.",
    datePublished: "2026-11-03",
    dateModified: "2026-11-03",
    sections: [
      {
        heading: "Wer muss nach dem Kauf was tun?",
        paragraphs: [
          "Mit dem Kauf eines Gebrauchtwagens wechselt nicht automatisch der Halter im Fahrzeugregister. Dafür muss das Fahrzeug auf Sie umgeschrieben werden. Die Fahrzeug-Zulassungsverordnung verteilt die Pflichten auf beide Seiten (§ 15 Abs. 5 FZV): Der Käufer beantragt die Umschreibung, der Verkäufer meldet den Verkauf – es sei denn, der Käufer hat seine Pflichten bereits erfüllt.",
        ],
        table: {
          headers: ["Wer", "Was ist zu tun?"],
          rows: [
            ["Käufer", "bei der Zulassungsbehörde des eigenen Wohnsitzes oder Firmensitzes die Umschreibung beantragen: neue Halterdaten melden, neue ZB I mit Versicherungsnachweis beantragen, ZB II vorlegen, neues Kennzeichen beantragen oder das bisherige weiterführen"],
            ["Verkäufer", "den Verkauf der Zulassungsbehörde mitteilen – mit Kennzeichen, Name und Anschrift des Käufers sowie dessen Bestätigung, die Zulassungsbescheinigung erhalten zu haben"],
            ["Beide", "Kaufvertrag schriftlich festhalten, Papiere und Schlüssel vollständig übergeben, den Verkauf der Kfz-Versicherung anzeigen (einer von beiden genügt)"],
          ],
        },
      },
      {
        heading: "Gibt es eine feste Frist für die Umschreibung?",
        paragraphs: [
          "Eine Frist in Tagen nennt die Verordnung nicht. Käufer und Verkäufer müssen ihren Pflichten „unverzüglich“ nachkommen, also ohne schuldhaftes Zögern. Praktisch heißt das: Kümmern Sie sich direkt nach der Übergabe um die Umschreibung, sobald eVB-Nummer und Unterlagen beisammen sind.",
          "Wer das verschleppt, riskiert mehr als Ärger mit dem Verkäufer. Bleibt die Umschreibung aus, kann die Zulassungsbehörde selbst tätig werden; am Ende kann die Zulassung erlöschen. Und solange Sie nicht als Halter eingetragen sind, läuft die Kfz-Steuer weiter auf den Verkäufer – ein häufiger Anlass für Rückfragen zwischen den Parteien.",
        ],
      },
      {
        heading: "Diese Unterlagen brauchen Sie",
        paragraphs: [
          "Für die Umschreibung eines noch zugelassenen Gebrauchtwagens verlangen die Zulassungsbehörden typischerweise die folgenden Unterlagen. Ein Kaufvertrag ist nicht überall Pflicht, als Nachweis für beide Seiten aber dringend zu empfehlen. Beachten Sie außerdem: Offene Kfz-Steuer- oder Gebührenrückstände des neuen Halters können eine Umschreibung blockieren.",
        ],
        list: [
          "Zulassungsbescheinigung Teil I und Teil II vom Verkäufer",
          "Personalausweis, alternativ Reisepass mit Meldebescheinigung",
          "eVB-Nummer Ihrer Kfz-Versicherung, ausgestellt auf Sie als künftigen Halter",
          "SEPA-Lastschriftmandat für die Kfz-Steuer",
          "gültige Hauptuntersuchung – einen Prüfbericht nur, wenn die nächste HU nicht aus der ZB I hervorgeht",
          "bei Vertretung: Vollmacht mit Ausweis des Vollmachtgebers",
          "bei Firmen zusätzlich Handelsregisterauszug bzw. Gewerbeanmeldung",
        ],
      },
      {
        heading: "Kennzeichen übernehmen oder neue Schilder?",
        paragraphs: [
          "Seit dem 1. Oktober 2019 können Sie das bisherige Kennzeichen beim Halterwechsel bundesweit übernehmen – auch wenn Sie in einem anderen Zulassungsbezirk wohnen als der Verkäufer. Voraussetzung ist, dass das Auto noch zugelassen ist. Wurde es bereits abgemeldet, erhalten Sie in der Regel ein neues Kennzeichen.",
          `Die Übernahme spart neue Schilder und deren Montage. Neue Kennzeichen lohnen sich, wenn Sie lieber das Kürzel Ihres Wohnorts fahren, ein Wunschkennzeichen möchten oder die alten Schilder beschädigt sind. Bei KFZ-Zulassungsprofis legen Sie das bei der Beauftragung fest: Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit, alternativ lassen Sie sie beim Schildermacher prägen oder behalten das bisherige Kennzeichen.`,
        ],
      },
      {
        heading: "Versicherung, eVB und Kfz-Steuer",
        paragraphs: [
          "Für die Umschreibung brauchen Sie eine eVB-Nummer, deren Daten zu Ihnen als neuem Halter passen. Eine eVB auf den Namen einer anderen Person funktioniert nur, wenn der Versicherer einen abweichenden Halter ausdrücklich zulässt.",
          "Rechtlich geht die bestehende Kfz-Versicherung des Verkäufers mit dem Verkauf zunächst auf Sie über (§§ 95, 122 VVG). Sie können diesen Vertrag innerhalb eines Monats nach dem Erwerb kündigen (§ 96 VVG). Der Verkauf ist dem Versicherer unverzüglich anzuzeigen; das kann der Verkäufer oder der Käufer übernehmen (§ 97 VVG). Die Verkaufsmeldung an die Zulassungsbehörde ersetzt diese Anzeige nicht.",
          "Die Kfz-Steuer des Verkäufers endet laut Zoll mit dem Datum der Umschreibung auf Sie; ab dann sind Sie steuerpflichtig. Eingezogen wird sie vom Hauptzollamt per SEPA-Lastschrift. Die Zulassungsbehörde übermittelt die Daten selbst – einen eigenen Antrag beim Zoll müssen Sie nicht stellen.",
        ],
      },
      {
        heading: "Typische Fehler beim Halterwechsel",
        paragraphs: [
          "Die meisten Verzögerungen entstehen durch Kleinigkeiten, die sich vorab leicht prüfen lassen:",
        ],
        list: [
          "ZB II nicht übergeben – ohne Fahrzeugbrief keine Umschreibung",
          "eVB auf eine andere Person ausgestellt als den künftigen Halter",
          "HU abgelaufen oder Fälligkeit nicht aus den Papieren ersichtlich",
          "Ausweis mit alter Adresse ohne aktuelle Meldebescheinigung",
          "Sicherheitscodes vorschnell freigelegt, obwohl der Vorgang nicht online läuft",
          "mit den Kennzeichen des Verkäufers weitergefahren, ohne Versicherung und Haftung schriftlich zu klären",
        ],
      },
      {
        heading: "Umschreibung ohne Behördentermin",
        paragraphs: [
          `Sie können die Umschreibung auch KFZ-Zulassungsprofis übertragen. Sie beauftragen über das Online-Formular oder per WhatsApp und ${PREIS_VORAB}. Handyfotos der Unterlagen genügen für den Start, eine Vollmacht regelt die Vertretung bei der Behörde, und einen Personalausweis mit Online-Funktion brauchen Sie nicht.`,
          `Der Halterwechsel kostet ${P.zulassung} inklusive amtlicher Gebühren und Versand. In der Regel ist er ${ZEIT.zulassung} nach Eingang der vollständigen Unterlagen erledigt, dazu kommt die Versanddauer. Über die Zulassung selbst entscheidet die Behörde.`,
        ],
      },
    ],
    faq: [
      {
        question: "Wie schnell muss ich ein gekauftes Auto umschreiben?",
        answer:
          "Die FZV verlangt, dass Sie die Umschreibung unverzüglich beantragen. Eine feste Tagesfrist nennt sie nicht. Erledigen Sie es direkt nach dem Kauf – auch im Interesse des Verkäufers, für den sonst die Kfz-Steuer weiterläuft.",
      },
      {
        question: "Muss der Verkäufer den Verkauf melden, wenn ich umschreibe?",
        answer:
          "Seine Meldepflicht entfällt, wenn der Käufer seine Pflichten bereits erfüllt hat. Da der Verkäufer meist nicht weiß, wann Sie umschreiben, ist eine zeitnahe Verkaufsmeldung für ihn trotzdem sinnvoll.",
      },
      {
        question: "Kann ich das Kennzeichen des Verkäufers behalten?",
        answer:
          "Ja, seit Oktober 2019 bundesweit, solange das Fahrzeug noch zugelassen ist. Sie geben bei der Umschreibung an, dass Sie das bisherige Kennzeichen weiterführen möchten.",
      },
      {
        question: "Brauche ich für die Umschreibung einen Kaufvertrag?",
        answer:
          "Nicht jede Behörde verlangt ihn. Für beide Seiten ist er trotzdem wichtig: Er dokumentiert Zeitpunkt der Übergabe, Kilometerstand und übergebene Papiere – und hilft, wenn später Fragen zu Bußgeldern oder Steuer auftauchen.",
      },
      {
        question: "Was kostet ein Halterwechsel?",
        answer:
          `Die amtlichen Gebühren hängen von Behörde, Verfahren und Kennzeichenwahl ab; neue Schilder kommen gegebenenfalls dazu. Über KFZ-Zulassungsprofis kostet der Halterwechsel ${P.zulassung} inklusive amtlicher Gebühren und Versand, neue Schilder auf Wunsch zzgl. ${P.kennzeichen}.`,
      },
    ],
    relatedServices: ["halterwechsel", "wunschkennzeichen", "kurzzeitkennzeichen"],
    relatedGuides: ["auto-online-gekauft-dokumente", "auto-geschenkt-geerbt-ummelden", "auto-verkauft-abmelden", "kennzeichen-mitnehmen", "evb-nummer", "fahrzeugpapiere-sicherheitscodes", "auto-anmelden-ohne-tuev", "auto-zulassen-ohne-fahrzeugbrief"],
    keywords: [
      "Halterwechsel Auto",
      "Auto umschreiben nach Kauf",
      "Gebrauchtwagen ummelden",
      "Umschreibung Unterlagen",
      "Halterwechsel Frist",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 15 Mitteilungspflichten bei Änderungen", href: "https://www.gesetze-im-internet.de/fzv_2023/__15.html" },
      { label: "Zoll: Beginn und Ende der Kfz-Steuerpflicht", href: "https://www.zoll.de/DE/Privatpersonen/Kraftfahrzeugsteuer/Beginn-und-Ende-der-Steuerpflicht/beginn-und-ende-der-steuerpflicht_node.html" },
      { label: "Service Berlin: Kraftfahrzeug – Umschreibung beantragen", href: "https://service.berlin.de/dienstleistung/329036/" },
      { label: "Bundesministerium für Verkehr: Überblick über die Kraftfahrzeugkennzeichen", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/ueberblick-ueber-die-kraftfahrzeugkennzeichen" },
    ],
  },

  {
    slug: "auto-verkauft-abmelden",
    title: "Auto verkauft: abmelden oder angemeldet übergeben?",
    description:
      "Vor dem Verkauf abmelden oder angemeldet übergeben? Vor- und Nachteile, Pflichten des Verkäufers, Verkaufsmeldung, Kaufvertrag und Kurzzeitkennzeichen.",
    summary:
      "Beides ist erlaubt. Melden Sie das Auto vor der Übergabe ab, enden Kfz-Steuer und Versicherungsbeiträge mit der Abmeldung, der Käufer braucht für die Fahrt aber etwa ein Kurzzeitkennzeichen. Übergeben Sie es zugelassen, müssen Sie den Verkauf unverzüglich der Zulassungsbehörde melden, und die Kfz-Steuer läuft bis zur Umschreibung durch den Käufer weiter auf Sie.",
    datePublished: "2026-11-03",
    dateModified: "2026-11-03",
    sections: [
      {
        heading: "Zwei Wege beim Autoverkauf",
        paragraphs: [
          "Wer sein Auto privat verkauft, steht vor einer Grundsatzfrage: Melden Sie es vor der Übergabe ab, oder übergeben Sie es zugelassen und überlassen die Umschreibung dem Käufer? Beides ist erlaubt. Die Wege unterscheiden sich darin, wie lange Sie noch als Halter im Register stehen – und damit, wer für Steuer, Versicherung und mögliche Verkehrsverstöße angesprochen wird.",
          "Dieser Artikel hilft bei der Entscheidung. Wie die Abmeldung selbst abläuft und welche Unterlagen dafür nötig sind, lesen Sie im Ratgeber „Auto abmelden: So geht es“.",
        ],
        table: {
          headers: ["Kriterium", "Vor dem Verkauf abmelden", "Angemeldet verkaufen"],
          rows: [
            ["Kfz-Steuer", "endet mit der Abmeldung", "läuft bis zur Umschreibung durch den Käufer auf Sie weiter"],
            ["Versicherung", "Beiträge enden mit der Abmeldung", "Vertrag geht auf den Käufer über, die laufende Prämie schulden beide gemeinsam"],
            ["Fahrten des Käufers", "erst nach neuer Zulassung oder mit Kurzzeitkennzeichen", "sofort möglich – Sie bleiben aber eingetragener Halter"],
            ["Ihr Aufwand", "Abmeldung vor der Übergabe", "Verkaufsmeldung an die Behörde, Anzeige an die Versicherung"],
          ],
        },
      },
      {
        heading: "Variante 1: Vor dem Verkauf abmelden",
        paragraphs: [
          "Die Abmeldung vor der Übergabe ist der Weg mit dem klarsten Schnitt. Ab dem Tag der Außerbetriebsetzung zahlen Sie weder Kfz-Steuer noch Versicherungsbeiträge, und mit Ihrem Kennzeichen kann niemand mehr fahren. Eine Verkaufsmeldung an die Behörde entfällt, weil die Meldepflicht für bereits abgemeldete Fahrzeuge nicht gilt.",
          "Der Nachteil liegt beim Käufer: Ein abgemeldetes Auto darf nicht am öffentlichen Straßenverkehr teilnehmen. Für Probefahrt und Heimweg braucht er ein Kurzzeitkennzeichen, einen Transport auf dem Anhänger oder eine Zulassung auf seinen Namen, bevor er das Auto abholt. Planen Sie das bei Preisverhandlung und Übergabetermin mit ein.",
          `Übergeben Sie dem Käufer alle Papiere: beide Teile der Zulassungsbescheinigung – auch eine nach der Online-Abmeldung entwertete ZB I, denn sie wird für die spätere Wiederzulassung gebraucht – sowie die Abmeldebestätigung. Die Abmeldung selbst übernimmt KFZ-Zulassungsprofis für ${P.abmeldung} inklusive amtlicher Gebühren, meist ${ZEIT.abmeldung}.`,
        ],
      },
      {
        heading: "Variante 2: Angemeldet verkaufen mit Verkaufsmeldung",
        paragraphs: [
          "Übergeben Sie das Auto zugelassen, kann der Käufer sofort losfahren und das Fahrzeug anschließend auf sich umschreiben – auf Wunsch mit Ihrem bisherigen Kennzeichen. Für Sie bedeutet das: Bis zur Umschreibung stehen Sie weiterhin als Halter im Register.",
          "Die Fahrzeug-Zulassungsverordnung verpflichtet Sie als Verkäufer, den Verkauf unverzüglich der Zulassungsbehörde mitzuteilen, sofern der Käufer nicht bereits umgeschrieben hat (§ 15 Abs. 5 FZV). Die Mitteilung, oft Veräußerungsanzeige genannt, muss enthalten:",
        ],
        list: [
          "das Kennzeichen des Fahrzeugs",
          "Vor- und Familienname sowie vollständige Anschrift des Käufers",
          "die Bestätigung des Käufers, dass er die Zulassungsbescheinigung erhalten hat",
        ],
      },
      {
        heading: "Was die Verkaufsmeldung nicht leistet",
        paragraphs: [
          "Die Verkaufsmeldung ist wichtig, regelt aber nicht alles. Die Kfz-Steuer läuft weiter, bis der Käufer das Auto auf sich umgeschrieben hat oder es außer Betrieb gesetzt ist – maßgeblich ist laut Zoll das Datum der Umschreibung. Schreibt der Käufer nicht um, kann die Zulassungsbehörde tätig werden, und am Ende kann die Zulassung erlöschen. Bis dahin vergeht jedoch Zeit.",
          "Auch Ihre Versicherung erfährt über die Behörde nichts. Den Verkauf müssen Sie oder der Käufer dem Versicherer selbst anzeigen, und zwar unverzüglich (§ 97 VVG). Der Vertrag geht mit dem Verkauf auf den Käufer über; für die Prämie der laufenden Versicherungsperiode haften Sie und der Käufer gemeinsam (§ 95 VVG).",
          "Viele Zulassungsbehörden stellen für die Verkaufsmeldung ein eigenes Formular bereit; in Berlin etwa geht sie online und ist gebührenfrei. Bewahren Sie eine Kopie der Meldung samt Sendebestätigung auf.",
        ],
      },
      {
        heading: "Der Kaufvertrag als Absicherung",
        paragraphs: [
          "Unabhängig vom gewählten Weg gehört jeder Privatverkauf in einen schriftlichen Kaufvertrag. Beim angemeldeten Verkauf ist er Ihr wichtigster Beleg, wenn später Post zu Parkverstößen, Blitzerfotos oder Steuer eintrifft. Halten Sie mindestens fest:",
        ],
        list: [
          "Datum und Uhrzeit der Übergabe",
          "Kennzeichen, Fahrzeug-Identifizierungsnummer und Kilometerstand",
          "Name, Anschrift und Ausweisnummer des Käufers",
          "übergebene Papiere und Anzahl der Schlüssel",
          "ob das Fahrzeug abgemeldet oder zugelassen übergeben wird",
          "bei zugelassener Übergabe die Zusage des Käufers, unverzüglich umzuschreiben",
        ],
      },
      {
        heading: "Kurzzeitkennzeichen: So kommt der Käufer nach Hause",
        paragraphs: [
          "Haben Sie vor dem Verkauf abgemeldet, ist das Kurzzeitkennzeichen für den Käufer die naheliegende Lösung. Es ist für Probe- und Überführungsfahrten gedacht, gilt nur für das Fahrzeug, für das es zugeteilt wurde, und läuft spätestens am Ende des fünften Tages nach der Zuteilung ab (§ 42 FZV). Voraussetzung sind eine Haftpflichtversicherung – in der Praxis eine eigene eVB für Kurzzeitkennzeichen – und grundsätzlich eine gültige Hauptuntersuchung. Ohne HU sind nur eng begrenzte Fahrten erlaubt, etwa zur Prüfstelle.",
          `Alternativ lässt der Käufer das Auto mit den übergebenen Papieren direkt auf sich zu und holt es mit gestempelten Kennzeichen ab. Auch das kann er über KFZ-Zulassungsprofis erledigen: Die Wiederzulassung auf den neuen Halter kostet ${P.zulassung} inklusive amtlicher Gebühren und Versand; Kurzzeitkennzeichen organisieren wir auf Anfrage. Sie beauftragen über das Online-Formular oder per WhatsApp und ${PREIS_VORAB}.`,
        ],
      },
    ],
    faq: [
      {
        question: "Muss ich mein Auto vor dem Verkauf abmelden?",
        answer:
          "Nein. Sie dürfen es auch zugelassen übergeben. Dann müssen Sie den Verkauf aber unverzüglich der Zulassungsbehörde melden, und die Kfz-Steuer läuft bis zur Umschreibung durch den Käufer weiter auf Sie.",
      },
      {
        question: "Endet meine Steuerpflicht mit der Verkaufsmeldung?",
        answer:
          "Nein. Maßgeblich ist das Datum der Umschreibung auf den Käufer oder die Abmeldung. Die Verkaufsmeldung sorgt vor allem dafür, dass die Behörde den Käufer kennt und tätig werden kann, falls er nicht umschreibt.",
      },
      {
        question: "Was muss in der Veräußerungsanzeige stehen?",
        answer:
          "Das Kennzeichen, Vor- und Familienname sowie vollständige Anschrift des Käufers und seine Bestätigung, die Zulassungsbescheinigung erhalten zu haben. Viele Zulassungsbehörden bieten dafür ein eigenes Formular an.",
      },
      {
        question: "Muss ich meiner Versicherung den Verkauf melden?",
        answer:
          "Ja. Die Zulassungsbehörde leitet die Verkaufsmeldung nicht an den Versicherer weiter. Zeigen Sie den Verkauf deshalb selbst unverzüglich an – das kann auch der Käufer übernehmen.",
      },
      {
        question: "Was kann ich tun, wenn der Käufer nicht umschreibt?",
        answer:
          "Haben Sie den Verkauf gemeldet, kann die Zulassungsbehörde gegenüber dem neuen Eigentümer tätig werden. Halten Sie Kaufvertrag und Meldung bereit und fragen Sie bei der Behörde nach. Mit einer Abmeldung vor der Übergabe vermeiden Sie dieses Risiko von vornherein.",
      },
    ],
    relatedServices: ["abmeldung", "kurzzeitkennzeichen", "wiederzulassung"],
    relatedGuides: ["auto-geschenkt-geerbt-ummelden", "halterwechsel-nach-autokauf", "fahrzeugpapiere-sicherheitscodes"],
    keywords: [
      "Auto verkauft abmelden",
      "Auto angemeldet verkaufen",
      "Veräußerungsanzeige",
      "Verkaufsmeldung Zulassungsstelle",
      "Kurzzeitkennzeichen Käufer",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 15 Mitteilungspflichten bei Änderungen", href: "https://www.gesetze-im-internet.de/fzv_2023/__15.html" },
      { label: "Service Berlin: Verkauf des Kraftfahrzeugs oder Anhängers melden", href: "https://service.berlin.de/dienstleistung/120900/" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 42 Kurzzeitkennzeichen", href: "https://www.gesetze-im-internet.de/fzv_2023/__42.html" },
      { label: "Zoll: Beginn und Ende der Kfz-Steuerpflicht", href: "https://www.zoll.de/DE/Privatpersonen/Kraftfahrzeugsteuer/Beginn-und-Ende-der-Steuerpflicht/beginn-und-ende-der-steuerpflicht_node.html" },
    ],
  },

  {
    slug: "wunschkennzeichen-reservieren",
    title: "Wunschkennzeichen reservieren: Regeln, Kosten, Fristen",
    description:
      "So reservieren Sie ein Wunschkennzeichen: erlaubte Kombinationen und Längen, amtliche Gebühr, Dauer der Reservierung und was beim Umzug zu beachten ist.",
    summary:
      "Ein Wunschkennzeichen reservieren Sie bei der Zulassungsbehörde, die für Ihren Wohnsitz bzw. Firmensitz oder Niederlassung zuständig ist, bei vielen Behörden online und auf den Namen des künftigen Halters. Die amtliche Gebühr beträgt bundesweit 12,80 €, dazu kommen Zulassungsgebühr und Schilder. Wie lange die Reservierung gilt, legt jede Behörde selbst fest; läuft die Frist ohne Zulassung ab, wird die Kombination wieder frei.",
    datePublished: "2026-11-03",
    dateModified: "2026-11-03",
    sections: [
      {
        heading: "So ist ein Kfz-Kennzeichen aufgebaut",
        paragraphs: [
          "Jedes Kennzeichen besteht aus zwei Teilen. Vorn steht das Unterscheidungszeichen mit einem bis drei Buchstaben für den Verwaltungsbezirk, etwa B für Berlin oder HH für Hamburg. Dahinter folgt die Erkennungsnummer, die das einzelne Fahrzeug bezeichnet. Ihr Wunsch bezieht sich auf diese Erkennungsnummer; das Unterscheidungszeichen hängt von Ihrem Zulassungsbezirk ab.",
          "Die Erkennungsnummer besteht aus einem oder zwei Buchstaben und einer Zahl mit bis zu vier Ziffern. Zulässig sind alle Buchstaben außer den Umlauten Ä, Ö und Ü. Die Verordnung teilt die möglichen Kombinationen in fünf Gruppen ein (Anlage 1 FZV):",
        ],
        table: {
          headers: ["Gruppe", "Bereich"],
          rows: [
            ["Ein Buchstabe, bis drei Ziffern", "A 1 bis Z 999"],
            ["Zwei Buchstaben, bis zwei Ziffern", "AA 1 bis ZZ 99"],
            ["Zwei Buchstaben, drei Ziffern", "AA 100 bis ZZ 999"],
            ["Ein Buchstabe, vier Ziffern", "A 1000 bis Z 9999"],
            ["Zwei Buchstaben, vier Ziffern", "AA 1000 bis ZZ 9999"],
          ],
        },
      },
      {
        heading: "Wie lang darf ein Kennzeichen sein?",
        paragraphs: [
          "Unterscheidungszeichen und Erkennungsnummer dürfen zusammen höchstens acht Stellen haben; gezählt werden alle Buchstaben und Ziffern (Anlage 4 FZV). Das schränkt die Auswahl vor allem in Bezirken mit dreistelligem Kürzel ein: Zwei Buchstaben und vier Ziffern ergäben dort neun Stellen und sind deshalb nicht möglich. Bei einzeiligen E- und H-Kennzeichen sind höchstens sieben Stellen erlaubt; der Kennbuchstabe E bzw. H zählt dabei nicht mit.",
          "Für Saison-, E- und H-Kennzeichen sowie für bestimmte kleinere Schildformate gelten teils strengere Grenzen. Wenn Sie eines dieser Kennzeichen planen, fragen Sie vor der Reservierung nach, ob Ihre Wunschkombination darauf passt.",
        ],
      },
      {
        heading: "Welche Kombinationen sind ausgeschlossen?",
        paragraphs: [
          "Einen Anspruch auf eine ganz bestimmte Kombination gibt es nicht – zugeteilt wird, was frei ist und den Regeln entspricht. Die Fahrzeug-Zulassungsverordnung schließt Kombinationen aus, die gegen die guten Sitten verstoßen (§ 9 FZV). Was das konkret bedeutet, setzen die Zulassungsbehörden in ihrer Vergabepraxis um.",
          "Die Stadt Köln zum Beispiel vergibt die Buchstabenkombinationen HJ, KZ, NS, SA, SS und ZZ sowie den Einzelbuchstaben Z nicht. Dort sind außerdem bestimmte Nummernbereiche für Taxen und die Stadtverwaltung vorgesehen, und sehr kurze Kennzeichen mit zwei oder drei Zeichen lassen sich nicht vorab reservieren. Andere Behörden können eigene Einschränkungen haben – maßgeblich ist die Auskunft Ihrer Zulassungsstelle.",
        ],
      },
      {
        heading: "Reservierung: So gehen Sie vor",
        paragraphs: [
          "Reserviert wird bei der Zulassungsbehörde, die für Ihren Hauptwohnsitz oder – bei Unternehmen – für Sitz oder Niederlassung zuständig ist. Viele Behörden bieten dafür ein Online-Portal an, in dem Sie die Verfügbarkeit direkt prüfen. Stellen Sie die Reservierung auf die Person oder Firma aus, auf die das Fahrzeug später zugelassen wird; in Hamburg etwa ist eine Reservierung nicht auf andere übertragbar.",
        ],
        list: [
          "Wunschkombination und zwei oder drei Alternativen überlegen",
          "Verfügbarkeit im Reservierungsportal der zuständigen Behörde prüfen",
          "Reservierung auf den Namen des künftigen Halters abschließen",
          "Reservierungsbestätigung aufbewahren – sie wird bei der Zulassung gebraucht",
          "Zulassung innerhalb der Reservierungsfrist durchführen",
        ],
      },
      {
        heading: "Amtliche Gebühr und Reservierungsfrist",
        paragraphs: [
          "Die amtlichen Gebühren sind bundesweit in der Gebührenordnung für Maßnahmen im Straßenverkehr (GebOSt) festgelegt: 2,60 € für die Reservierung und ein Zuschlag von 10,20 € für die Zuteilung des Wunschkennzeichens – zusammen 12,80 €. Hinzu kommen die übliche Zulassungsgebühr und die Kennzeichenschilder.",
          "Wie lange eine Reservierung gilt, regelt jede Behörde selbst, und die Spanne ist groß: In Hamburg sind es 14 Tage, in Köln 183 Tage ab der Online-Reservierung. Läuft die Frist ohne Zulassung ab, wird die Kombination wieder frei und kann an andere vergeben werden. Wer sie weiter möchte, muss neu reservieren.",
          "Reservieren Sie deshalb erst, wenn die Zulassung absehbar ist – etwa sobald eVB-Nummer und Fahrzeugpapiere vorliegen.",
        ],
      },
      {
        heading: "Wunschkennzeichen bei Umzug und Kennzeichenmitnahme",
        paragraphs: [
          "Ein bereits zugeteiltes Wunschkennzeichen dürfen Sie beim Umzug behalten: Seit 2015 müssen Fahrzeuge bei einem Wohnsitzwechsel innerhalb Deutschlands nicht mehr umgekennzeichnet werden. Seit Oktober 2019 gilt das auch beim Halterwechsel – ein Käufer kann Ihr Wunschkennzeichen also übernehmen. Voraussetzung ist jeweils, dass das Fahrzeug zugelassen bleibt.",
          "Anders sieht es bei Reservierungen aus. Eine Reservierung aus dem alten Zulassungsbezirk können Sie nicht in den neuen mitnehmen, und die Reservierung für ein abgemeldetes Fahrzeug verfällt bei einem Umzug. Möchten Sie nach dem Umzug ein Wunschkennzeichen mit dem neuen Ortskürzel, reservieren Sie es bei der Behörde Ihres neuen Wohnorts und verbinden es mit der Ummeldung.",
        ],
      },
      {
        heading: "Wunschkennzeichen über KFZ-Zulassungsprofis",
        paragraphs: [
          "Sie können das Wunschkennzeichen als Zusatz zu einer Neuzulassung, Umschreibung, Ummeldung oder Wiederzulassung bei KFZ-Zulassungsprofis buchen. Wir prüfen die Verfügbarkeit, reservieren die Kombination und kümmern uns im Rahmen der Zulassung um die Zuteilung. Nennen Sie uns dafür am besten zwei oder drei Alternativen.",
          `${wunschkennzeichenHinweis} Hinzu kommt der Preis der jeweiligen Zulassung; Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit. Sie beauftragen über das Online-Formular oder per WhatsApp und ${PREIS_VORAB}.`,
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet ein Wunschkennzeichen?",
        answer:
          `Die amtliche Gebühr beträgt bundesweit 12,80 € (2,60 € Reservierung plus 10,20 € Zuteilung), dazu kommen Zulassungsgebühr und Schilder. Über KFZ-Zulassungsprofis kostet der Wunschkennzeichen-Service ${P.wunschkennzeichen}, die amtliche Gebühr ist darin enthalten.`,
      },
      {
        question: "Wie lange ist ein reserviertes Wunschkennzeichen gültig?",
        answer:
          "Das legt jede Zulassungsbehörde selbst fest. Die Spanne reicht von wenigen Wochen bis zu mehreren Monaten – in Hamburg sind es 14 Tage, in Köln 183 Tage. Prüfen Sie die Frist bei Ihrer Behörde, bevor Sie reservieren.",
      },
      {
        question: "Wie viele Zeichen darf mein Kennzeichen haben?",
        answer:
          "Höchstens acht Stellen aus Unterscheidungszeichen und Erkennungsnummer zusammen, bei einzeiligen E- und H-Kennzeichen höchstens sieben (der Kennbuchstabe zählt nicht mit). Die Erkennungsnummer hat ein oder zwei Buchstaben und bis zu vier Ziffern. Für zweizeilige, Saison- und kleinere Schilder gelten engere Grenzen (Anlage 4 FZV).",
      },
      {
        question: "Kann ich ein Wunschkennzeichen in einer anderen Stadt reservieren?",
        answer:
          "Nein. Die Reservierung läuft über die Behörde, die für Ihren Wohnsitz bzw. Firmensitz oder Niederlassung zuständig ist. Eine Reservierung aus einem anderen Bezirk lässt sich bei einem Umzug nicht mitnehmen.",
      },
      {
        question: "Darf ich mein Wunschkennzeichen beim Umzug behalten?",
        answer:
          "Ja. Seit 2015 ist bei einem Umzug innerhalb Deutschlands keine Umkennzeichnung mehr nötig. Sie melden die neue Adresse, das Kennzeichen bleibt – solange das Fahrzeug zugelassen ist.",
      },
    ],
    relatedServices: ["wunschkennzeichen", "neuzulassung", "ummeldung"],
    relatedGuides: ["kennzeichen-mitnehmen", "auto-ummelden-nach-umzug", "was-kostet-eine-kfz-zulassung", "halterwechsel-nach-autokauf"],
    keywords: [
      "Wunschkennzeichen reservieren",
      "Wunschkennzeichen Kosten",
      "Wunschkennzeichen Reservierung Dauer",
      "Kennzeichen maximale Länge",
      "Wunschkennzeichen Umzug",
    ],
    sources: [
      { label: "Bundesministerium für Verkehr: Überblick über die Kraftfahrzeugkennzeichen", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/ueberblick-ueber-die-kraftfahrzeugkennzeichen" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 9 Zuteilung von Kennzeichen", href: "https://www.gesetze-im-internet.de/fzv_2023/__9.html" },
      { label: "Gebührenordnung für Maßnahmen im Straßenverkehr (GebOSt)", href: "https://www.gesetze-im-internet.de/stgebo_2011/" },
      { label: "Stadt Köln: Wunschkennzeichen", href: "https://www.stadt-koeln.de/service/produkte/00741/index.html" },
    ],
  },

  {
    slug: "fahrzeugzulassung-unternehmen",
    title: "Fahrzeugzulassung für Unternehmen: Unterlagen & Ablauf",
    description:
      "Firmenwagen zulassen: welche Unterlagen Einzelunternehmen und GmbH brauchen, wie die Vollmacht funktioniert und wie Fuhrparks ihre Zulassungen bündeln.",
    summary:
      "Bei einem Einzelunternehmen wird das Fahrzeug auf die Inhaberin oder den Inhaber als Person zugelassen, eine GmbH oder UG ist selbst Halterin. Neben Fahrzeugpapieren, eVB-Nummer und SEPA-Mandat brauchen Sie Gewerbeanmeldung oder Handelsregisterauszug, den Ausweis einer vertretungsberechtigten Person und bei Vertretung eine Vollmacht. Zuständig ist die Zulassungsbehörde am Sitz oder am Ort der beteiligten Niederlassung.",
    datePublished: "2026-11-03",
    dateModified: "2026-11-03",
    sections: [
      {
        heading: "Auf wen wird das Fahrzeug zugelassen?",
        paragraphs: [
          "Bevor es um Unterlagen geht, steht eine Grundfrage: Wer wird Halter? Die Fahrzeug-Zulassungsverordnung unterscheidet zwischen natürlichen Personen, juristischen Personen und rechtsfähigen Vereinigungen (§ 6 Abs. 1 FZV). Davon hängt ab, welcher Name in der Zulassungsbescheinigung steht und welche Nachweise die Behörde verlangt.",
          "Örtlich zuständig ist bei Unternehmen die Zulassungsbehörde am Sitz oder am Ort der beteiligten Niederlassung (§ 75 FZV). Bei mehreren Standorten kommt es also darauf an, über welche Niederlassung das Fahrzeug läuft.",
        ],
      },
      {
        heading: "Einzelunternehmen und GmbH im Vergleich",
        paragraphs: [
          "Ein Einzelunternehmen hat keine eigene Rechtspersönlichkeit. Das Fahrzeug wird deshalb auf die Inhaberin oder den Inhaber als Person zugelassen – das gilt auch für eingetragene Kaufleute (e. K.). Je nach Behörde lässt sich der Firmenname als Zusatz eintragen und die Betriebsanschrift verwenden. Eine GmbH oder UG ist dagegen selbst Halterin: In der Zulassungsbescheinigung stehen ihr Name und die Geschäftsanschrift laut Handelsregister.",
          "Eine Sonderrolle hat die GmbH in Gründung. Solange der Eintrag im Handelsregister fehlt, wird das Fahrzeug auf eine dahinterstehende Person zugelassen. Wer die Zulassung auf die neue Gesellschaft plant, wartet sinnvollerweise den Registereintrag ab.",
        ],
        table: {
          headers: ["Punkt", "Einzelunternehmen", "GmbH / UG"],
          rows: [
            ["Halter in der ZB I", "Inhaberin bzw. Inhaber als Person", "die Gesellschaft"],
            ["Registernachweis", "Gewerbeanmeldung (e. K.: Handelsregisterauszug)", "aktueller Handelsregisterauszug, je nach Behörde zusätzlich Gewerbeanmeldung"],
            ["Ausweis", "Ausweis der Inhaberin bzw. des Inhabers", "Ausweis einer vertretungsberechtigten Person"],
            ["Bei Vertretung", "Vollmacht und Ausweis der bevollmächtigten Person", "Vollmacht der Gesellschaft und Ausweis der bevollmächtigten Person"],
          ],
        },
      },
      {
        heading: "Die Unterlagen im Detail",
        paragraphs: [
          "Zusätzlich zu den Nachweisen der Rechtsform braucht jede Firmenzulassung die üblichen Fahrzeugunterlagen. Die genauen Anforderungen unterscheiden sich von Behörde zu Behörde, etwa beim zulässigen Alter des Registerauszugs oder bei der Frage, ob Kopien genügen. Typisch sind:",
        ],
        list: [
          "Handelsregisterauszug in aktueller Fassung (z. B. GmbH, UG, AG, OHG, KG, e. K.)",
          "Gewerbeanmeldung bei Einzelunternehmen – Freiberufler ohne Gewerbe weisen ihre Tätigkeit anders nach, etwa per Bestätigung des Finanzamts",
          "Personalausweis oder Reisepass der vertretungsberechtigten Person, bei Vertretung als Kopie",
          "Vollmacht, unterschrieben von einer vertretungsberechtigten Person, plus Ausweis der bevollmächtigten Person",
          "eVB-Nummer passend zu den Halterdaten – bei der GmbH also auf die Gesellschaft",
          "SEPA-Lastschriftmandat für die Kfz-Steuer",
          "Zulassungsbescheinigung Teil I und II bzw. CoC-Papier, gegebenenfalls HU-Nachweis",
        ],
      },
      {
        heading: "Vollmacht: Wer darf für die Firma unterschreiben?",
        paragraphs: [
          "Eine GmbH handelt durch ihre Geschäftsführung. Erscheint nicht die Geschäftsführerin oder der Geschäftsführer selbst, braucht die beauftragte Person eine schriftliche Vollmacht der Gesellschaft. Aus dem Handelsregisterauszug geht hervor, wer vertretungsberechtigt ist – deshalb gehören Vollmacht, Ausweiskopie der unterschreibenden Person und Registerauszug zusammen.",
          "Wer regelmäßig Fahrzeuge zulässt, spart Aufwand mit einer dauerhaften Vollmacht für eine Mitarbeiterin, einen Mitarbeiter oder einen Dienstleister, statt für jeden Vorgang neu zu unterschreiben. Ob und wie lange eine Behörde solche Dauervollmachten akzeptiert, klären Sie am besten vorab.",
        ],
      },
      {
        heading: "Online zulassen: i-Kfz für Unternehmen",
        paragraphs: [
          "Seit September 2023 können auch juristische Personen das Online-Verfahren i-Kfz nutzen. Zur Identifizierung dient statt des Personalausweises ein Unternehmenskonto mit ELSTER-Zertifikat. Ansonsten gelten dieselben Voraussetzungen wie für Privatpersonen, etwa Fahrzeugpapiere mit Sicherheitscodes.",
          "Für Unternehmen mit sehr vielen Vorgängen gibt es die Großkundenschnittstelle beim Kraftfahrt-Bundesamt. Registrieren können sich juristische Personen des Privatrechts, die regelmäßig mehr als 500 Anträge im Jahr stellen; die technische Anbindung muss in einem Probelauf bestätigt werden (§ 34 FZV). Kleinere Fuhrparks erreichen diese Schwelle in der Regel nicht.",
        ],
      },
      {
        heading: "Sammelzulassungen und Fuhrpark organisieren",
        paragraphs: [
          "Bei mehreren Fahrzeugen lohnt es sich, Vorgänge zu bündeln. Häufig bremsen dabei einzelne fehlende Unterlagen den ganzen Stapel aus – eine vergessene eVB oder ein veralteter Registerauszug genügt. Eine einfache Vorbereitung hilft:",
        ],
        list: [
          "zentrale Liste mit Fahrzeug-Identifizierungsnummer, Kennzeichen und HU-Fälligkeit jedes Fahrzeugs",
          "für jedes Fahrzeug eine eigene eVB-Nummer anfordern",
          "Registerauszug und Ausweiskopie der vertretungsberechtigten Person aktuell halten",
          "Fahrzeugbriefe (ZB II) zentral und sicher verwahren, nicht in den Fahrzeugen",
          "Sicherheitscodes erst freilegen, wenn der jeweilige Vorgang ansteht",
        ],
      },
      {
        heading: "Zulassungsservice für Gewerbekunden",
        paragraphs: [
          "KFZ-Zulassungsprofis übernimmt Zulassungen für Unternehmen bundesweit – vom einzelnen Firmenwagen bis zum Fuhrpark. Gewerbekunden erhalten eine Sammelabwicklung, eine feste Ansprechperson und Staffelpreise auf Anfrage. Die Unterlagen senden Sie als Handyfotos über das Online-Formular, per WhatsApp oder per E-Mail; einen Personalausweis mit Online-Funktion brauchen Sie nicht.",
          `Für einzelne Vorgänge gelten die regulären Festpreise, etwa ${P.zulassung} für eine Neuzulassung oder Umschreibung inklusive amtlicher Gebühren und Versand. In der Regel ist eine Zulassung ${ZEIT.zulassung} nach Eingang der vollständigen Unterlagen erledigt, zuzüglich Versand. Sie beauftragen über das Online-Formular oder per WhatsApp und erhalten vorab eine verbindliche Festpreis-Bestätigung – erreichbar sind wir Montag bis Freitag von 8 bis 18 Uhr.`,
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich ein Fahrzeug auf mein Einzelunternehmen zulassen?",
        answer:
          "Halter wird beim Einzelunternehmen die Inhaberin oder der Inhaber als Person. Je nach Behörde kann der Firmenname als Zusatz eingetragen und die Betriebsanschrift verwendet werden. Nötig sind in der Regel Ausweis und Gewerbeanmeldung.",
      },
      {
        question: "Wie alt darf der Handelsregisterauszug sein?",
        answer:
          "Das legt die jeweilige Behörde fest. Verlangt wird ein aktueller Auszug; manche Behörden nennen ein konkretes Höchstalter. Ein frischer Abruf aus dem Handelsregister vermeidet Rückfragen.",
      },
      {
        question: "Wer muss die Vollmacht für eine GmbH unterschreiben?",
        answer:
          "Eine vertretungsberechtigte Person, in der Regel die Geschäftsführung. Legen Sie eine Kopie ihres Ausweises bei; die bevollmächtigte Person weist sich mit ihrem eigenen Ausweis aus.",
      },
      {
        question: "Braucht eine GmbH eine Gewerbeanmeldung für die Zulassung?",
        answer:
          "Grundlage ist der Handelsregisterauszug. Einige Behörden verlangen zusätzlich die Gewerbeanmeldung – fragen Sie im Zweifel vorher nach oder legen Sie sie gleich bei.",
      },
      {
        question: "Gibt es für Fuhrparks besondere Konditionen?",
        answer:
          `Bei KFZ-Zulassungsprofis erhalten Gewerbekunden Staffelpreise auf Anfrage, dazu Sammelabwicklung und eine feste Ansprechperson. Einzelne Vorgänge kosten den regulären Festpreis, zum Beispiel ${P.zulassung} für eine Zulassung inklusive amtlicher Gebühren und Versand.`,
      },
    ],
    relatedServices: ["gewerbekunden", "neuzulassung", "halterwechsel"],
    relatedGuides: ["auto-anmelden-unterlagen", "i-kfz-online-zulassung", "fahrzeugpapiere-sicherheitscodes", "evb-nummer"],
    keywords: [
      "Firmenwagen zulassen",
      "Fahrzeugzulassung Unternehmen Unterlagen",
      "Auto auf GmbH zulassen",
      "Kfz-Zulassung Einzelunternehmen",
      "Fuhrpark Zulassung",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 6 Antrag auf Zulassung", href: "https://www.gesetze-im-internet.de/fzv_2023/__6.html" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 34 Registrierung als Großkunde", href: "https://www.gesetze-im-internet.de/fzv_2023/__34.html" },
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung (i-Kfz)", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
      { label: "Märkischer Kreis: Merkblatt zu Firmenzulassungen (PDF)", href: "https://www.maerkischer-kreis.de/fileadmin/user_upload/Downloads/FB3/Merkblatt_Firmenzulassungen_A5.pdf" },
    ],
  },

  {
    slug: "wie-lange-dauert-eine-kfz-zulassung",
    title: "Wie lange dauert eine Kfz-Zulassung?",
    description:
      "Termin, i-Kfz oder Zulassungsdienst: wie lange die Kfz-Zulassung je Weg dauert, wann Papiere und Plaketten kommen und ab wann Sie fahren dürfen.",
    summary:
      `Am Schalter hängt die Dauer vor allem davon ab, wann Sie einen Termin bekommen; beim Termin selbst wird das Auto zugelassen, wenn alle Unterlagen vollständig sind. Über i-Kfz entscheidet das Portal automatisiert direkt nach der Prüfung, Papiere und Plaketten kommen danach per Post. Bei KFZ-Zulassungsprofis dauert die Bearbeitung meist ${ZEIT.zulassung}, ${ZEIT.bezug}, innerhalb der Servicezeiten – über den Antrag entscheidet die Behörde.`,
    datePublished: "2026-11-30",
    dateModified: "2026-11-30",
    sections: [
      {
        heading: "Drei Zeitpunkte, die oft verwechselt werden",
        paragraphs: [
          "Wer fragt, wie lange eine Kfz-Zulassung dauert, meint meist einen von drei Zeitpunkten: wann der Antrag gestellt ist, wann die Zulassungsbehörde entschieden hat und ab wann das Auto tatsächlich fahren darf. Je nach Weg liegen diese Zeitpunkte nah beieinander oder ein Stück auseinander.",
          "Rechtlich ist der Rahmen klar: Ein Fahrzeug darf auf öffentlichen Straßen erst fahren, wenn es zugelassen ist. Die Zulassung besteht aus der Zuteilung des Kennzeichens, der Abstempelung der Kennzeichenschilder und der Ausfertigung der Zulassungsbescheinigung (§ 3 Abs. 1 FZV). Beim Fahren muss die Stempelplakette auf dem Schild sein (§ 12 Abs. 13 FZV) – Ausnahme ist der vorläufige Nachweis nach einer Online-Zulassung.",
        ],
        table: {
          headers: ["Weg", "Antrag stellen", "Entscheidung", "Losfahren"],
          rows: [
            [
              "Termin bei der Zulassungsstelle",
              "je nach Behörde mit oder ohne Termin; freie Termine sind unterschiedlich schnell verfügbar",
              "beim Termin, wenn alle Unterlagen vollständig sind",
              "nach dem Termin, sobald die gestempelten Schilder am Auto sind",
            ],
            [
              "i-Kfz (online selbst)",
              "jederzeit online, wenn alle Voraussetzungen erfüllt sind",
              "automatisiert direkt nach der Prüfung im Portal",
              "mit vorläufigem Zulassungsnachweis, bis Papiere und Plaketten per Post da sind",
            ],
            [
              "Zulassungsdienst (KFZ-Zulassungsprofis)",
              `Auftrag erteilen: ${ZEIT.auftrag}`,
              `Bearbeitung meist ${ZEIT.zulassung} innerhalb unserer Servicezeiten; entscheiden muss die Behörde`,
              `mit vorhandenen Schildern direkt nach der Zulassung; neue Schilder per Post in ${ZEIT.kennzeichenDativ}`,
            ],
          ],
        },
      },
      {
        heading: "Weg 1: Termin bei der Zulassungsstelle",
        paragraphs: [
          "Am Schalter hängt die Dauer vor allem davon ab, wann Sie einen Termin bekommen. Ob Sie überhaupt einen brauchen, regelt jede Behörde selbst – die Stadt Nürnberg etwa nimmt Besuche in der Kfz-Zulassung nur nach vorheriger Terminvereinbarung an. Wie schnell es freie Termine gibt, ist von Behörde zu Behörde unterschiedlich; ein Blick ins Terminportal Ihrer Zulassungsstelle zeigt es am schnellsten.",
          "Der Termin selbst ist dann der kürzeste Teil: Liegen alle erforderlichen Unterlagen vor, kann das Fahrzeug nach Angaben der Stadt Nürnberg unmittelbar vor Ort zugelassen werden. Die Kennzeichenschilder lassen Sie bei einem Prägebetrieb anfertigen – in Nürnberg etwa in der Nähe der Zulassungsstelle oder online. Sind die gestempelten Schilder montiert und haben Sie die Zulassungsbescheinigung Teil I dabei, dürfen Sie losfahren.",
        ],
      },
      {
        heading: "Weg 2: i-Kfz – online selbst zulassen",
        paragraphs: [
          "Über das i-Kfz-Portal Ihrer Zulassungsbehörde stellen Sie den Antrag selbst. Laut Bundesministerium für Verkehr (BMV) ist die Beantragung rund um die Uhr möglich. Voraussetzung sind unter anderem eine elektronische Identifizierung, etwa mit dem Online-Ausweis, und Fahrzeugpapiere mit Sicherheitscodes. Das Portal prüft Ihre Angaben maschinell und entscheidet im Erfolgsfall automatisiert.",
          "Direkt danach stehen Zulassungsbescheid und vorläufiger Zulassungsnachweis zum Abruf bereit – allerdings nur 30 Minuten lang (§ 23 Abs. 1 FZV). Wer den Abruf verpasst, erhält den Bescheid per Post und darf laut BMV nicht direkt losfahren. Zulassungsbescheinigung und Stempelplaketten schickt die Zulassungsbehörde per Post; versenden muss sie sie spätestens sechs Kalendertage nach dem Abruf der Entscheidung (§ 26 Abs. 4 FZV). Wie lange die Zustellung danach dauert, ist nicht festgelegt.",
          "Bis die Plaketten ankommen, dürfen Sie mit dem vorläufigen Zulassungsnachweis fahren. Er liegt gut lesbar von außen im Fahrzeug aus, zusätzlich führen Sie einen Ausdruck der Zulassungsentscheidung mit (§§ 31, 32 FZV); die Kennzeichenschilder müssen vorn und hinten angebracht sein. Wie lange diese Berechtigung höchstens gilt, geben amtliche Stellen derzeit unterschiedlich an – maßgeblich ist das Enddatum, das auf Ihrem Nachweis steht (§ 32 Abs. 1 FZV).",
          "Kann das Portal Ihre Angaben auch nach drei Korrekturen nicht bestätigen, bricht es den Antrag ab (§ 20 Abs. 4 FZV). Laut BMV wird er dann abgelehnt, und Sie können ihn bei der zuständigen Zulassungsbehörde vor Ort neu stellen – womit Sie wieder bei Weg 1 sind.",
        ],
      },
      {
        heading: "Weg 3: Zulassungsdienst beauftragen",
        paragraphs: [
          `Bei einem Zulassungsdienst stellen nicht Sie den Antrag, sondern der Dienst mit Ihrer Vollmacht. Bei KFZ-Zulassungsprofis erteilen Sie den Auftrag online in ${ZEIT.auftrag}. Die Bearbeitung dauert meist ${ZEIT.zulassung} – ${ZEIT.bezug}, innerhalb unserer Servicezeiten (${SERVICEZEITEN}). Über den Antrag entscheidet auch hier die zuständige Zulassungsbehörde; wie schnell sie das tut, können wir nicht beeinflussen.`,
          `${KENNZEICHEN_HINWEIS.vorhanden} Neue Kennzeichenschilder, die Sie bei uns mitbestellen, kommen per Post – in der Regel in ${ZEIT.kennzeichenDativ}. ${KENNZEICHEN_HINWEIS.fahren} ${KENNZEICHEN_HINWEIS.eilig}`,
          `Eine Zulassung kostet bei uns ${P.zulassung} inklusive amtlicher Gebühren und Versand; neue Kennzeichenschilder kommen mit ${P.kennzeichen} pro Paar dazu. ${STRIPE_ENABLED ? "Den Festpreis sehen Sie schon vor der Bestellung." : "Vor dem Start erhalten Sie eine verbindliche Festpreis-Bestätigung."}`,
        ],
      },
      {
        heading: "Ab wann Sie fahren dürfen",
        paragraphs: ["Die wichtigsten Regeln der Fahrzeug-Zulassungsverordnung (FZV) im Überblick:"],
        list: [
          "Zugelassen ist das Fahrzeug erst mit zugeteiltem Kennzeichen, gestempelten Schildern und Zulassungsbescheinigung (§ 3 Abs. 1 FZV).",
          "Beim Fahren müssen die Kennzeichen vorn und hinten angebracht sein und die Stempelplakette tragen (§ 12 Abs. 5 und 13 FZV); die Zulassungsbescheinigung Teil I führen Sie mit (§ 13 Abs. 6 FZV).",
          "Nach einer Online-Zulassung ersetzt der vorläufige Zulassungsnachweis die Plaketten, bis diese ankommen – längstens bis zum Enddatum auf dem Nachweis (§§ 31, 32 FZV).",
          "Fahrten im Zusammenhang mit dem Zulassungsverfahren, etwa zur Anbringung der Stempelplakette oder zur Hauptuntersuchung, sind mit ungestempelten Schildern im eigenen und einem angrenzenden Zulassungsbezirk erlaubt – wenn die Behörde das Kennzeichen vorab zugeteilt hat oder Sie es bei der Abmeldung für die Wiederzulassung reserviert haben (§ 16 Abs. 1 Satz 5 FZV) und die Haftpflichtversicherung die Fahrt abdeckt (§ 12 Abs. 4 FZV); eine gewöhnliche Wunschkennzeichen-Reservierung genügt nicht.",
          "Für Probe- und Überführungsfahrten mit einem nicht zugelassenen Auto gibt es das Kurzzeitkennzeichen (§ 42 FZV).",
        ],
      },
      {
        heading: "Auto heute zulassen: Was realistisch ist",
        paragraphs: [
          "Am selben Tag zugelassen und unterwegs – das ist auf zwei Wegen möglich: am Schalter, wenn Sie kurzfristig einen Termin bekommen und alle Unterlagen vollständig sind, oder über i-Kfz, wenn Sie alle technischen Voraussetzungen erfüllen und das Portal Ihren Antrag automatisiert annimmt.",
          `Über uns ist der Auftrag schnell erteilt. Einen bestimmten Zulassungstag sagen wir trotzdem nicht zu, weil die Behörde entscheidet und wir innerhalb unserer Servicezeiten (${SERVICEZEITEN}) arbeiten. Typische Gründe für Verzögerungen – egal auf welchem Weg – sind fehlende oder unpassende Unterlagen:`,
        ],
        list: [
          "eine fehlende oder abgelaufene eVB-Nummer der Kfz-Versicherung",
          "eine abgelaufene Hauptuntersuchung bei Gebrauchtwagen",
          "ein Fahrzeugbrief, der bei der Bank liegt oder verloren gegangen ist",
          "ein beschädigter oder unlesbarer Sicherheitscode bei der Online-Zulassung",
        ],
      },
    ],
    faq: [
      {
        question: "Wie lange dauert eine Online-Zulassung über i-Kfz?",
        answer:
          "Wenn alle Voraussetzungen erfüllt sind, entscheidet das Portal automatisiert direkt nach der Prüfung. Zulassungsbescheid und vorläufiger Zulassungsnachweis stehen danach 30 Minuten zum Abruf bereit (§ 23 FZV). Papiere und Plaketten schickt die Behörde per Post; versenden muss sie sie spätestens sechs Kalendertage nach dem Abruf (§ 26 Abs. 4 FZV).",
      },
      {
        question: "Wie lange darf ich mit dem vorläufigen Zulassungsnachweis fahren?",
        answer:
          "Bis die Plaketten bei Ihnen ankommen, höchstens aber bis zu dem Enddatum, das auf dem Nachweis steht (§§ 31, 32 FZV). Amtliche Stellen nennen derzeit unterschiedliche Höchstdauern – richten Sie sich nach dem Datum auf Ihrem Nachweis.",
      },
      {
        question: "Kann ich mein Auto am selben Tag zulassen?",
        answer:
          "Am Schalter ja, wenn Sie einen Termin haben und alle Unterlagen vollständig sind – nach Angaben etwa der Stadt Nürnberg kann das Fahrzeug dann unmittelbar vor Ort zugelassen werden. Online geht es ebenfalls, sofern i-Kfz Ihren Antrag automatisiert annimmt. Als Zulassungsdienst sagen wir keinen festen Zulassungstag zu, weil die Behörde entscheidet.",
      },
      {
        question: "Wie lange dauert die Zulassung über KFZ-Zulassungsprofis?",
        answer: `Die Bearbeitung dauert meist ${ZEIT.zulassung}, ${ZEIT.bezug}, innerhalb unserer Servicezeiten (${SERVICEZEITEN}). ${KENNZEICHEN_HINWEIS.kurz}`,
      },
      {
        question: "Darf ich ohne Stempelplakette fahren?",
        answer:
          "Grundsätzlich nicht: Ohne Stempelplakette darf das Fahrzeug nicht auf öffentlichen Straßen fahren (§ 12 Abs. 13 FZV). Ausnahmen sind Fahrten im Zusammenhang mit dem Zulassungsverfahren unter den Bedingungen des § 12 Abs. 4 FZV und die Fahrt mit vorläufigem Zulassungsnachweis nach einer Online-Zulassung.",
      },
    ],
    relatedServices: ["neuzulassung", "halterwechsel", "ummeldung"],
    relatedGuides: [
      "kein-termin-zulassungsstelle",
      "i-kfz-online-zulassung",
      "zulassungsstelle-samstag-geoeffnet",
      "auto-anmelden-ohne-tuev",
      "auto-zulassen-ohne-fahrzeugbrief",
      "sicherheitscode-nicht-lesbar",
    ],
    keywords: [
      "wie lange dauert eine Kfz-Zulassung",
      "wie lange dauert eine Online-Zulassung",
      "Auto heute zulassen",
      "Dauer Kfz-Zulassung",
      "vorläufiger Zulassungsnachweis",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 3 Notwendigkeit einer Zulassung", href: `${FZV}/__3.html` },
      { label: "FZV, § 12 Ausgestaltung und Anbringung der Kennzeichen", href: `${FZV}/__12.html` },
      { label: "FZV, § 23 Bekanntgabe und Wirksamkeit der Entscheidung", href: `${FZV}/__23.html` },
      { label: "FZV, § 26 Gemeinsame Regelungen für die Zulassung", href: `${FZV}/__26.html` },
      { label: "FZV, § 31 Zulässigkeit der sofortigen Inbetriebsetzung", href: `${FZV}/__31.html` },
      { label: "FZV, § 32 Vorläufiger Zulassungsnachweis", href: `${FZV}/__32.html` },
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung (i-Kfz)", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
      { label: "BMV: Welche Vorteile hat i-Kfz?", href: "https://www.bmv.de/SharedDocs/DE/FAQs/StV/Internetbasierte-Fahrzeugzulassung/internetbasierte-fahrzeugzulassung-faq-4.html" },
      { label: "BMV: Was ist neu mit i-Kfz Stufe 4?", href: "https://www.bmv.de/SharedDocs/DE/FAQs/StV/Internetbasierte-Fahrzeugzulassung/internetbasierte-fahrzeugzulassung-faq-3.html" },
      { label: "Stadt Nürnberg: Zulassung von Neufahrzeugen", href: "https://www.nuernberg.de/internet/ordnungsamt/dienstleistung/zulassung_neufahrzeuge_pkw.html" },
    ],
  },

  {
    slug: "zulassungsstelle-samstag-geoeffnet",
    title: "Zulassungsstelle am Samstag geöffnet: Übersicht",
    description:
      "Welche Zulassungsstellen samstags öffnen – berechnet aus geprüften Behördenangaben. Dazu: Auto am Wochenende online zulassen und was dabei realistisch ist.",
    summary: `In der Regel nicht. ${samstagsKurz} Online über i-Kfz ist die Beantragung laut Bundesministerium für Verkehr dagegen rund um die Uhr möglich, wenn Sie alle Voraussetzungen erfüllen.`,
    datePublished: "2026-11-30",
    dateModified: "2026-11-30",
    sections: [
      {
        heading: "Samstags geöffnet: die Ausnahme, nicht die Regel",
        paragraphs: [
          `${samstagsKurz} ${sonntagsKurz} Die meisten Zulassungsstellen öffnen also nur von Montag bis Freitag.`,
          "Auch dort, wo samstags geöffnet ist, gilt das oft nicht uneingeschränkt: Manche Behörden öffnen nur an einem ihrer Standorte, nur an bestimmten Samstagen im Monat, nur mit Termin oder mit eingeschränktem Angebot. Einschränkungen, die die Behörde direkt bei den Samstagszeiten nennt, stehen in der Tabelle; weitere Bedingungen – etwa Terminpflicht, Zusatzgebühren oder ein eingeschränktes Angebot – finden Sie auf der Seite der jeweiligen Behörde.",
        ],
      },
      {
        heading: "Zulassungsstellen mit Samstagsöffnung",
        paragraphs:
          samstagsAnzahl > 0
            ? [
                `Die Samstagsangaben stammen von den offiziellen Seiten der Behörden; geprüft haben wir sie ${samstagsPruefdatum}. Öffnungszeiten ändern sich – prüfen Sie vor dem Besuch die Seite Ihrer Zulassungsstelle. Ein Klick auf den Namen führt zu unserer Übersicht der jeweiligen Stelle mit Anschrift, Zuständigkeit und Quellen.`,
                `${samstagsMitTermin > 0 ? `Bei ${samstagsMitTermin} der ${samstagsAnzahl} Stellen steht schon in der Samstagsangabe, dass ein Termin nötig ist. ` : ""}Manche Behörden verlangen auch generell einen Termin; das steht dann auf ihrer Seite.`,
              ]
            : [
                "Derzeit liegen uns keine geprüften und aktuellen Angaben zu Samstagsöffnungen vor. Prüfen Sie die Öffnungszeiten direkt auf der Seite Ihrer Zulassungsstelle.",
              ],
        table: samstagsTabelle,
      },
      {
        heading: "So ist die Liste entstanden",
        paragraphs: [
          "Grundlage sind die Öffnungszeiten aus unserer Datenbank der Zulassungsstellen. Jede Angabe trägt die Adresse der Behördenseite, von der sie stammt. Ausgewertet haben wir nur Behörden, deren Angaben aus offiziellen Quellen belegt und höchstens ein halbes Jahr alt sind.",
          "Aufgenommen ist eine Behörde nur, wenn ihre Öffnungszeiten den Samstag ausdrücklich mit einer Uhrzeit nennen. Nicht mitgezählt haben wir Angaben wie „Samstag geschlossen“, datierte Einzeltermine und Samstagszeiten, die eine Behörde nur als Zusatzhinweis außerhalb ihrer regulären Öffnungszeiten nennt – etwa für eine einzelne Außenstelle. Behörden, die in unserer Datenbank fehlen, können ebenfalls samstags öffnen – die Liste ist deshalb eine Übersicht, kein amtliches Verzeichnis.",
        ],
      },
      {
        heading: "Auto am Wochenende zulassen: online über i-Kfz",
        paragraphs: [
          "Unabhängig von Öffnungszeiten ist das i-Kfz-Portal Ihrer Zulassungsbehörde: Laut Bundesministerium für Verkehr ist die Beantragung rund um die Uhr möglich. Erfüllen Sie alle Voraussetzungen – unter anderem eine elektronische Identifizierung, etwa mit dem Online-Ausweis, und Fahrzeugpapiere mit Sicherheitscodes –, entscheidet das Portal automatisiert. Zulassungsbescheid und vorläufiger Zulassungsnachweis stehen dann 30 Minuten zum Abruf bereit (§ 23 Abs. 1 FZV); mit dem Nachweis dürfen Sie fahren, bis Papiere und Plaketten per Post ankommen – längstens bis zum Enddatum, das auf dem Nachweis steht.",
          "Scheitert die automatische Prüfung, wird der Antrag nach drei Korrekturversuchen abgelehnt (§ 20 Abs. 4 FZV). Dann bleibt der Weg zur Behörde – und der ist an ihre Öffnungszeiten gebunden.",
        ],
      },
      {
        heading: "Außerhalb der Öffnungszeiten: Was bei uns gilt",
        paragraphs: [
          `Bei KFZ-Zulassungsprofis können Sie Ihren Auftrag jederzeit online stellen, auch abends und am Wochenende. Bearbeitet wird er in unseren Servicezeiten (${SERVICEZEITEN}). Über den Antrag entscheidet die zuständige Zulassungsbehörde zu ihren eigenen Zeiten. Eine Bearbeitung am Wochenende bieten wir nicht an.`,
          `Der Vorteil liegt woanders: Sie brauchen weder Termin noch Behördenbesuch, und Ihr Auftrag liegt uns zu Beginn der nächsten Servicezeit bereits vor. Die Bearbeitung dauert meist ${ZEIT.zulassung}, ${ZEIT.bezug}. Eine Zulassung kostet bei uns ${P.zulassung} inklusive amtlicher Gebühren und Versand, eine Abmeldung ${P.abmeldung}.`,
        ],
      },
    ],
    faq: [
      {
        question: "Hat die Zulassungsstelle am Samstag geöffnet?",
        answer:
          samstagsAnzahl > 0
            ? `In der Regel nicht. ${samstagsKurz} Welche das sind, zeigt die Tabelle in diesem Artikel; die genauen Bedingungen nennt die jeweilige Behörde.`
            : `In der Regel nicht. ${samstagsKurz}`,
      },
      {
        question: "Kann ich mein Auto am Sonntag zulassen?",
        answer: `Bei einer Zulassungsstelle vor Ort kaum: ${sonntagsKurz.replace("von ihnen", "der von uns geprüften Behörden")} Online über i-Kfz ist die Beantragung laut Bundesministerium für Verkehr dagegen rund um die Uhr möglich, wenn Sie alle Voraussetzungen erfüllen.`,
      },
      {
        question: "Brauche ich samstags einen Termin?",
        answer: `Das regelt jede Behörde selbst. ${samstagsMitTermin > 0 ? "Einige Stellen öffnen samstags ausdrücklich nur mit Termin, andere verlangen generell eine Terminbuchung. " : ""}Prüfen Sie das vor dem Besuch auf der Seite Ihrer Zulassungsstelle.`,
      },
      {
        question: "Bearbeitet KFZ-Zulassungsprofis Aufträge am Wochenende?",
        answer: `Nein. Sie können den Auftrag jederzeit online stellen; bearbeitet wird er in unseren Servicezeiten (${SERVICEZEITEN}). Entscheiden muss die zuständige Zulassungsbehörde.`,
      },
    ],
    relatedServices: ["neuzulassung", "abmeldung", "halterwechsel"],
    relatedGuides: ["kein-termin-zulassungsstelle", "wie-lange-dauert-eine-kfz-zulassung", "i-kfz-online-zulassung"],
    keywords: [
      "Zulassungsstelle Samstag geöffnet",
      "Auto am Wochenende zulassen",
      "Zulassungsstelle Öffnungszeiten Samstag",
      "Auto zulassen außerhalb der Öffnungszeiten",
    ],
    sources: [
      { label: "BMV: Welche Vorteile hat i-Kfz?", href: "https://www.bmv.de/SharedDocs/DE/FAQs/StV/Internetbasierte-Fahrzeugzulassung/internetbasierte-fahrzeugzulassung-faq-4.html" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 20 Antrag", href: `${FZV}/__20.html` },
      { label: "FZV, § 23 Bekanntgabe und Wirksamkeit der Entscheidung", href: `${FZV}/__23.html` },
      ...samstagsQuellen,
    ],
  },

  {
    slug: "auto-anmelden-ohne-tuev",
    title: "Auto anmelden ohne TÜV: Was bei abgelaufener HU gilt",
    description:
      "Auto ohne gültige HU anmelden? Wann die Hauptuntersuchung vorher nötig ist, was für Neuwagen gilt und wie Sie mit Kurzzeitkennzeichen zur Prüfung kommen.",
    summary:
      "Einen Neuwagen können Sie ohne Hauptuntersuchung anmelden, denn die erste HU-Frist beginnt mit der Zulassung. Gebrauchtwagen brauchen in der Regel eine gültige HU: Bei der Wiederzulassung schreibt § 16 Abs. 2 FZV sie vor, wenn sie zwischenzeitlich fällig war, beim Halterwechsel verlangen die Behörden sie in der Praxis. Mit einem abgemeldeten Auto kommen Sie zum Beispiel mit einem Kurzzeitkennzeichen zur Prüfstelle.",
    datePublished: "2026-11-30",
    dateModified: "2026-11-30",
    sections: [
      {
        heading: "Kurz beantwortet",
        paragraphs: [
          "Ob Sie ein Auto ohne gültige Hauptuntersuchung (HU, umgangssprachlich „TÜV“) anmelden können, hängt vom Vorgang ab:",
        ],
        table: {
          headers: ["Vorgang", "Grundlage", "HU nötig?"],
          rows: [
            ["Neuwagen (Erstzulassung)", "Anlage VIII Nr. 2.3 StVZO", "nein – die erste HU-Frist beginnt mit der Zulassung"],
            ["Wiederzulassung nach Abmeldung", "§ 16 Abs. 2 FZV", "ja, wenn die HU in der Zwischenzeit fällig geworden wäre"],
            ["Halterwechsel (Umschreibung)", "§ 22, § 26 Abs. 2 Nr. 4 FZV (online); Praxis der Behörden, z. B. Berlin", "ja – online vorgeschrieben, am Schalter verlangen Behörden wie Berlin eine gültige HU"],
            ["Import mit Vorzulassung in der EU", "§ 8 Abs. 2 FZV", "ja, wenn eine HU fällig gewesen wäre und keine gültige Untersuchung aus dem EU-/EWR-Staat nachgewiesen wird"],
            ["Import aus einem Staat außerhalb von EU/EWR", "§ 8 Abs. 3 FZV", "ja"],
          ],
        },
      },
      {
        heading: "Was die HU-Pflicht regelt",
        paragraphs: [
          "Halter zulassungspflichtiger Fahrzeuge müssen sie regelmäßig untersuchen lassen (§ 29 Abs. 1 StVZO). Bei Pkw ist die erste Hauptuntersuchung 36 Monate nach der Erstzulassung fällig, danach alle 24 Monate (Anlage VIII Nr. 2.1 StVZO). Nach zwölf Monaten sind unter anderem Pkw zur Personenbeförderung nach dem Personenbeförderungsgesetz, etwa Taxis, und Krankenwagen fällig.",
          "Die Prüfplakette auf dem hinteren Kennzeichen zeigt den Monat, in dem die nächste HU spätestens fällig ist; mit Ablauf dieses Monats wird sie ungültig (§ 29 Abs. 2 und 7 StVZO). Ein zugelassenes Auto verliert damit nicht automatisch seine Zulassung – die Behörde kann den Betrieb aber untersagen, bis eine gültige Plakette nachgewiesen ist. Die neue Frist zählt ab Monat und Jahr der tatsächlichen Untersuchung (Anlage VIII Nr. 2.3 StVZO); rückdatiert wird nicht. Lohnend ist das Hinauszögern trotzdem nicht, denn ab mehr als zwei Monaten drohen ein Verwarnungsgeld und eine erweiterte Untersuchung.",
          "Wird der Vorführtermin um mehr als zwei Monate überschritten, wird die Untersuchung erweitert (Anlage VIIIa Nr. 2.2 StVZO). Für Pkw sieht der Bußgeldkatalog dann Regelsätze von 15 € (mehr als zwei bis vier Monate), 25 € (mehr als vier bis acht Monate) und 60 € (mehr als acht Monate) vor; für eine Überschreitung bis zu zwei Monaten enthält er keinen Regelsatz (BKatV Nr. 186.2).",
        ],
      },
      {
        heading: "Neuwagen: keine HU vor der Erstzulassung",
        paragraphs: [
          "Ein fabrikneues Auto braucht für die erste Zulassung keinen HU-Nachweis. Bei Fahrzeugen, die erstmals in den Verkehr kommen, beginnt die Frist für die nächste Hauptuntersuchung mit Monat und Jahr der Zuteilung des amtlichen Kennzeichens (Anlage VIII Nr. 2.3 StVZO). Für einen Pkw steht die erste HU damit nach 36 Monaten an.",
        ],
      },
      {
        heading: "Gebrauchtwagen mit abgelaufener HU",
        paragraphs: [
          "Wurde das Auto abgemeldet, muss es vor der Wiederzulassung zur Hauptuntersuchung, wenn in der Zwischenzeit eine Untersuchung hätte stattfinden müssen (§ 16 Abs. 2 FZV). Während der Außerbetriebsetzung ruht die Untersuchungspflicht zwar, die fällige HU ist aber bei der Wiederinbetriebnahme nachzuholen (Anlage VIII Nr. 2.7 StVZO).",
          "Ist das Auto noch zugelassen und wechselt nur der Halter, nennt § 15 Abs. 5 FZV keinen HU-Nachweis. Für den Online-Weg schreibt die Verordnung ihn aber vor (§ 22 Abs. 1, § 26 Abs. 2 Nr. 4 FZV), und auch am Schalter verlangen Behörden wie Berlin eine gültige Hauptuntersuchung. Am einfachsten ist es, wenn die HU vor der Übergabe erneuert wird; vereinbaren Sie das am besten im Kaufvertrag.",
          "Bei Importen kommt es auf die Herkunft an: Für Fahrzeuge, die schon in einem anderen EU- oder EWR-Staat in Betrieb waren, ist vor der Zulassung eine Untersuchung nötig, wenn nach deutschen Fristen zwischenzeitlich eine HU fällig gewesen wäre – es sei denn, Sie weisen eine gültige technische Untersuchung aus diesem Staat nach (§ 8 Abs. 2 FZV). Bei Fahrzeugen aus anderen Staaten ist die Untersuchung immer erforderlich (§ 8 Abs. 3 FZV).",
        ],
      },
      {
        heading: "So kommen Sie ohne Zulassung zur Prüfung",
        paragraphs: [
          "Ein abgemeldetes Auto darf nicht einfach auf die Straße. Für die Fahrt zur HU gibt es zwei legale Wege:",
        ],
        list: [
          "Kurzzeitkennzeichen (§ 42 FZV): Es gilt nur für nicht zugelassene Fahrzeuge und bis zum Ablauf des fünften auf die Zuteilung folgenden Tages. Ohne gültige HU erlaubt es nur Fahrten zu einer Untersuchungsstelle im Bezirk der zuständigen Zulassungsbehörde oder in einem angrenzenden Bezirk und zurück zum Standort. Nötig ist eine Kfz-Haftpflichtversicherung; die Stadt Köln etwa verlangt dafür eine eVB-Nummer.",
          "Ungestempelte Kennzeichen (§ 12 Abs. 4 FZV): Fahrten im Zusammenhang mit dem Zulassungsverfahren – ausdrücklich auch zur Hauptuntersuchung – sind im eigenen und einem angrenzenden Zulassungsbezirk erlaubt, wenn die Behörde das Kennzeichen vorab zugeteilt hat oder Sie es bei der Abmeldung für die Wiederzulassung reserviert haben (§ 16 Abs. 1 Satz 5 FZV) und die Haftpflichtversicherung die Fahrt abdeckt; eine gewöhnliche Wunschkennzeichen-Reservierung genügt nicht.",
        ],
      },
      {
        heading: "Wer die HU macht – und was wir übernehmen",
        paragraphs: [
          "Die Hauptuntersuchung führen amtlich anerkannte Sachverständige oder Prüfingenieure anerkannter Überwachungsorganisationen durch (Anlage VIII Nr. 3.1.1 StVZO). Eine Zulassungsbehörde oder ein Zulassungsdienst kann sie nicht ersetzen.",
          `KFZ-Zulassungsprofis führt keine Hauptuntersuchung durch. Sobald die HU gültig ist, übernehmen wir den Behördenvorgang: Wiederzulassung und Umschreibung nach dem Kauf kosten bei uns je ${P.zulassung} inklusive amtlicher Gebühren und Versand. Für die Fahrt zur Prüfstelle brauchen Sie gegebenenfalls ein Kurzzeitkennzeichen; das beantragen Sie bei der Zulassungsbehörde, in deren Bezirk das Fahrzeug steht.`,
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich ein Auto ohne TÜV anmelden?",
        answer:
          "Einen Neuwagen ja – die HU-Frist beginnt erst mit der Zulassung. Gebrauchtwagen brauchen in der Regel eine gültige HU: Bei der Wiederzulassung schreibt das § 16 Abs. 2 FZV vor, wenn die HU zwischenzeitlich fällig war; beim Halterwechsel verlangen die Behörden sie in der Praxis.",
      },
      {
        question: "Braucht ein Neuwagen eine Hauptuntersuchung vor der Zulassung?",
        answer:
          "Nein. Die Frist für die erste HU beginnt mit der Zuteilung des Kennzeichens (Anlage VIII Nr. 2.3 StVZO). Bei einem Pkw ist sie nach 36 Monaten fällig.",
      },
      {
        question: "Wie komme ich mit einem abgemeldeten Auto zur HU?",
        answer:
          "Mit einem Kurzzeitkennzeichen (§ 42 FZV) – ohne gültige HU allerdings nur zur Untersuchungsstelle im eigenen oder einem angrenzenden Bezirk und zurück – oder mit vorab zugeteilten, ungestempelten Kennzeichen nach § 12 Abs. 4 FZV, wenn die Versicherung die Fahrt abdeckt.",
      },
      {
        question: "Ist mein Auto abgemeldet, wenn die HU abgelaufen ist?",
        answer:
          "Nein, die Zulassung bleibt bestehen. Die Prüfplakette wird aber mit Ablauf des angegebenen Monats ungültig, und die Behörde kann den Betrieb untersagen, bis die HU nachgewiesen ist (§ 29 Abs. 7 StVZO). Ab mehr als zwei Monaten Überschreitung drohen außerdem ein Verwarnungs- oder Bußgeld und eine erweiterte Untersuchung.",
      },
      {
        question: "Übernimmt KFZ-Zulassungsprofis die Hauptuntersuchung?",
        answer:
          "Nein. Die HU machen amtlich anerkannte Prüfstellen. Wir übernehmen die Zulassung, sobald die HU gültig ist.",
      },
    ],
    relatedServices: ["wiederzulassung", "kurzzeitkennzeichen", "halterwechsel"],
    relatedGuides: ["halterwechsel-nach-autokauf", "auto-anmelden-unterlagen", "wie-lange-dauert-eine-kfz-zulassung", "kfz-zulassung-glossar"],
    keywords: [
      "Auto anmelden ohne TÜV",
      "Auto zulassen HU abgelaufen",
      "Wiederzulassung ohne TÜV",
      "Kurzzeitkennzeichen zum TÜV",
      "Neuwagen HU Zulassung",
    ],
    sources: [
      { label: "Straßenverkehrs-Zulassungs-Ordnung (StVZO), § 29 Untersuchung der Kraftfahrzeuge und Anhänger", href: "https://www.gesetze-im-internet.de/stvzo_2012/__29.html" },
      { label: "StVZO, Anlage VIII (Fristen der Hauptuntersuchung)", href: "https://www.gesetze-im-internet.de/stvzo_2012/anlage_viii.html" },
      { label: "StVZO, Anlage VIIIa (Durchführung der Hauptuntersuchung)", href: "https://www.gesetze-im-internet.de/stvzo_2012/anlage_viiia.html" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 8 Zulassung nach Vorzulassung im Ausland", href: `${FZV}/__8.html` },
      { label: "FZV, § 12 Ausgestaltung und Anbringung der Kennzeichen", href: `${FZV}/__12.html` },
      { label: "FZV, § 16 Außerbetriebsetzung, Wiederzulassung", href: `${FZV}/__16.html` },
      { label: "FZV, § 42 Probefahrten und Überführungsfahrten mit Kurzzeitkennzeichen", href: `${FZV}/__42.html` },
      { label: "Bußgeldkatalog-Verordnung (BKatV), Anlage", href: "https://www.gesetze-im-internet.de/bkatv_2013/anlage.html" },
      { label: "Service-Portal Berlin: Umschreibung beantragen", href: "https://service.berlin.de/dienstleistung/329036/" },
      { label: "Stadt Köln: Kurzzeitkennzeichen", href: "https://www.stadt-koeln.de/service/produkte/00728/index.html" },
    ],
  },

  {
    slug: "auto-zulassen-ohne-fahrzeugbrief",
    title: "Auto zulassen ohne Fahrzeugbrief: Was geht, was nicht",
    description:
      "Fahrzeugbrief bei der Bank, verloren oder noch nicht ausgestellt? Wann die Zulassung ohne Teil II klappt, wie das Aufgebot läuft und was bei Leasing gilt.",
    summary:
      "Für die Zulassung eines Gebrauchtwagens und für den Halterwechsel müssen Sie den Fahrzeugbrief (Zulassungsbescheinigung Teil II) vorlegen. Ohne ihn gehen die reine Adressänderung, der Umzug mit Kennzeichenmitnahme, die Abmeldung und die Wiederzulassung auf denselben Halter mit bisherigem Kennzeichen. Liegt der Brief bei Bank oder Leasinggeber, schickt ihn in der Regel der Geldgeber direkt an die Zulassungsbehörde.",
    datePublished: "2026-11-30",
    dateModified: "2026-11-30",
    sections: [
      {
        heading: "Wann die Behörde den Fahrzeugbrief sehen will",
        paragraphs: [
          "Der Fahrzeugbrief heißt offiziell Zulassungsbescheinigung Teil II (ZB II). Er belegt, wer über das Auto verfügen darf, und ist deshalb bei allen Vorgängen gefragt, bei denen sich der Halter ändert oder ein Fahrzeug neu in den Verkehr kommt. Für eine Zulassung schreibt die Verordnung ihn ausdrücklich vor: Mit dem Antrag ist die ZB II vorzulegen; gibt es sie noch nicht, ist ihre Ausfertigung zu beantragen (§ 6 Abs. 3 FZV). Bei einigen Vorgängen genügt dagegen der Fahrzeugschein (Teil I):",
        ],
        table: {
          headers: ["Vorgang", "Grundlage", "Fahrzeugbrief nötig?"],
          rows: [
            ["Zulassung eines Gebrauchtwagens", "§ 6 Abs. 3 FZV", "ja"],
            ["Halterwechsel (Umschreibung)", "§ 15 Abs. 5 FZV", "ja"],
            ["Wiederzulassung auf einen neuen Halter", "§ 16 Abs. 2 FZV", "ja"],
            ["Wiederzulassung auf denselben Halter mit bisherigem Kennzeichen", "§ 16 Abs. 2 FZV", "nein"],
            ["Umzug mit neuem Kennzeichen", "§ 15 Abs. 4 FZV", "ja"],
            ["Umzug, bisheriges Kennzeichen bleibt", "§ 15 Abs. 4 FZV", "nein, nur Teil I"],
            ["reine Adressänderung", "§ 15 Abs. 1 FZV", "nein"],
            ["Abmeldung (Außerbetriebsetzung)", "§ 16 Abs. 1 FZV", "nein, Teil I und Kennzeichen"],
            ["Neuwagen (Erstzulassung)", "§ 6 Abs. 3, § 14 Abs. 3 FZV", "in der Regel ja (vom Hersteller ausgefüllt); sonst stellt die Behörde sie anhand der Übereinstimmungsbescheinigung aus"],
          ],
        },
      },
      {
        heading: "Leasing oder Finanzierung: Der Brief liegt bei der Bank",
        paragraphs: [
          "Liegt der Fahrzeugbrief bei Ihrem Leasinggeber oder Ihrer Bank, schickt in der Regel der Geldgeber die ZB II direkt an die Zulassungsbehörde. Erst wenn sie dort eingegangen ist, kann die Zulassung oder Ummeldung erfolgen – so beschreibt es etwa die Landeshauptstadt Stuttgart. Die Übersendung beauftragen Sie selbst bei Ihrer Bank oder Ihrem Leasingunternehmen.",
          "Ob der Brief schon angekommen ist, können Sie bei manchen Behörden mit einer kostenlosen Statusabfrage prüfen, der „Leasingbriefauskunft“ – in Berlin und Stuttgart etwa online mit der Fahrzeug-Identifizierungsnummer oder der Nummer der ZB II. Nach dem Vorgang gibt die Behörde den Brief an die Stelle zurück, die ihn vorgelegt hat, oder an die von ihr bestimmte Stelle (§ 14 Abs. 7 FZV). In Berlin entscheidet die Bank, ob Sie den Brief am Ende erhalten oder ob er zu ihr zurückgeht.",
          "Wollen Sie mit einem finanzierten Auto nur umziehen und das Kennzeichen behalten, brauchen Sie den Brief nicht: Dafür genügt die Zulassungsbescheinigung Teil I (§ 15 Abs. 4 FZV).",
        ],
      },
      {
        heading: "Fahrzeugbrief verloren: So läuft das Aufgebot",
        paragraphs: [
          "Ein verlorener Fahrzeugbrief lässt sich nicht einfach nachdrucken. Der Ablauf ist in § 14 Abs. 5 FZV geregelt:",
        ],
        list: [
          "Sie zeigen den Verlust unverzüglich bei der zuständigen Zulassungsbehörde an; die Behörde unterrichtet das Kraftfahrt-Bundesamt (KBA).",
          "Auf Verlangen der Behörde geben Sie eine Versicherung an Eides statt über den Verbleib ab (§ 5 StVG). Manche Behörden verlangen sie bei einem verlorenen Brief immer, etwa Berlin.",
          "Das KBA bietet den verlorenen Brief im Verkehrsblatt auf – mit einer Frist, in der er bei der Zulassungsbehörde vorgelegt werden kann.",
          "Erst nach Ablauf dieser Frist darf eine neue ZB II ausgestellt werden. Laut KBA erhalten Sie sie 14 Tage nach der Veröffentlichung von Ihrer Zulassungsbehörde, wenn der Brief nicht auftaucht; Berlin nennt für das gesamte Verfahren rund drei Wochen ab Einleitung.",
          "Taucht der alte Brief später wieder auf, geben Sie ihn unverzüglich bei der Zulassungsbehörde ab.",
        ],
      },
      {
        heading: "Was während des Aufgebots möglich ist – und was nicht",
        paragraphs: [
          "Solange das Aufgebot läuft, gibt es keine neue ZB II – und damit auch keine Zulassung eines Gebrauchtwagens und keinen Halterwechsel. Berlin weist ausdrücklich darauf hin, dass ein Halterwechsel erst nach Beendigung des Aufbietungsverfahrens möglich ist. Soll ein Auto ohne Brief verkauft werden, ist deshalb Vorsicht angebracht: Warten Sie mit dem Kauf, bis der Verkäufer eine neue ZB II vorlegen kann.",
          "Vorgänge, für die der Brief nicht nötig ist, gehen auch in dieser Zeit: die reine Adressänderung, der Umzug mit Kennzeichenmitnahme, die Abmeldung und die Wiederzulassung auf denselben Halter mit dem bisherigen Kennzeichen.",
        ],
      },
      {
        heading: "Brief beschädigt, Neuwagen und Importe",
        paragraphs: [
          "Ist der Fahrzeugbrief beschädigt – etwa durch Wasser oder ein beschädigtes Sicherheitscode-Feld –, stellt die Behörde eine neue ZB II aus; die alte wird entwertet und Ihnen mit der Nummer der neuen zurückgegeben (§ 14 Abs. 6 FZV). Das Aufgebotsverfahren betrifft nur verlorene Briefe (§ 14 Abs. 5 FZV).",
          "Bei einem fabrikneuen Auto bekommen Sie den Brief in der Regel vom Händler: Der Hersteller füllt den Vordruck der ZB II aus, die Zulassungsbehörde fertigt ihn bei der Erstzulassung aus. Gibt es noch keine ZB II – etwa bei manchen EU-Neuwagen –, stellt die Behörde sie aus, wenn die Übereinstimmungsbescheinigung (CoC), eine Datenbestätigung oder die Bescheinigung über eine Einzelgenehmigung vorliegt (§ 6 Abs. 3, § 14 Abs. 3 FZV). Den CoC-Nachweis kann die Behörde auch über die Fahrzeug-Identifizierungsnummer aus einer Datenbank abrufen.",
          "Bei Gebrauchtimporten gilt: Besteht die ausländische Zulassungsbescheinigung aus zwei Teilen und fehlt Teil II, kann das Auto nur zugelassen werden, wenn über das KBA eine Bestätigung der ausländischen Behörde über die frühere Zulassung eingeholt wurde (§ 8 Abs. 1 FZV).",
        ],
      },
      {
        heading: "Wobei wir Sie unterstützen",
        paragraphs: [
          `Liegt der Brief vor, übernimmt KFZ-Zulassungsprofis Umschreibung und Wiederzulassung für je ${P.zulassung} inklusive amtlicher Gebühren und Versand. Für eine reine Adressänderung genügt der Fahrzeugschein; sie kostet bei uns ${P.adressaenderung}.`,
          "Ist der Brief verloren, beraten wir Sie zum Ablauf und bereiten die Unterlagen vor; die Verlusterklärung müssen Sie je nach Behörde persönlich abgeben, und die Fristen des Aufgebots kann niemand abkürzen. Ob und zu welchem Preis wir den Ersatz für Sie übernehmen können, sagen wir Ihnen vorab verbindlich, weil es vom Dokument und von der Behörde abhängt. Liegt Ihr Brief bei einer Bank, schildern Sie uns den Fall vor der Beauftragung – wir sagen Ihnen, was in Ihrem Fall nötig ist.",
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich ein Auto ohne Fahrzeugbrief anmelden?",
        answer:
          "Für die Zulassung eines Gebrauchtwagens und für den Halterwechsel nicht – die Zulassungsbescheinigung Teil II ist vorzulegen (§ 6 Abs. 3 und § 15 Abs. 5 FZV). Ohne Brief gehen die reine Adressänderung, der Umzug mit Kennzeichenmitnahme, die Abmeldung und die Wiederzulassung auf denselben Halter mit bisherigem Kennzeichen. Bei Neuwagen liegt der vom Hersteller ausgefüllte Brief in der Regel schon vor; fehlt er, stellt ihn die Behörde anhand der Übereinstimmungsbescheinigung aus.",
      },
      {
        question: "Wie lange dauert ein neuer Fahrzeugbrief nach Verlust?",
        answer:
          "Erst muss das Aufgebot im Verkehrsblatt ablaufen. Laut KBA erhalten Sie die Ersatz-ZB II 14 Tage nach der Veröffentlichung von Ihrer Zulassungsbehörde; Berlin nennt für das gesamte Verfahren rund drei Wochen ab Einleitung.",
      },
      {
        question: "Was ist eine Leasingbriefauskunft?",
        answer:
          "Eine kostenlose Statusabfrage bei der Zulassungsbehörde, ob der Fahrzeugbrief, den Ihre Bank oder Ihr Leasinggeber geschickt hat, dort angekommen ist. Berlin und Stuttgart bieten sie zum Beispiel online an – mit der Fahrzeug-Identifizierungsnummer oder der Nummer des Briefs.",
      },
      {
        question: "Brauche ich den Fahrzeugbrief bei einem Umzug?",
        answer:
          "Nur, wenn Sie ein neues Kennzeichen beantragen. Behalten Sie Ihr bisheriges Kennzeichen oder ändert sich nur die Anschrift, genügt die Zulassungsbescheinigung Teil I (§ 15 Abs. 1 und 4 FZV).",
      },
      {
        question: "Muss ich eine eidesstattliche Versicherung abgeben?",
        answer:
          "Die Behörde kann sie verlangen, wenn Sie den Verlust des Briefs melden oder Ersatz beantragen (§ 5 StVG). Manche Behörden, etwa Berlin, verlangen sie bei einem verlorenen Brief immer. Wie und wo Sie die Erklärung abgeben, erfahren Sie bei Ihrer Zulassungsbehörde.",
      },
    ],
    relatedServices: ["ersatz-dokumente", "halterwechsel", "wiederzulassung"],
    relatedGuides: ["auto-anmelden-ohne-fahrzeugschein", "fahrzeugpapiere-sicherheitscodes", "halterwechsel-nach-autokauf", "auto-anmelden-unterlagen", "sicherheitscode-nicht-lesbar"],
    keywords: [
      "Auto zulassen ohne Fahrzeugbrief",
      "Fahrzeugbrief bei der Bank Zulassung",
      "Leasingbriefauskunft",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 6 Antrag auf Zulassung", href: `${FZV}/__6.html` },
      { label: "FZV, § 8 Zulassung nach Vorzulassung im Ausland", href: `${FZV}/__8.html` },
      { label: "FZV, § 14 Zulassungsbescheinigung Teil II", href: `${FZV}/__14.html` },
      { label: "FZV, § 15 Mitteilungspflichten bei Änderungen", href: `${FZV}/__15.html` },
      { label: "FZV, § 16 Außerbetriebsetzung, Wiederzulassung", href: `${FZV}/__16.html` },
      { label: "Straßenverkehrsgesetz (StVG), § 5 Verlust von Dokumenten und Kennzeichen", href: "https://www.gesetze-im-internet.de/stvg/__5.html" },
      { label: "Kraftfahrt-Bundesamt: FAQ Zentrales Fahrzeugregister", href: "https://www.kba.de/DE/Service/FAQs/ZentraleRegister/ZFZR/Functions/faq_table.html" },
      { label: "Service-Portal Berlin: Ersatz der Zulassungsbescheinigung Teil II", href: "https://service.berlin.de/dienstleistung/121584/" },
      { label: "Service-Portal Berlin: Leasingbriefauskunft", href: "https://service.berlin.de/dienstleistung/329048/" },
      { label: "Landeshauptstadt Stuttgart: Leasingbriefauskunft", href: "https://www.stuttgart.de/organigramm/leistungen/kraftfahrzeug-auskunft-fuer-die-zulassungsbescheinigung-teil-ii-leasingbriefauskunft-beantragen" },
    ],
  },

  {
    slug: "sicherheitscode-nicht-lesbar",
    title: "Sicherheitscode beschädigt oder nicht lesbar: Was tun?",
    description:
      "Sicherheitscode beim Freilegen beschädigt, unleserlich oder trotz Eingabe abgelehnt? Was jetzt für Fahrzeugschein, Fahrzeugbrief und Plaketten gilt.",
    summary:
      "Prüfen Sie zuerst, ob Sie Zeichen verwechselt oder Groß- und Kleinschreibung falsch eingegeben haben – im Fahrzeugschein und auf Plaketten kommen I, i, l, O und o nicht vor. Ist der Code wirklich unbrauchbar, ist das Dokument laut Bundesministerium für Verkehr ungültig; wenden Sie sich an Ihre Zulassungsbehörde und erledigen Sie den Vorgang in der Regel dort. Ist der Code einer Plakette sichtbar, darf das Auto nicht mehr fahren.",
    datePublished: "2026-11-30",
    dateModified: "2026-11-30",
    sections: [
      {
        heading: "Erst prüfen: Ist der Code wirklich unbrauchbar?",
        paragraphs: [
          "Nicht jeder abgelehnte Code ist kaputt. Bevor Sie von einem beschädigten Code ausgehen, lohnt ein zweiter Blick – die Fahrzeug-Zulassungsverordnung legt genau fest, wie die Codes aufgebaut sind:",
        ],
        list: [
          "Der Code der Zulassungsbescheinigung Teil I (Fahrzeugschein) hat sieben Zeichen, der Code einer Stempelplakette drei (Anlagen 5 und 6 FZV). In beiden sind Groß- und Kleinbuchstaben möglich, die Zeichen I, i, l, O und o kommen aber nicht vor – sieht ein Zeichen so aus, ist eher eine Ziffer wie 1 oder 0 gemeint.",
          "Der Code der Zulassungsbescheinigung Teil II (Fahrzeugbrief) hat zwölf Zeichen; das zwölfte ist eine Prüfziffer (Anlage 8 FZV). Auch hier zählt die Groß- und Kleinschreibung. Das Land Berlin rät, auf die Schreibweise zu achten, etwa auf großes I und kleines l, und den Code notfalls über den QR-Code zu scannen.",
          "Im i-Kfz-Portal können Sie fehlerhafte Angaben bis zu dreimal berichtigen; danach bricht das Portal den Antrag ab (§ 20 Abs. 4 FZV).",
        ],
        links: [{ href: "/ikfz-fehlermeldung/", label: "Andere i-Kfz-Meldungen nachschlagen: i-Kfz-Fehlermeldungen und ihre Bedeutung" }],
      },
      {
        heading: "Was ein beschädigter Code bedeutet",
        paragraphs: [
          "Die Sicherheitscodes liegen unter einer Abdeckung, die sich nur einmal und unumkehrbar entfernen lässt. Wird ein Code beim Freilegen beschädigt, ist das betroffene Dokument oder die Plakette nach Angaben des Bundesministeriums für Verkehr (BMV) ungültig; Ansprechpartner ist dann die zuständige Zulassungsbehörde. Was das im Einzelnen heißt, hängt davon ab, wo der Code sitzt:",
        ],
        table: {
          headers: ["Betroffen", "Folge", "Nächster Schritt"],
          rows: [
            [
              "Zulassungsbescheinigung Teil I (Fahrzeugschein)",
              "Dokument ist entwertet (BMV); der Online-Weg ist für diesen Vorgang versperrt",
              "Zulassungsbehörde kontaktieren und eine neue Bescheinigung beantragen",
            ],
            [
              "Zulassungsbescheinigung Teil II (Fahrzeugbrief)",
              "Dokument ist entwertet (BMV); bei Beschädigung ist eine neue ZB II auszustellen (§ 14 Abs. 6 FZV)",
              "neue ZB II bei der Behörde beantragen; die alte erhalten Sie entwertet zurück",
            ],
            [
              "Stempelplakette auf dem Kennzeichen",
              "ist der Code sichtbar, gilt das Schild als ungestempelt (§ 21 Abs. 3 FZV) – das Auto darf nicht mehr fahren",
              "Behörde kontaktieren; neue Plaketten gibt es dort, oft direkt vor Ort",
            ],
          ],
        },
      },
      {
        heading: "Plakette beschädigt: nicht mehr fahren",
        paragraphs: [
          "Bei der Stempelplakette ist die Folge am deutlichsten: Ein Kennzeichenschild, bei dessen Plakette der Sicherheitscode sichtbar ist, gilt als ungestempelt (§ 21 Abs. 3 FZV). Ohne gültige Stempelplakette darf das Fahrzeug nicht auf öffentlichen Straßen fahren (§ 12 Abs. 13 FZV). Das BMV formuliert es für die Online-Abmeldung genauso: Sind die Codes freigelegt, ist das Kennzeichen ungültig und das Fahrzeug darf nicht mehr am Straßenverkehr teilnehmen.",
          "Neue Plaketten bringt die Zulassungsbehörde an, wenn Sie ihr die Kennzeichenschilder vorlegen (§ 12 Abs. 3 FZV). Die Stadt Karlsruhe etwa ersetzt beschädigte Plaketten in den meisten Fällen direkt vor Ort; mitzubringen sind unter anderem Ausweis, Zulassungsbescheinigung Teil I und die bisherigen Kennzeichen. Wie die Fahrt dorthin geregelt ist, klären Sie vorher mit Ihrer Behörde.",
        ],
      },
      {
        heading: "Abmelden mit beschädigtem Code",
        paragraphs: [
          "Online abmelden können Sie nur, wenn Fahrzeugschein und Plaketten die Anforderungen der Verordnung erfüllen; die Codes ersetzen dabei die Vorlage der Dokumente (§ 24 FZV). Ist ein Code unbrauchbar, bleibt die Abmeldung bei der Zulassungsbehörde: Dort legen Sie die Zulassungsbescheinigung Teil I und die gestempelten Kennzeichenschilder vor (§ 16 Abs. 1 FZV). Eine dritte Person, die alle Unterlagen vorlegt, gilt dabei als bevollmächtigt.",
          "Wichtig: Ein abgebrochener Online-Versuch ist keine Abmeldung. Das Land Berlin weist darauf hin, dass das Fahrzeug im Fehlerfall nicht außer Betrieb gesetzt ist. Haben Sie die Plakettencodes schon freigelegt, darf das Auto trotzdem nicht mehr fahren – klären Sie den Fall deshalb zeitnah mit der Behörde.",
        ],
      },
      {
        heading: "Zulassen oder umschreiben mit beschädigtem Code",
        paragraphs: [
          "Für eine Online-Zulassung oder Umschreibung muss der Besitz der Zulassungsbescheinigungen über ihre Sicherheitscodes nachgewiesen werden (§ 26 Abs. 1 FZV). Ist einer der Codes unbrauchbar, führt der Weg über die Zulassungsbehörde vor Ort; ob ein Zulassungsdienst den Vorgang übernehmen kann, hängt davon ab, ob er Anträge auch am Schalter einreicht. Ist der Fahrzeugbrief beschädigt, stellt die Behörde einen neuen aus (§ 14 Abs. 6 FZV).",
          "Auch der digitale Fahrzeugschein in der i-Kfz-App hilft hier nicht weiter: Laut Kraftfahrt-Bundesamt ersetzt er die Papierform im Zulassungsprozess nicht, weil nur die Papier-ZB I den Sicherheitscode enthält.",
        ],
      },
      {
        heading: "Wie wir helfen können",
        paragraphs: [
          "Ob wir Ihren Vorgang trotz beschädigtem Code übernehmen können, hängt vom Vorgang und von der Behörde ab. Schicken Sie uns vor der Beauftragung ein Foto des betroffenen Feldes und beschreiben Sie, was passiert ist – wir sagen Ihnen, was in Ihrem Fall nötig ist, und nennen vorab einen verbindlichen Festpreis.",
          `Sind Codes und Papiere in Ordnung, kostet die Abmeldung bei uns ${P.abmeldung} inklusive amtlicher Gebühren, eine Zulassung oder Umschreibung ${P.zulassung} inklusive Gebühren und Versand. Ihre Fragen beantworten wir in unseren Servicezeiten (${SERVICEZEITEN}).`,
        ],
      },
    ],
    faq: [
      {
        question: "Ich habe den Sicherheitscode beim Freirubbeln beschädigt – was nun?",
        answer:
          "Prüfen Sie zuerst, ob sich der Code noch eindeutig lesen lässt. Ist er unbrauchbar, ist das Dokument laut BMV ungültig; wenden Sie sich an Ihre Zulassungsbehörde. Den Vorgang erledigen Sie dann in der Regel vor Ort bei der Behörde; ein beschädigter Fahrzeugbrief wird durch einen neuen ersetzt (§ 14 Abs. 6 FZV).",
      },
      {
        question: "Darf ich mit freigelegtem Plakettencode noch fahren?",
        answer:
          "Nein. Ein Kennzeichenschild, bei dessen Stempelplakette der Sicherheitscode sichtbar ist, gilt als ungestempelt (§ 21 Abs. 3 FZV). Ohne gültige Stempelplakette darf das Fahrzeug nicht auf öffentlichen Straßen fahren.",
      },
      {
        question: "Das Portal lehnt meinen Code ab, obwohl er lesbar ist – woran liegt das?",
        answer:
          "Oft an verwechselten Zeichen oder falscher Groß- und Kleinschreibung – sie zählt bei allen drei Codes. Im Fahrzeugschein und auf Plaketten kommen I, i, l, O und o nicht vor; im Fahrzeugbrief sind sie möglich. Prüfen Sie auch, ob Sie den Code des richtigen Dokuments eingeben. Nach der dritten erfolglosen Berichtigung bricht das Portal ab (§ 20 Abs. 4 FZV).",
      },
      {
        question: "Ist mein Auto abgemeldet, wenn die Online-Abmeldung abgebrochen ist?",
        answer:
          "Nein. Laut Land Berlin ist das Fahrzeug im Fehlerfall nicht außer Betrieb gesetzt. Sind die Plakettencodes bereits freigelegt, darf es trotzdem nicht mehr fahren. Die Abmeldung erledigen Sie dann bei der Zulassungsbehörde mit Fahrzeugschein und Kennzeichen (§ 16 Abs. 1 FZV).",
      },
    ],
    relatedServices: ["abmeldung", "ersatz-dokumente", "halterwechsel"],
    relatedGuides: ["fahrzeugpapiere-sicherheitscodes", "i-kfz-online-zulassung", "auto-zulassen-ohne-fahrzeugbrief"],
    keywords: [
      "Sicherheitscode beschädigt",
      "Sicherheitscode nicht lesbar",
      "Sicherheitscode Plakette beschädigt",
      "Sicherheitscode Fahrzeugschein kaputt",
      "Sicherheitscode freirubbeln beschädigt",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 21 Sicherheitscodes", href: `${FZV}/__21.html` },
      { label: "FZV, § 12 Ausgestaltung und Anbringung der Kennzeichen", href: `${FZV}/__12.html` },
      { label: "FZV, § 14 Zulassungsbescheinigung Teil II", href: `${FZV}/__14.html` },
      { label: "FZV, § 16 Außerbetriebsetzung, Wiederzulassung", href: `${FZV}/__16.html` },
      { label: "FZV, § 20 Antrag", href: `${FZV}/__20.html` },
      { label: "FZV, § 24 Antrag auf Außerbetriebsetzung", href: `${FZV}/__24.html` },
      { label: "FZV, § 26 Gemeinsame Regelungen für die Zulassung", href: `${FZV}/__26.html` },
      { label: "FZV, Anlage 5 (Stempelplakette)", href: `${FZV}/anlage_5.html` },
      { label: "FZV, Anlage 6 (Zulassungsbescheinigung Teil I)", href: `${FZV}/anlage_6.html` },
      { label: "FZV, Anlage 8 (Zulassungsbescheinigung Teil II)", href: `${FZV}/anlage_8.html` },
      { label: "Bundesministerium für Verkehr: Internetbasierte Fahrzeugzulassung (i-Kfz)", href: "https://www.bmv.de/SharedDocs/DE/Artikel/StV/Strassenverkehr/internetbasierte-fahrzeugzulassung.html" },
      { label: "Landesamt für Bürger- und Ordnungsangelegenheiten Berlin: FAQ Online-Zulassung", href: "https://www.berlin.de/labo/mobilitaet/kfz-zulassung/faq-online-zulassung-908665.php" },
      { label: "Stadt Karlsruhe: Kennzeichen oder Plaketten bei Beschädigung ersetzen", href: "https://web1.karlsruhe.de/service/Buergerdienste/leistung.php?id=6029037" },
      { label: "Kraftfahrt-Bundesamt: Digitaler Fahrzeugschein", href: "https://www.kba.de/DE/Themen/ZentraleRegister/iKfz_App/DFZ/dfz_node.html" },
    ],
  },

  {
    slug: "auto-anmelden-ohne-fahrzeugschein",
    title: "Auto anmelden ohne Fahrzeugschein: So geht es",
    description:
      "Fahrzeugschein (Zulassungsbescheinigung Teil I) verloren oder beim Kauf nicht dabei? Wann Sie Ersatz brauchen und welche Unterlagen nötig sind.",
    summary:
      "Ein gebrauchtes Auto können Sie ohne Fahrzeugschein (Zulassungsbescheinigung Teil I) in der Regel nicht einfach ummelden oder wieder zulassen: Zuerst muss der Verlust erklärt und Ersatz beantragt werden. Je nach Behörde gehört dazu eine Versicherung an Eides statt, bei Diebstahl eine Anzeige. Nur ein fabrikneues Auto hat noch keinen Fahrzeugschein – ihn stellt die Behörde bei der ersten Zulassung aus.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    sections: [
      {
        heading: "Wann Sie den Fahrzeugschein brauchen",
        paragraphs: [
          "Der Fahrzeugschein heißt offiziell Zulassungsbescheinigung Teil I (ZB I). Er gehört zum zugelassenen Auto und muss bei jeder Fahrt dabei sein (§ 13 Abs. 6 FZV). Nicht zu verwechseln ist er mit dem Fahrzeugbrief, der Zulassungsbescheinigung Teil II. Ob Sie ohne den Schein weiterkommen, hängt vom Vorgang ab:",
        ],
        table: {
          headers: ["Vorgang", "Fahrzeugschein nötig?"],
          rows: [
            ["Neuwagen erstmals zulassen", "nein, die Behörde stellt ihn bei der Zulassung aus"],
            ["Gebrauchtwagen auf sich umschreiben", "ja, Behörden wie Berlin und Hamburg verlangen Teil I und Teil II"],
            ["Abgemeldetes Auto wieder zulassen", "ja, Teil I ist vorzulegen (§ 16 Abs. 2 FZV); Hamburg nennt beim Halterwechsel als Alternative eine Abmeldebescheinigung"],
            ["Adresse ändern oder nach Umzug ummelden", "ja (§ 15 Abs. 1 und 4 FZV)"],
            ["Auto abmelden", "ja (§ 16 Abs. 1 FZV)"],
          ],
        },
      },
      {
        heading: "Fahrzeugschein verloren: So bekommen Sie Ersatz",
        paragraphs: [
          "Melden Sie den Verlust unverzüglich der Zulassungsbehörde und beantragen Sie dort ein Ersatzdokument. Anders als beim Fahrzeugbrief ist kein Aufgebot mit Wartefrist vorgesehen. In Hamburg und München erhalten Sie den neuen Schein laut Behörde direkt vor Ort, wenn alle Unterlagen vorliegen. Diese Unterlagen nennen die Behörden typischerweise:",
        ],
        list: [
          "Personalausweis oder Reisepass mit Meldebescheinigung",
          "Erklärung zum Verlust; je nach Behörde als Versicherung an Eides statt (§ 5 StVG)",
          "bei Diebstahl: Anzeige der Polizei",
          "Nachweis über die gültige Hauptuntersuchung, zum Beispiel der Prüfbericht",
          "Fahrzeugbrief (Teil II), wenn er bei Ihnen liegt; liegt er bei der Bank, verlangt etwa München eine schriftliche Bestätigung",
          "bei Vertretung: Vollmacht und Ausweise",
        ],
      },
      {
        heading: "Auto gekauft, aber der Fahrzeugschein fehlt",
        paragraphs: [
          "Fehlt der Schein schon bei der Übergabe, lassen Sie am besten den Verkäufer den Ersatz besorgen, bevor Sie zahlen. Der Grund ist praktisch: Wer das Dokument verloren hat, muss den Verlust erklären. In Hamburg kann eine Versicherung an Eides statt nur persönlich abgegeben werden, nicht in Vollmacht. München verlangt bei einer Vertretung die persönliche Verlusterklärung des Halters.",
          "Haben Sie das Auto schon, fragen Sie vor dem Termin bei Ihrer Zulassungsbehörde nach, welche Erklärung des bisherigen Halters sie braucht. Hilfreich sind Kaufvertrag, Fahrzeugbrief und der letzte HU-Bericht. Fehlen Schein und Brief, ist Vorsicht angebracht: Dann können Sie kaum prüfen, ob der Verkäufer über das Auto verfügen darf.",
        ],
      },
      {
        heading: "Warum der Online-Weg ohne Schein ausfällt",
        paragraphs: [
          "Auf dem Fahrzeugschein steht unter einem Rubbelfeld der Sicherheitscode, den das i-Kfz-Portal bei Umschreibung, Wiederzulassung und Abmeldung abfragt. Ohne Papier gibt es keinen Code. Ein Foto oder eine Kopie ersetzt das Original deshalb nicht. Zeigen Fotos aber alle Daten lesbar, helfen sie der Behörde, das Fahrzeug eindeutig zuzuordnen.",
          "Taucht der alte Schein nach der Ausstellung des Ersatzes wieder auf, geben Sie ihn unverzüglich bei der Zulassungsbehörde ab (§ 13 Abs. 7 FZV).",
        ],
      },
      {
        heading: "Wobei wir Sie unterstützen",
        paragraphs: [
          "KFZ-Zulassungsprofis bereitet die Erklärungen für den Ersatz vor und sagt Ihnen, was Ihre Behörde verlangt. Eine Versicherung an Eides statt müssen Sie je nach Behörde persönlich abgeben. Den Preis für den Ersatz nennen wir Ihnen vorab verbindlich, weil er vom Dokument und von der Behörde abhängt.",
          `Liegt der neue Fahrzeugschein vor, übernehmen wir die Umschreibung oder Wiederzulassung für ${P.zulassung} inklusive amtlicher Gebühren und Versand.`,
        ],
      },
    ],
    faq: [
      {
        question: "Kann ich ein Auto ohne Zulassungsbescheinigung Teil 1 anmelden?",
        answer:
          "Einen Neuwagen ja: Teil I entsteht erst mit der Zulassung. Bei einem Gebrauchtwagen brauchen Sie in der Regel zuerst Ersatz für den fehlenden Fahrzeugschein. Dazu wird der Verlust bei der Zulassungsbehörde erklärt.",
      },
      {
        question: "Wie lange dauert ein neuer Fahrzeugschein?",
        answer:
          "Das hängt von der Behörde ab. Hamburg und München stellen ihn laut eigener Auskunft beim Termin aus, wenn alles vorliegt. Berlin nennt einen Tag bei der Zulassungsbehörde und mindestens sieben Tage über ein Bürgeramt.",
      },
      {
        question: "Was kostet ein neuer Fahrzeugschein?",
        answer:
          "München nennt 12 €, Dortmund 11,70 € und Berlin 12,60 €, jeweils ohne mögliche Zusatzkosten. Hamburg gibt 10,20 bis 50 € an; für eine Versicherung an Eides statt können dort 30,70 € hinzukommen (Stand: Dezember 2026).",
      },
      {
        question: "Darf ich ohne Fahrzeugschein fahren?",
        answer:
          "Nein, der Fahrzeugschein muss bei der Fahrt dabei sein und bei Kontrollen vorgezeigt werden (§ 13 Abs. 6 FZV). Beantragen Sie den Ersatz deshalb sofort.",
      },
    ],
    relatedServices: ["ersatz-dokumente", "halterwechsel", "wiederzulassung"],
    relatedGuides: ["auto-zulassen-ohne-fahrzeugbrief", "fahrzeugpapiere-sicherheitscodes", "auto-anmelden-unterlagen", "auto-online-gekauft-dokumente"],
    keywords: [
      "Auto anmelden ohne Fahrzeugschein",
      "Auto anmelden ohne Zulassungsbescheinigung Teil 1",
      "Fahrzeugschein verloren",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 13 Zulassungsbescheinigung Teil I", href: `${FZV}/__13.html` },
      { label: "FZV, § 15 Mitteilungspflichten bei Änderungen", href: `${FZV}/__15.html` },
      { label: "FZV, § 16 Außerbetriebsetzung, Wiederzulassung", href: `${FZV}/__16.html` },
      { label: "Straßenverkehrsgesetz (StVG), § 5 Verlust von Dokumenten und Kennzeichen", href: "https://www.gesetze-im-internet.de/stvg/__5.html" },
      { label: "Service-Portal Berlin: Fahrzeugschein wegen Verlust oder Diebstahl ersetzen", href: "https://service.berlin.de/dienstleistung/121575/" },
      { label: "Hamburg: Fahrzeugschein ersetzen", href: "https://www.hamburg.de/service/info/11433401/n0/" },
      { label: "Hamburg: Ummeldung bei Halterwechsel", href: "https://www.hamburg.de/service/info/11433097/n0/" },
      { label: "Landeshauptstadt München: Verlust der Zulassungsbescheinigung Teil I", href: "https://stadt.muenchen.de/service/info/kfz-zulassungsstelle/1064277/" },
      { label: "Stadt Dortmund: Ersatz-Zulassungsbescheinigung Teil I", href: "https://www.dortmund.de/services/ausstellung-einer-ersatz-zulassungsbescheinigung-teil-i-fahrzeugschein.html" },
    ],
  },

  {
    slug: "auto-online-gekauft-dokumente",
    title: "Auto online kaufen: Welche Dokumente vorab zeigen lassen?",
    description:
      "Diese Dokumente sollten Sie sich beim Online-Autokauf vorab digital zeigen lassen, was Sie darauf prüfen und welche Papiere Sie im Original brauchen.",
    summary:
      "Lassen Sie sich vor dem Kauf Fotos von Fahrzeugschein, Fahrzeugbrief und letztem HU-Bericht schicken und vergleichen Sie Fahrzeug-Identifizierungsnummer, Halter und HU-Termin. Sicherheitscodes müssen dabei verdeckt bleiben. Fotos ersetzen keine Besichtigung: Zahlen Sie nicht vorab, schicken Sie dem Verkäufer keine Ausweiskopie und nehmen Sie bei der Übergabe alle Papiere im Original mit.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    sections: [
      {
        heading: "Diese Dokumente sollten Sie vorab sehen",
        paragraphs: [
          "Mit wenigen Fotos klären Sie vor der Anreise, ob Angebot und Papiere zusammenpassen und ob Sie das Auto danach ohne Umwege zulassen können:",
        ],
        table: {
          headers: ["Dokument", "Was Sie prüfen"],
          rows: [
            ["Fahrzeugschein (Zulassungsbescheinigung Teil I)", "Fahrzeug-Identifizierungsnummer (Feld E), Halter, Erstzulassung (Feld B), Termin der nächsten HU, Vermerk über eine Abmeldung"],
            ["Fahrzeugbrief (Zulassungsbescheinigung Teil II)", "dieselbe Fahrzeug-Identifizierungsnummer, eingetragener Halter; liegt der Brief bei einer Bank, muss die Ablösung vor dem Kauf geklärt sein"],
            ["Letzter HU-Bericht", "Datum, festgestellte Mängel, Kilometerstand"],
            ["Serviceheft oder Rechnungen", "ob der Kilometerstand über die Jahre plausibel ist"],
            ["Bei Importautos: Übereinstimmungsbescheinigung (CoC) und ausländische Papiere", "ob sie vollständig sind, denn davon hängt die Zulassung in Deutschland ab"],
            ["Entwurf des Kaufvertrags", "ob dort der Verkäufer steht, mit dem Sie verhandeln"],
          ],
        },
      },
      {
        heading: "Sicherheitscodes müssen verdeckt bleiben",
        paragraphs: [
          "Auf beiden Teilen der Zulassungsbescheinigung und auf den Plaketten der Kennzeichen gibt es verdeckte Sicherheitscodes für die Online-Zulassung. Der Verkäufer soll sie für Fotos nicht freilegen: Danach wird auf dem Fahrzeugschein der Hinweis „Dokument nicht mehr gültig“ sichtbar (§ 13 Abs. 1 FZV).",
          "Sehen Sie auf einem Foto ein bereits freigerubbeltes Feld, fragen Sie nach dem Grund. Bei einem online abgemeldeten Auto ist das normal, bei einem noch zugelassenen sollten Sie es vor dem Kauf klären.",
        ],
      },
      {
        heading: "Fotos schützen nicht vor Betrug",
        paragraphs: [
          "Bilder von Papieren lassen sich fälschen oder aus anderen Anzeigen kopieren. Die Polizei Berlin rät beim Autokauf im Internet unter anderem:",
        ],
        list: [
          "Nie vorab Geld überweisen, auch nicht an Treuhanddienste oder Transportfirmen.",
          "Dem Verkäufer keine Kopie der eigenen Ausweispapiere schicken.",
          "Auf einer Besichtigung bestehen.",
          "Bei Preisen weit unter Wert an ein Lockangebot denken.",
          "Sich bei der Besichtigung den Personalausweis des Verkäufers zeigen lassen und Bild und Person vergleichen.",
          "Sich nicht unter Zeitdruck setzen lassen.",
        ],
      },
      {
        heading: "Diese Papiere brauchen Sie bei der Übergabe im Original",
        paragraphs: [
          "Für die Umschreibung auf Sie reichen Fotos des Verkäufers nicht aus. Nehmen Sie bei der Übergabe mit:",
        ],
        list: [
          "Fahrzeugschein und Fahrzeugbrief",
          "letzter HU-Bericht",
          "unterschriebener Kaufvertrag mit Datum und Uhrzeit der Übergabe",
          "alle Schlüssel",
          "bei Importautos zusätzlich die Übereinstimmungsbescheinigung und die ausländischen Papiere",
        ],
      },
      {
        heading: "Nach dem Kauf: Auto auf sich zulassen",
        paragraphs: [
          "Als Käufer müssen Sie die Umschreibung unverzüglich beantragen (§ 15 Abs. 5 FZV). Dafür brauchen Sie zusätzlich Ihren Ausweis, eine eVB-Nummer Ihrer Versicherung und ein SEPA-Mandat für die Kfz-Steuer. Ist das Auto abgemeldet, dürfen Sie es nicht einfach nach Hause fahren – klären Sie Transport oder Kurzzeitkennzeichen vorher.",
          `KFZ-Zulassungsprofis übernimmt die Umschreibung für ${P.zulassung} inklusive amtlicher Gebühren und Versand. Handyfotos der Unterlagen genügen für den Start.`,
        ],
      },
    ],
    faq: [
      {
        question: "Welche Dokumente sollte ich mir beim Auto-Onlinekauf vorab digital schicken lassen?",
        answer:
          "Fahrzeugschein, Fahrzeugbrief und den letzten HU-Bericht, dazu möglichst Serviceheft oder Rechnungen und den Entwurf des Kaufvertrags. Bei Importautos kommen die Übereinstimmungsbescheinigung und die ausländischen Papiere hinzu. Die Sicherheitscodes müssen verdeckt bleiben.",
      },
      {
        question: "Kann ich das Auto nur mit Fotos der Papiere zulassen?",
        answer:
          "Fotos genügen, um die Unterlagen zu prüfen und einen Zulassungsdienst zu beauftragen. Für den Vorgang selbst müssen die Papiere vorhanden sein, am Schalter im Original und online mit ihren Sicherheitscodes. Kaufen Sie deshalb kein Auto, dessen Papiere der Verkäufer nicht übergeben kann.",
      },
      {
        question: "Soll ich dem Verkäufer meinen Ausweis schicken?",
        answer:
          "Nein. Die Polizei Berlin rät, dem Verkäufer niemals Personalpapiere in Kopie zu schicken. Bei der Übergabe können sich beide Seiten die Ausweise gegenseitig zeigen.",
      },
      {
        question: "Der Verkäufer steht nicht im Fahrzeugbrief. Ist das ein Problem?",
        answer:
          "Es muss keines sein, etwa beim Verkauf durch einen Händler oder für Angehörige. Lassen Sie sich aber zeigen, warum die Person verkaufen darf, zum Beispiel mit einer Vollmacht oder dem Ankaufsvertrag. Bleibt das offen, kaufen Sie nicht.",
      },
    ],
    relatedServices: ["halterwechsel", "kurzzeitkennzeichen", "neuzulassung"],
    relatedGuides: ["halterwechsel-nach-autokauf", "auto-anmelden-ohne-fahrzeugschein", "auto-zulassen-ohne-fahrzeugbrief", "fahrzeugpapiere-sicherheitscodes"],
    keywords: [
      "Auto online kaufen Dokumente",
      "Autokauf Internet Papiere prüfen",
      "Gebrauchtwagen Unterlagen vorab",
    ],
    sources: [
      { label: "Polizei Berlin: Autokauf – dem Betrug keine Chance", href: "https://www.berlin.de/polizei/aufgaben/praevention/betrug/artikel.156704.php" },
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 13 Zulassungsbescheinigung Teil I", href: `${FZV}/__13.html` },
      { label: "FZV, § 15 Mitteilungspflichten bei Änderungen", href: `${FZV}/__15.html` },
      { label: "Service-Portal Berlin: Kraftfahrzeug – Umschreibung beantragen", href: "https://service.berlin.de/dienstleistung/329036/" },
    ],
  },

  {
    slug: "auto-geschenkt-geerbt-ummelden",
    title: "Auto geschenkt bekommen oder geerbt: So ummelden",
    description:
      "Auto geschenkt bekommen oder geerbt? Welche Unterlagen Sie für die Umschreibung brauchen und wann die Behörde Erbschein oder Testament sehen will.",
    summary:
      "Ein geschenktes oder geerbtes Auto schreiben Sie wie nach einem Kauf auf sich um: mit Fahrzeugschein, Fahrzeugbrief, Ausweis, eVB-Nummer auf Ihren Namen, SEPA-Mandat und gültiger HU. Bei einer Schenkung hilft ein kurzer Schenkungsvertrag als Nachweis. Nach einem Todesfall kann die Behörde Erbschein oder Testament und die Sterbeurkunde verlangen, vor allem wenn Fahrzeugpapiere fehlen.",
    datePublished: "2026-12-29",
    dateModified: "2026-12-29",
    sections: [
      {
        heading: "Geschenkt oder geerbt: Was gleich ist und was nicht",
        paragraphs: [
          "Für die Zulassungsbehörde ist beides ein Halterwechsel. Wer das Auto übernimmt und nutzt, muss die Umschreibung unverzüglich beantragen; eine feste Tagesfrist nennt die Verordnung nicht (§ 15 Abs. 5 FZV). Zuständig ist die Behörde an Ihrem Wohnsitz. Unterschiede gibt es beim Nachweis:",
        ],
        table: {
          headers: ["", "Schenkung", "Erbfall"],
          rows: [
            ["Wer meldet den Wechsel?", "Beide: Sie beantragen die Umschreibung, der bisherige Halter meldet den Wechsel, solange Sie noch nicht umgeschrieben haben", "Die Erben, denn das Vermögen geht mit dem Tod auf sie über (§ 1922 BGB)"],
            ["Nachweis", "am besten ein schriftlicher Schenkungsvertrag", "je nach Behörde Erbschein oder Testament und Sterbeurkunde"],
            ["Mehrere Berechtigte", "in der Regel nicht", "Miterben sollten schriftlich zustimmen"],
          ],
        },
      },
      {
        heading: "Diese Unterlagen brauchen Sie in beiden Fällen",
        paragraphs: [
          "Die Zulassungsbehörden verlangen für die Umschreibung eines zugelassenen Autos üblicherweise:",
        ],
        list: [
          "Fahrzeugschein und Fahrzeugbrief (Zulassungsbescheinigung Teil I und II)",
          "Ihren Personalausweis oder Reisepass mit Meldebescheinigung",
          "eVB-Nummer Ihrer Kfz-Versicherung, ausgestellt auf Sie als neuen Halter",
          "SEPA-Mandat für die Kfz-Steuer",
          "Nachweis der gültigen Hauptuntersuchung, falls er nicht aus dem Fahrzeugschein hervorgeht",
          "die bisherigen Kennzeichen, wenn Sie neue möchten",
          "bei Vertretung eine Vollmacht",
        ],
      },
      {
        heading: "Auto geschenkt bekommen: Schenkungsvertrag aufsetzen",
        paragraphs: [
          "Ist das Auto übergeben, ist die Schenkung auch ohne Notar wirksam (§ 518 Abs. 2 BGB). Ein kurzer schriftlicher Vertrag ist trotzdem sinnvoll: Er belegt, seit wann das Auto Ihnen gehört, und hilft bei Rückfragen von Behörde oder Versicherung. Hinein gehören Namen und Anschriften, Fahrzeug-Identifizierungsnummer, Kennzeichen, Datum der Übergabe, die übergebenen Papiere und beide Unterschriften.",
          "Soll das Auto nur genutzt werden und Halter bleibt, wer es bisher war, ist keine Umschreibung nötig. Halter und Eigentümer können verschiedene Personen sein. Ob weitere Fahrer mitversichert sind, klären Sie mit der Versicherung. Bei wertvollen Fahrzeugen kann eine Schenkung außerdem steuerlich eine Rolle spielen; dazu berät ein Steuerberater.",
        ],
      },
      {
        heading: "Auto geerbt: Wann Erbschein oder Testament gefragt ist",
        paragraphs: [
          "Eine bundesweit einheitliche Liste für den Erbfall gibt es nicht. Drei Beispiele zeigen, worauf es Behörden ankommt:",
        ],
        table: {
          headers: ["Behörde", "Was sie im Todesfall nennt"],
          rows: [
            ["Hamburg", "Fehlen beide Fahrzeugpapiere, ist eine Verfügungsberechtigung nötig, zum Beispiel Erbschein, Kaufvertrag oder Schenkungsvertrag"],
            ["Kreis Mettmann", "Beim Ersatz des Fahrzeugbriefs: Testament oder Erbschein, Sterbeurkunde und gegebenenfalls eine Erklärung der übrigen Erben"],
            ["München", "Beim Ersatz des Fahrzeugbriefs: Erbschein"],
          ],
        },
      },
      {
        heading: "Nach einem Todesfall: Schritt für Schritt",
        paragraphs: [
          "Niemand muss das am ersten Tag erledigen. Wenn Sie so weit sind, hilft diese Reihenfolge:",
        ],
        list: [
          "Fahrzeugschein, Fahrzeugbrief und Schlüssel zusammensuchen.",
          "Die Kfz-Versicherung über den Todesfall informieren und fragen, wer das Auto bis zur Umschreibung fahren darf.",
          "Mit allen Erben klären, wer das Auto übernimmt oder ob es verkauft oder abgemeldet wird, und das schriftlich festhalten.",
          "Bei der Zulassungsbehörde nachfragen, ob sie Erbschein, Testament oder Sterbeurkunde sehen möchte.",
          "eVB-Nummer auf den neuen Halter anfordern und die Umschreibung beantragen.",
        ],
      },
      {
        heading: "Auto erst einmal abmelden",
        paragraphs: [
          "Soll das Auto nicht weiter gefahren werden, können Sie es abmelden. Dafür genügen Fahrzeugschein und Kennzeichen; wer alle Unterlagen vorlegt, gilt als vom Halter bevollmächtigt (§ 16 Abs. 1 FZV). Mit der Abmeldung endet laut Zoll die Kfz-Steuerpflicht. Stimmen Sie sich vorher mit den übrigen Erben ab: Ein abgemeldetes Auto darf nicht mehr auf öffentlichen Straßen fahren oder parken.",
        ],
      },
      {
        heading: "Umschreibung abgeben",
        paragraphs: [
          `KFZ-Zulassungsprofis übernimmt die Umschreibung für ${P.zulassung} inklusive amtlicher Gebühren und Versand, eine Abmeldung für ${P.abmeldung}. Schreiben Sie uns bei einem Erbfall vor der Beauftragung kurz, welche Papiere vorhanden sind. Wir sagen Ihnen dann, was Ihre Behörde zusätzlich braucht.`,
        ],
      },
    ],
    faq: [
      {
        question: "Auto geschenkt bekommen: Muss ich es ummelden?",
        answer:
          "Ja, wenn Sie der neue Halter sind. Die Umschreibung müssen Sie unverzüglich beantragen (§ 15 Abs. 5 FZV). Bleibt der bisherige Halter eingetragen und nutzen Sie das Auto nur mit, ist keine Umschreibung nötig.",
      },
      {
        question: "Brauche ich für ein geerbtes Auto einen Erbschein?",
        answer:
          "Nicht in jedem Fall. Das hängt von der Behörde und davon ab, ob Fahrzeugschein und Fahrzeugbrief vorliegen. Der Kreis Mettmann akzeptiert beim Ersatz des Fahrzeugbriefs zum Beispiel auch ein Testament, München verlangt dort einen Erbschein. Fragen Sie nach, bevor Sie einen Erbschein nur für das Auto beantragen.",
      },
      {
        question: "Kann ich das Kennzeichen des Schenkers oder Verstorbenen behalten?",
        answer:
          "Ja, solange das Auto noch zugelassen ist. Das bisherige Kennzeichen können Sie beim Halterwechsel weiterführen, auch wenn Sie in einem anderen Zulassungsbezirk wohnen (§ 15 Abs. 5 FZV).",
      },
      {
        question: "Muss ein Schenkungsvertrag zum Notar?",
        answer:
          "Für das bloße Versprechen einer Schenkung schreibt das Gesetz eine notarielle Beurkundung vor. Ist das Auto bereits übergeben, ist dieser Formmangel geheilt (§ 518 BGB). Ein einfacher schriftlicher Vertrag dient dann als Nachweis.",
      },
    ],
    relatedServices: ["halterwechsel", "abmeldung", "ersatz-dokumente"],
    relatedGuides: ["halterwechsel-nach-autokauf", "auto-zulassen-ohne-fahrzeugbrief", "evb-nummer", "kennzeichen-mitnehmen"],
    keywords: [
      "Auto geschenkt bekommen ummelden",
      "Auto geerbt umschreiben",
      "Auto ummelden Erbschein",
    ],
    sources: [
      { label: "Fahrzeug-Zulassungsverordnung (FZV), § 15 Mitteilungspflichten bei Änderungen", href: `${FZV}/__15.html` },
      { label: "FZV, § 16 Außerbetriebsetzung, Wiederzulassung", href: `${FZV}/__16.html` },
      { label: "Bürgerliches Gesetzbuch (BGB), § 1922 Gesamtrechtsnachfolge", href: "https://www.gesetze-im-internet.de/bgb/__1922.html" },
      { label: "BGB, § 518 Form des Schenkungsversprechens", href: "https://www.gesetze-im-internet.de/bgb/__518.html" },
      { label: "Hamburg: Ummeldung bei Halterwechsel", href: "https://www.hamburg.de/service/info/11433097/n0/" },
      { label: "Kreis Mettmann: Zulassungsbescheinigung Teil II", href: "https://www.kreis-mettmann.de/Kreisverwaltung/Dienstleistungen/Zulassungsbescheinigung-II-Fahrzeugbrief.php?ModID=10&FID=2023.70.1" },
      { label: "Landeshauptstadt München: Ersatz der Zulassungsbescheinigung Teil II", href: "https://stadt.muenchen.de/service/info/beantragung-oder-abholung-einer-neuen-zulassungsbescheinigung-teil-ii-nach-verlust-oder-diebstahl/1064280/" },
      { label: "Zoll: Beginn und Ende der Kfz-Steuerpflicht", href: "https://www.zoll.de/DE/Privatpersonen/Kraftfahrzeugsteuer/Beginn-und-Ende-der-Steuerpflicht/beginn-und-ende-der-steuerpflicht_node.html" },
    ],
  },
];

/* ── Artikel aus dem SEO Center (inhalte/ratgeber.json) ──
   Das SEO Center (seo.kfz-zulassungsprofis.de) schreibt dort nur Artikel hinein, die Sezer freigegeben und
   veröffentlicht hat. Beim Bauen prüft die Website sie mit denselben Regeln wie das Center
   (inhalte/ratgeber-regeln.mjs). Ein Verstoß bricht den Build ab, dann geht nichts online. */
function centerGuides(): Guide[] {
  const liste: unknown = centerDatei;
  if (!Array.isArray(liste)) throw new Error("inhalte/ratgeber.json muss eine Liste sein.");
  const fest = festeGuides.map((g) => g.slug);
  const bekannt = {
    leistungen: services.map((s) => s.slug),
    ratgeber: [...fest, ...liste.map((e) => (e as { slug?: string })?.slug ?? "")],
    vergeben: fest,
  };
  const fehler: string[] = [];
  const gesehen = new Set<string>();
  for (const e of liste) {
    const slug = (e as { slug?: string })?.slug ?? "?";
    if (gesehen.has(slug)) fehler.push(`${slug}: kommt doppelt vor`);
    gesehen.add(slug);
    for (const p of pruefeRatgeber(e, bekannt)) fehler.push(`${slug}: ${p}`);
  }
  if (fehler.length) throw new Error(`inhalte/ratgeber.json hat Fehler:\n- ${fehler.join("\n- ")}`);
  return liste.map((e) => {
    /* suchbegriff und quelle braucht nur das Center; die kurze Antwort erscheint oben im Artikel */
    const g = { ...(e as Guide & { antwort?: string; suchbegriff?: string; quelle?: string }) };
    const summary = g.antwort;
    delete g.antwort;
    delete g.suchbegriff;
    delete g.quelle;
    return { ...g, summary };
  });
}

export const guides: Guide[] = [...festeGuides, ...centerGuides()];

export const sortedGuides = guides;

export function getGuide(slug: string): Guide | undefined {
  return guides.find((g) => g.slug === slug);
}
