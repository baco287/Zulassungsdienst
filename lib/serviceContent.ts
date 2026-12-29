import { P, euro, euroRange, officialFees, plateCosts, wunschkennzeichenHinweis } from "./pricing";
import { ZEIT } from "@/lib/betrieb";
import { STRIPE_ENABLED } from "@/lib/payment";
/**
 * Vertiefende Inhalte für die Leistungs-Detailseiten (SEO/GEO).
 *
 * Getrennt vom Leistungskatalog (lib/services.ts), damit der Katalog schlank
 * bleibt. Schlüssel = Service-Slug. Jede Leistung erhält:
 *  - sections: ausführliche Inhaltsabschnitte (H2 + Absätze/Liste)
 *  - faq: leistungsspezifische Fragen (werden als FAQPage-JSON-LD ausgegeben)
 *  - related: verwandte Leistungen (interne Verlinkung)
 *  - guides: passende Ratgeber-Artikel (lib/ratgeber.ts)
 *  - keywords: ergänzende Meta-Keywords für die Seite
 */

export interface ContentSection {
  heading: string;
  paragraphs: string[];
  /** Optionale Aufzählung, wird nach den Absätzen gerendert. */
  list?: string[];
  /**
   * Optionale Tabelle (z. B. Gebührenübersicht), wird nach der Liste gerendert.
   * `rowLinks` verlinkt optional die erste Zelle jeder Zeile (gleiche Reihenfolge wie `rows`).
   */
  table?: { headers: string[]; rows: string[][]; rowLinks?: (string | null)[] };
  /** Optionale interne Weiterlesen-Links, werden nach der Tabelle gerendert. */
  links?: { href: string; label: string }[];
  /** Optionales Anleitungsbild, wird nach der Tabelle gerendert. */
  image?: { src: string; alt: string; caption?: string };
  /** Zeigt am Ende des Abschnitts die Erkennungshilfe für Fahrzeugschein und Fahrzeugbrief. */
  papiere?: boolean;
}

export interface QA {
  question: string;
  answer: string;
}

export interface ServiceContent {
  sections: ContentSection[];
  faq: QA[];
  related: string[];
  guides: string[];
  keywords: string[];
  /** Optionaler hervorgehobener Verweis, z. B. auf eine Landingpage. */
  ctaLink?: { href: string; label: string; text: string };
  /**
   * Optionaler Kasten „per WhatsApp beauftragen“ mit Schritten und Button,
   * der WhatsApp mit vorausgefüllter Nachricht öffnet.
   */
  whatsapp?: {
    heading: string;
    paragraphs: string[];
    steps: string[];
    /** Vorausgefüllte Nachricht im Chat. */
    message: string;
    buttonLabel: string;
  };
}

export const serviceContent: Record<string, ServiceContent> = {
  neuzulassung: {
    sections: [
      {
        heading: "Neuzulassung online – ohne Termin und Behördengang",
        paragraphs: [
          "Ein fabrikneues Fahrzeug oder ein Import ohne deutsche Papiere muss vor der ersten Fahrt zugelassen werden. Der klassische Weg führt über einen Termin bei der Zulassungsstelle – mit Wartezeiten von teils mehreren Wochen. Als Zulassungsdienst übernehmen wir den kompletten Vorgang für Sie: Sie senden uns Fotos oder Scans Ihrer Unterlagen, wir prüfen alles auf Vollständigkeit, reichen den Antrag bei der zuständigen Behörde ein und lassen Ihre Kennzeichen prägen.",
          `Am Ende erhalten Sie Zulassungsbescheinigung Teil I, gestempelte Kennzeichen und Ihre restlichen Unterlagen per versichertem Versand – oder auf Wunsch direkt ins Autohaus. Ihr Fahrzeug ist damit in der Regel innerhalb von ${ZEIT.zulassungDativ} angemeldet, ohne dass Sie eine Behörde betreten müssen.`,
        ],
      },
      {
        heading: "Für wen lohnt sich der Zulassungsservice?",
        paragraphs: [
          "Besonders profitieren Käuferinnen und Käufer von Neuwagen und EU-Importen, Berufstätige ohne Zeit für Behördentermine sowie Autohäuser, die die Zulassung als Service für ihre Kundschaft anbieten möchten. Auch wenn die Online-Zulassung der Behörden (i-Kfz) für Sie nicht infrage kommt – etwa weil Sie keinen Personalausweis mit aktivierter Online-Funktion besitzen oder das Fahrzeug importiert wurde – ist der Zulassungsdienst ein bequemer Weg zum Kennzeichen.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet eine Neuzulassung über KFZ-Zulassungsprofis?",
        answer:
          `Die Neuzulassung kostet bei uns ${P.zulassung} – amtliche Gebühren und der versicherte Versand sind bereits enthalten. Die beiden Kennzeichenschilder berechnen wir mit ${P.kennzeichen} pro Paar zusätzlich. Es kommen keine versteckten Kosten hinzu.`,
      },
      {
        question: "Wie lange dauert eine Neuzulassung?",
        answer:
          `In der Regel ${ZEIT.zulassung} ab vollständigen Unterlagen, zuzüglich Versand. Bei Eilbedarf sprechen Sie uns an: Eilige Vorgänge reichen wir vorrangig ein, über die Dauer entscheidet die Behörde.`,
      },
      {
        question: "Brauche ich für die Neuzulassung einen Termin bei der Zulassungsstelle?",
        answer:
          "Nein. Wir führen den Vorgang mit Ihrer Vollmacht bei der Behörde durch. Sie müssen weder einen Termin buchen noch persönlich erscheinen.",
      },
      {
        question: "Kann ich ein importiertes Fahrzeug ohne deutsche Papiere zulassen lassen?",
        answer:
          "Ja. Für EU-Importe genügt in der Regel das CoC-Papier (Certificate of Conformity). Bei Importen aus Nicht-EU-Ländern klären wir vorab, welche Nachweise (z. B. Vollgutachten nach § 21 StVZO) die Behörde verlangt.",
      },
    ],
    related: ["halterwechsel", "wunschkennzeichen", "gewerbekunden"],
    guides: ["auto-anmelden-unterlagen", "fahrzeugpapiere-sicherheitscodes", "was-kostet-eine-kfz-zulassung", "evb-nummer"],
    keywords: [
      "Neuzulassung online",
      "Auto anmelden ohne Termin",
      "Neuwagen zulassen lassen",
      "Kfz-Zulassungsdienst",
    ],
  },

  ummeldung: {
    sections: [
      {
        heading: "Auto ummelden nach Umzug – digital erledigt",
        paragraphs: [
          "Nach einem Umzug muss die neue Anschrift in den Fahrzeugpapieren eingetragen werden – bei einem Wechsel des Zulassungsbezirks sprechen Behörden von einer Ummeldung. Wer das aufschiebt, riskiert ein Verwarnungsgeld und Probleme mit Versicherung und Behördenpost. Wir nehmen Ihnen den kompletten Vorgang ab: Unterlagen digital einreichen, Vollmacht erteilen, fertig.",
          "Ihr bisheriges Kennzeichen können Sie dank bundesweiter Kennzeichenmitnahme in den meisten Fällen behalten. Möchten Sie lieber ein Kennzeichen Ihres neuen Zulassungsbezirks – gern auch als Wunschkennzeichen –, organisieren wir Prägung und Zuteilung gleich mit.",
        ],
      },
      {
        heading: "Ummeldung, Adressänderung oder Halterwechsel?",
        paragraphs: [
          "Die Begriffe werden oft verwechselt: Bei der Ummeldung ziehen Sie in einen anderen Zulassungsbezirk, das Fahrzeug bleibt auf Sie zugelassen. Ziehen Sie innerhalb desselben Bezirks um, genügt eine Adressänderung. Wechselt das Fahrzeug den Besitzer, ist es ein Halterwechsel (Umschreibung). Sie müssen das nicht selbst entscheiden – wir prüfen anhand Ihrer Angaben, welcher Vorgang der richtige ist.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet das Ummelden eines Autos?",
        answer:
          `Bei KFZ-Zulassungsprofis kostet die Ummeldung ${P.zulassung} inklusive amtlicher Gebühren und versichertem Versand. Werden neue Kennzeichen gewünscht, kommen ${P.kennzeichen} pro Paar für die Schilder dazu – bei Kennzeichenmitnahme entfällt das.`,
      },
      {
        question: "Wie lange habe ich nach dem Umzug Zeit, mein Auto umzumelden?",
        answer:
          "Die Fahrzeug-Zulassungsverordnung verlangt die Ummeldung „unverzüglich“. In der Praxis sollten Sie sie innerhalb weniger Wochen erledigen – sonst drohen Verwarnungsgelder und im Schadenfall Ärger mit der Versicherung.",
      },
      {
        question: "Kann ich mein altes Kennzeichen nach dem Umzug behalten?",
        answer:
          "Ja. Seit 2015 gilt die bundesweite Kennzeichenmitnahme: Beim Umzug in einen anderen Zulassungsbezirk dürfen Sie Ihr Kennzeichen behalten. Wir tragen die neue Adresse ein, die Schilder bleiben unverändert.",
      },
      {
        question: "Muss ich meine Kfz-Versicherung über den Umzug informieren?",
        answer:
          "Ja, die Versicherung benötigt Ihre neue Adresse; je nach Regionalklasse kann sich der Beitrag ändern. Für die Ummeldung selbst brauchen wir nur dann eine neue eVB-Nummer, wenn Sie gleichzeitig den Versicherer wechseln.",
      },
    ],
    related: ["adressaenderung", "halterwechsel", "wunschkennzeichen"],
    guides: ["auto-ummelden-nach-umzug", "kennzeichen-mitnehmen", "was-kostet-eine-kfz-zulassung"],
    keywords: [
      "Auto ummelden online",
      "Kfz ummelden nach Umzug",
      "Ummeldung ohne Termin",
      "Kennzeichen mitnehmen",
    ],
  },

  abmeldung: {
    sections: [
      {
        heading: `Auto abmelden – meist ${ZEIT.abmeldung}`,
        paragraphs: [
          `Die Abmeldung (amtlich: Außerbetriebsetzung) ist der schnellste Zulassungsvorgang – und der einzige, der komplett ohne Versand auskommt. Sie legen die verdeckten Sicherheitscodes auf Ihrer Zulassungsbescheinigung Teil I und auf den Stempelplaketten Ihrer Kennzeichen frei, fotografieren beides und senden es uns. Wir setzen das Fahrzeug digital außer Betrieb und Sie erhalten die Abmeldebestätigung per E-Mail – in der Regel ${ZEIT.abmeldung}.`,
          "Wichtig: Ab der Abmeldung darf das Fahrzeug nicht mehr im öffentlichen Raum bewegt oder abgestellt werden. Steuer und Versicherung enden automatisch – die Behörde informiert Zoll und Versicherer.",
        ],
      },
      {
        heading: "Auto online abmelden: drei Wege im Vergleich",
        paragraphs: [
          "Ein Auto können Sie auf drei Wegen abmelden: selbst im Online-Portal Ihrer Zulassungsbehörde (i-Kfz), am Schalter der Zulassungsstelle oder über einen Zulassungsdienst wie uns. Für die Online-Abmeldung brauchen Sie in beiden Fällen weder eine eID noch die AusweisApp – nur die Sicherheitscodes auf Fahrzeugschein und Kennzeichen.",
          "Ehrlich gesagt: Wenn Sie mit dem Portal Ihrer Behörde zurechtkommen, ist die Selbst-Abmeldung der günstigste Weg. Unser Service lohnt sich, wenn Sie sich nicht durch das Portal klicken möchten, eine Fehlermeldung bekommen oder die Bestätigung einfach per E-Mail haben wollen.",
        ],
        table: {
          headers: ["Weg", "Voraussetzungen", "Aufwand", "Kosten"],
          rows: [
            [
              "Selbst online (i-Kfz-Portal)",
              "Sicherheitscodes auf Fahrzeugschein (ab 2015) und beiden Kennzeichen",
              "Portal der Behörde selbst ausfüllen",
              `${euroRange(officialFees.deregistrationOnline)} amtliche Gebühr`,
            ],
            [
              "Am Schalter der Zulassungsstelle",
              "Fahrzeugschein und beide Kennzeichen im Original, je nach Behörde mit Termin",
              "Termin, Anfahrt, Wartezeit",
              `${euroRange(officialFees.deregistrationCounter)} amtliche Gebühr`,
            ],
            [
              "Über KFZ-Zulassungsprofis",
              "Fotos der Sicherheitscodes auf Fahrzeugschein (ab 2015) und beiden Kennzeichen",
              `Fotos senden, Bestätigung meist ${ZEIT.abmeldung} per E-Mail`,
              `${P.abmeldung} inkl. amtlicher Gebühr`,
            ],
          ],
        },
        links: [
          { href: "/auto-abmelden-ohne-eid/", label: "Auto abmelden ohne eID – alle Wege im Detail" },
        ],
      },
      {
        heading: "Was braucht man zum Auto abmelden?",
        paragraphs: [
          "Für die Online-Abmeldung genügen zwei Dinge: die Zulassungsbescheinigung Teil I (Fahrzeugschein) und die beiden Kennzeichen – jeweils mit freigelegtem Sicherheitscode. Das Fahrzeug selbst, den Fahrzeugbrief (Teil II) und eine eVB-Nummer brauchen Sie für die Abmeldung nicht.",
          "Wurde Ihr Fahrzeugschein vor 2015 ausgestellt, trägt er noch keinen Sicherheitscode. Dann ist keine Online-Abmeldung möglich – weder selbst noch über uns – und die Abmeldung läuft über den Schalter der Zulassungsstelle.",
        ],
        list: [
          "Zulassungsbescheinigung Teil I (Fahrzeugschein) mit freigelegtem Sicherheitscode",
          "Beide Kennzeichen mit freigelegten Sicherheitscodes der Stempelplaketten",
          "Bei Verschrottung: Verwertungsnachweis des zertifizierten Demontagebetriebs",
        ],
      },
      {
        heading: "Schritt für Schritt: So melden Sie Ihr Auto online ab",
        paragraphs: [
          "Legen Sie die Codes erst frei, wenn das Fahrzeug wirklich abgemeldet werden soll – mit freigelegtem Code ist die Zulassung entwertet.",
        ],
        list: [
          "Sicherheitscode auf dem Fahrzeugschein freilegen (Siegel vorsichtig abziehen)",
          "Sicherheitscodes der Stempelplaketten auf beiden Kennzeichen freilegen",
          "Fahrzeugschein und beide Plaketten gut lesbar fotografieren",
          "Fotos über den Online-Auftrag oder per WhatsApp an uns senden",
          `Abmeldebestätigung per E-Mail erhalten – meist ${ZEIT.abmeldung}`,
        ],
      },
      {
        heading: "Typische Anlässe für eine Abmeldung",
        paragraphs: [
          "Ein Fahrzeug wird abgemeldet, wenn es verkauft, verschrottet, gestohlen, längere Zeit nicht genutzt oder ins Ausland überführt wird. Beim Verkauf empfehlen wir, das Fahrzeug vor der Übergabe abzumelden oder die Umschreibung durch den Käufer vertraglich abzusichern – so vermeiden Sie, für fremde Knöllchen oder Steuer aufzukommen. Bei der Verschrottung verlangt die Behörde den Verwertungsnachweis eines zertifizierten Demontagebetriebs.",
        ],
      },
      {
        heading: "Wichtig nach der Abmeldung",
        paragraphs: [
          "Ein abgemeldetes Fahrzeug darf im öffentlichen Verkehrsraum weder gefahren noch geparkt werden – es muss auf privatem Grund stehen. Die entstempelten Kennzeichen können Sie entsorgen, sofern Sie sie nicht für eine Wiederzulassung reservieren lassen. Beim Verkauf gilt: Händigen Sie dem Käufer die Abmeldebestätigung aus und vermerken Sie die Abmeldung im Kaufvertrag.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet es, ein Auto abzumelden?",
        answer:
          `Die amtliche Gebühr liegt online bei ${euroRange(officialFees.deregistrationOnline)} und am Schalter bei ${euroRange(officialFees.deregistrationCounter)}, je nach Behörde. Bei KFZ-Zulassungsprofis kostet die Abmeldung ${P.abmeldung} inklusive amtlicher Gebühren. Da keine Kennzeichen versendet werden müssen, fallen keine Versandkosten an.`,
      },
      {
        question: "Kann ich mein Auto online abmelden, ohne eID oder AusweisApp?",
        answer:
          "Ja. Für die Abmeldung (Außerbetriebsetzung) ist keine Identifizierung per eID nötig – weder im i-Kfz-Portal der Behörde noch über uns. Entscheidend sind die Sicherheitscodes auf dem Fahrzeugschein und den Kennzeichen.",
      },
      {
        question: "Was braucht man zum Auto abmelden?",
        answer:
          "Den Fahrzeugschein (Zulassungsbescheinigung Teil I) und beide Kennzeichen, jeweils mit freigelegtem Sicherheitscode. Bei Verschrottung zusätzlich den Verwertungsnachweis. Fahrzeugbrief und eVB-Nummer sind für die Abmeldung nicht nötig.",
      },
      {
        question: "Was sind die Sicherheitscodes und wo finde ich sie?",
        answer:
          "Seit 2015 tragen die Zulassungsbescheinigung Teil I und die Stempelplaketten der Kennzeichen verdeckte Sicherheitscodes. Sie legen die Codes frei, indem Sie das Sichtfeld auf dem Fahrzeugschein und die Folie der Plaketten abrubbeln bzw. abziehen. Achtung: Mit freigelegtem Code ist die Zulassung entwertet – erst freilegen, wenn die Abmeldung wirklich erfolgen soll.",
      },
      {
        question: "Bekomme ich zu viel gezahlte Kfz-Steuer und Versicherung zurück?",
        answer:
          "Ja. Das Hauptzollamt erstattet die Kfz-Steuer anteilig ab dem Tag der Abmeldung automatisch. Ihre Versicherung rechnet den Beitrag ebenfalls tagesgenau ab – dafür wird sie von der Zulassungsbehörde direkt informiert.",
      },
      {
        question: "Kann ich ein Auto abmelden, das nicht auf mich zugelassen ist?",
        answer:
          "Ja, die Außerbetriebsetzung kann auch ein Dritter veranlassen, wenn Fahrzeugschein und Kennzeichen mit Sicherheitscodes vorliegen. Als Käufer eines Fahrzeugs können Sie es also abmelden, ohne dass der Vorbesitzer mitwirken muss.",
      },
      {
        question: "Kann ich mein Auto per WhatsApp abmelden?",
        answer:
          `Ja. Schicken Sie uns Fotos der freigelegten Sicherheitscodes von Fahrzeugschein und beiden Kennzeichen per WhatsApp und bestätigen Sie den Festpreis von ${P.abmeldung} im Chat. Eine Vollmacht ist für die Abmeldung nicht nötig. Die Abmeldebestätigung erhalten Sie per E-Mail – meist ${ZEIT.abmeldung}, ${ZEIT.abmeldungBedingung}.`,
      },
      {
        question: "Kann ich ein Auto ohne Kennzeichen abmelden?",
        answer:
          "Ja, etwa nach Diebstahl der Schilder. Ohne die Codes der Stempelplaketten ist aber keine Online-Abmeldung möglich: Die Zulassungsstelle verlangt dann zusätzlich eine Verlusterklärung bzw. die polizeiliche Diebstahlsanzeige.",
      },
      {
        question: "Wie lange bleibt mein Kennzeichen nach der Abmeldung reserviert?",
        answer:
          "Auf Wunsch reserviert die Zulassungsstelle Ihr Kennzeichen in der Regel bis zu 12 Monate für eine Wiederzulassung. Sagen Sie uns einfach Bescheid, wenn Sie das möchten.",
      },
    ],
    related: ["wiederzulassung", "halterwechsel", "ersatz-dokumente"],
    guides: ["auto-verkauft-abmelden", "fahrzeugpapiere-sicherheitscodes", "was-kostet-eine-kfz-zulassung"],
    whatsapp: {
      heading: "Auto per WhatsApp abmelden",
      paragraphs: [
        `Kein Formular, kein Konto: Sie können Ihr Auto auch einfach per WhatsApp abmelden. Fotos der Sicherheitscodes in den Chat schicken, Festpreis von ${P.abmeldung} bestätigen – die Abmeldebestätigung kommt per E-Mail, meist ${ZEIT.abmeldung}, ${ZEIT.abmeldungBedingung}.`,
      ],
      steps: [
        "Sicherheitscodes auf dem Fahrzeugschein und beiden Kennzeichen freilegen",
        "Gut lesbare Fotos per WhatsApp an uns senden",
        "Festpreis im Chat bestätigen – eine Vollmacht ist für die Abmeldung nicht nötig",
        "Abmeldebestätigung per E-Mail erhalten",
      ],
      message: "Hallo KFZ-Zulassungsprofis, ich möchte mein Auto abmelden.",
      buttonLabel: "Auto per WhatsApp abmelden",
    },
    keywords: [
      "Auto abmelden",
      "Auto online abmelden",
      "Auto abmelden online",
      "Auto abmelden per WhatsApp",
      "Auto abmelden ohne eID",
      "Auto abmelden Kosten",
      "Was braucht man zum Auto abmelden",
      "Kfz Außerbetriebsetzung",
    ],
  },

  wiederzulassung: {
    sections: [
      {
        heading: "Stillgelegtes Fahrzeug wieder anmelden",
        paragraphs: [
          "Ein abgemeldetes Fahrzeug kann bis zu sieben Jahre lang wieder zugelassen werden – danach wird es endgültig aus dem Register gelöscht und der Aufwand steigt erheblich. Für die Wiederzulassung prüfen wir zunächst, was die Behörde in Ihrem Fall verlangt: Neben den Fahrzeugpapieren sind das eine gültige Hauptuntersuchung (HU), eine eVB-Nummer und ein SEPA-Mandat für die Kfz-Steuer.",
          "Ist die HU während der Stilllegung abgelaufen, muss das Fahrzeug vor der Zulassung zur Prüfung – für die Fahrt zur HU-Prüfstelle gibt es bei der Zulassungsstelle ein Kurzzeitkennzeichen. Nach der Zulassung erhalten Sie neue (oder auf Wunsch Ihre bisherigen, reservierten) Kennzeichen und die aktualisierten Papiere per versichertem Versand.",
        ],
      },
    ],
    faq: [
      {
        question: "Wie lange kann ein abgemeldetes Auto wieder zugelassen werden?",
        answer:
          "Bis zu 7 Jahre nach der Außerbetriebsetzung ist eine Wiederzulassung ohne neue Begutachtung möglich, sofern die Fahrzeugdaten im Register erhalten sind. Danach wird das Fahrzeug endgültig gelöscht und benötigt ein Vollgutachten.",
      },
      {
        question: "Brauche ich für die Wiederzulassung eine neue HU?",
        answer:
          "Nur wenn die letzte Hauptuntersuchung abgelaufen ist. Ist die HU noch gültig, genügt der Nachweis. Für die Fahrt zur HU-Prüfstelle brauchen Sie ein Kurzzeitkennzeichen von der Zulassungsstelle.",
      },
      {
        question: "Kann ich mein altes Kennzeichen bei der Wiederzulassung zurückbekommen?",
        answer:
          "Wenn das Kennzeichen bei der Abmeldung für Sie reserviert wurde (in der Regel bis zu 12 Monate), können Sie es wieder erhalten. Andernfalls teilen wir Ihnen ein neues Kennzeichen zu – gern auch ein Wunschkennzeichen.",
      },
    ],
    related: ["abmeldung", "kurzzeitkennzeichen", "wunschkennzeichen"],
    guides: ["auto-anmelden-unterlagen", "evb-nummer"],
    keywords: [
      "Wiederzulassung Auto",
      "abgemeldetes Auto wieder anmelden",
      "Fahrzeug wieder zulassen",
    ],
  },

  halterwechsel: {
    sections: [
      {
        heading: "Gebrauchtwagen umschreiben – schnell und rechtssicher",
        paragraphs: [
          `Nach dem Kauf eines Gebrauchtwagens muss das Fahrzeug auf den neuen Halter umgeschrieben werden – erst dann sind Sie auch amtlich als Halter eingetragen. Bis dahin läuft das Fahrzeug auf den Verkäufer, was für beide Seiten Risiken birgt: Der Verkäufer haftet für Steuer und Verstöße, der Käufer fährt mit fremder Zulassung. Wir erledigen die Umschreibung deshalb bevorzugt taggenau: Unterlagen digital einreichen, Vollmacht erteilen, und in ${ZEIT.zulassungDativ} ist das Fahrzeug auf Sie zugelassen.`,
          "Ist das Fahrzeug noch angemeldet, kann das bisherige Kennzeichen bundesweit übernommen werden – auch über Bezirksgrenzen hinweg. Alternativ organisieren wir neue Kennzeichen oder Ihr Wunschkennzeichen gleich mit.",
        ],
      },
      {
        heading: "Abgemeldetes oder angemeldetes Fahrzeug gekauft?",
        paragraphs: [
          "Beides ist kein Problem. Bei einem abgemeldeten Fahrzeug handelt es sich technisch um eine Wiederzulassung mit Halterwechsel – hier ist zusätzlich eine gültige HU nachzuweisen. Bei einem noch angemeldeten Fahrzeug übernehmen wir die klassische Umschreibung inklusive Information an Versicherung und Behörde. In beiden Fällen gilt unser Komplettpreis.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet die Umschreibung eines Gebrauchtwagens?",
        answer:
          `Bei KFZ-Zulassungsprofis kostet der Halterwechsel ${P.zulassung} – amtliche Gebühren und versicherter Versand inklusive. Werden neue Kennzeichenschilder benötigt, kommen ${P.kennzeichen} pro Paar dazu; übernehmen Sie das bisherige Kennzeichen, entfällt dieser Posten.`,
      },
      {
        question: "Welche Unterlagen brauche ich für den Halterwechsel?",
        answer:
          "Zulassungsbescheinigung Teil I und II, Kaufvertrag, eVB-Nummer Ihrer Versicherung, Nachweis der gültigen HU, Ausweiskopie und ein SEPA-Mandat für die Kfz-Steuer. Die Vollmacht stellen wir Ihnen digital bereit.",
      },
      {
        question: "Wie schnell muss ein gekauftes Auto umgemeldet werden?",
        answer:
          "Unverzüglich – also ohne schuldhaftes Zögern. Fahren dürfen Sie mit gültiger Zulassung und Versicherungsschutz zwar sofort, die Umschreibung sollte aber innerhalb weniger Tage erfolgen. Viele Kaufverträge setzen dafür ausdrücklich eine Frist.",
      },
      {
        question: "Kann das Kennzeichen des Vorbesitzers übernommen werden?",
        answer:
          "Ja. Seit 2019 ist die Kennzeichenmitnahme auch beim Halterwechsel bundesweit möglich, sofern das Fahrzeug noch zugelassen ist. Das spart neue Schilder und Umbau.",
      },
    ],
    related: ["neuzulassung", "wunschkennzeichen", "abmeldung"],
    guides: ["halterwechsel-nach-autokauf", "auto-anmelden-unterlagen", "kennzeichen-mitnehmen"],
    keywords: [
      "Auto umschreiben lassen",
      "Halterwechsel online",
      "Gebrauchtwagen ummelden",
      "Umschreibung Kfz",
    ],
  },

  adressaenderung: {
    sections: [
      {
        heading: "Neue Adresse in den Fahrzeugpapieren",
        paragraphs: [
          "Ziehen Sie innerhalb desselben Zulassungsbezirks um, bleibt Ihr Kennzeichen unverändert – nur die Anschrift in der Zulassungsbescheinigung Teil I muss aktualisiert werden. Diese Pflicht wird oft unterschätzt: Eine veraltete Adresse kann bei Kontrollen ein Verwarnungsgeld kosten und führt dazu, dass Behördenpost (z. B. zur HU-Erinnerung oder bei Rückrufen) ins Leere läuft.",
          "Wir erledigen die Adressänderung vollständig digital: Sie senden uns Fahrzeugschein und einen Nachweis der neuen Adresse, wir kümmern uns um den Behördeneintrag und senden Ihnen die aktualisierte Zulassungsbescheinigung per Post zu.",
        ],
      },
    ],
    faq: [
      {
        question: "Muss ich mein Auto ummelden, wenn ich innerhalb der Stadt umziehe?",
        answer:
          "Beim Umzug innerhalb desselben Zulassungsbezirks genügt die Adressänderung in der Zulassungsbescheinigung Teil I – das Kennzeichen bleibt bestehen. Erst beim Wechsel in einen anderen Bezirk ist eine vollständige Ummeldung nötig.",
      },
      {
        question: "Was passiert, wenn ich die Adressänderung versäume?",
        answer:
          "Die Änderungspflicht ergibt sich aus der Fahrzeug-Zulassungsverordnung; bei Kontrollen droht ein Verwarnungsgeld. Außerdem erreichen Sie wichtige Schreiben der Behörde nicht mehr zuverlässig.",
      },
      {
        question: "Welche Unterlagen brauche ich für die Adressänderung?",
        answer:
          "Nur die Zulassungsbescheinigung Teil I sowie Ihren Personalausweis mit neuer Adresse oder eine Meldebescheinigung. Den Rest übernehmen wir.",
      },
      {
        question: "Was kostet die Adressänderung?",
        answer:
          `${P.adressaenderung} als Komplettpreis inkl. MwSt. – amtliche Gebühren und der Versand der aktualisierten Zulassungsbescheinigung sind enthalten. Damit ist die reine Adressänderung günstiger als eine vollständige Ummeldung (${P.zulassung}), weil keine neuen Kennzeichen anfallen.`,
      },
    ],
    related: ["ummeldung", "halterwechsel"],
    guides: ["auto-ummelden-nach-umzug"],
    keywords: ["Adressänderung Fahrzeugschein", "Adresse ändern Kfz", "Umzug Auto melden"],
  },

  kurzzeitkennzeichen: {
    sections: [
      {
        heading: "Kurzzeitkennzeichen: das 5-Tage-Kennzeichen für Probe- und Überführungsfahrten",
        paragraphs: [
          "Mit einem Kurzzeitkennzeichen (auch 5-Tage-Kennzeichen oder Überführungskennzeichen genannt) dürfen Sie ein nicht zugelassenes Fahrzeug für Probefahrten und Überführungsfahrten bewegen – etwa nach dem Kauf vom Verkäufer nach Hause oder zur Zulassung. Erlaubt sind dabei auch notwendige Fahrten zum Tanken, zur Wäsche und zur Reparatur oder Wartung (§ 42 Abs. 1 FZV).",
          "Erkennbar ist es am gelben Feld am rechten Rand mit dem Ablaufdatum. Es gilt höchstens bis zum Ende des fünften Tages nach der Zuteilung und nur für das eine Fahrzeug, für das es ausgegeben wurde. Ein Auto, das noch zugelassen ist, braucht kein Kurzzeitkennzeichen: Es fährt mit seinen eigenen Kennzeichen.",
        ],
      },
      {
        heading: "Kurzzeitkennzeichen beantragen: so geht's",
        paragraphs: [
          "Das Kurzzeitkennzeichen gibt es nicht im i-Kfz-Portal, sondern bei der Zulassungsstelle. Zuständig ist die Zulassungsstelle an Ihrem Wohnort oder die, in deren Bezirk das Fahrzeug steht (§ 42 Abs. 2 FZV). Einige Behörden bieten dafür Online-Formulare oder feste Termine an, bundesweit einheitlich ist das nicht.",
        ],
        list: [
          "Versicherung abschließen: Beim Kfz-Versicherer eine eVB-Nummer speziell für ein Kurzzeitkennzeichen anfordern – das geht bei vielen Versicherern online in wenigen Minuten.",
          "Unterlagen bereitlegen: Ausweis, eVB-Nummer, Fahrzeugdaten mit Fahrzeug-Identifizierungsnummer (FIN) und – falls vorhanden – HU-Nachweis.",
          "Zulassungsstelle wählen: Wohnort oder Standort des Fahrzeugs. Termin oder Online-Antrag je nach Behörde.",
          "Kennzeichen zuteilen lassen und Schilder prägen: Mit der Zuteilung bekommen Sie den Fahrzeugschein für Kurzzeitkennzeichen; die Schilder macht ein Schildermacher.",
          "Losfahren: Schilder anbringen (sie müssen nicht fest verschraubt sein) und den Fahrzeugschein bei jeder Fahrt mitführen.",
        ],
        links: [
          { href: "/zulassungsstelle/", label: "Zulassungsstelle in Ihrer Nähe finden" },
          { href: "/ratgeber/evb-nummer/", label: "eVB-Nummer: wo Sie sie bekommen" },
        ],
      },
      {
        heading: "Welche Unterlagen braucht man für ein Kurzzeitkennzeichen?",
        paragraphs: [
          "Die genaue Liste legt jede Zulassungsstelle selbst fest. Diese Unterlagen werden fast überall verlangt:",
        ],
        list: [
          "Personalausweis oder Reisepass mit Meldebescheinigung",
          "eVB-Nummer für Kurzzeitkennzeichen",
          "Zulassungsbescheinigung Teil I und/oder Teil II oder CoC-Papier des Fahrzeugs (für FIN und Fahrzeugdaten)",
          "Nachweis über eine gültige Hauptuntersuchung (HU), sonst nur Fahrt zur Prüfstelle möglich",
          "Bei Firmen: Gewerbeanmeldung oder Handelsregisterauszug",
          "Wenn jemand anderes hingeht: schriftliche Vollmacht und Ausweis(kopie) des Antragstellers",
        ],
        links: [
          { href: "/vorlagen/vollmacht-zulassung/", label: "Vollmacht für die Zulassungsstelle – Muster zum Ausdrucken" },
        ],
      },
      {
        heading: "Was kostet ein Kurzzeitkennzeichen?",
        paragraphs: [
          `Die amtliche Gebühr ist bundesweit gleich: ${euro(officialFees.shortTermPlate[0])} (10,20 € für die Zuteilung und 3,20 € für die Erfassung im Fahrzeugregister). Teurer sind Versicherung und Schilder – die Versicherung für fünf Tage unterscheidet sich je nach Versicherer, Fahrzeug und Alter des Fahrers deutlich, ein Preisvergleich lohnt sich.`,
        ],
        table: {
          headers: ["Kostenpunkt", "Hinweis", "Betrag"],
          rows: [
            ["Amtliche Gebühr", "GebOSt Nr. 221.4 und 124, bundesweit einheitlich", euro(officialFees.shortTermPlate[0])],
            ["Kennzeichenschilder (Paar)", "beim Schildermacher, marktüblich", euroRange(plateCosts)],
            ["Versicherung (eVB) für 5 Tage", "Angebote vergleichen", "je nach Versicherer"],
          ],
        },
      },
      {
        heading: "Kurzzeitkennzeichen ohne TÜV: welche Fahrten erlaubt sind",
        paragraphs: [
          "Ein Kurzzeitkennzeichen bekommen Sie auch, wenn die Hauptuntersuchung abgelaufen ist. Die erlaubten Fahrten sind dann aber stark eingeschränkt (§ 42 Abs. 7 FZV):",
        ],
        list: [
          "Erlaubt ist nur die Fahrt zu einer HU-Prüfstelle im Bezirk der für den Fahrzeugstandort zuständigen Zulassungsstelle oder in einem angrenzenden Bezirk – und zurück zum Standort.",
          "Besteht das Fahrzeug die HU nicht, dürfen Sie direkt zur Reparatur der festgestellten Mängel in eine Werkstatt im gleichen oder einem angrenzenden Bezirk fahren.",
          "Das gilt nicht, wenn das Fahrzeug bei der HU als verkehrsunsicher eingestuft wurde.",
          "Eine Überführung quer durch Deutschland ist ohne gültige HU nicht erlaubt.",
        ],
        links: [
          { href: "/ratgeber/auto-anmelden-ohne-tuev/", label: "Auto anmelden ohne TÜV – was geht und was nicht" },
        ],
      },
      {
        heading: "Kurzzeitkennzeichen, rotes Kennzeichen oder Ausfuhrkennzeichen?",
        paragraphs: [
          "Die drei Sonderkennzeichen werden oft verwechselt. Für Privatleute ist fast immer das Kurzzeitkennzeichen die richtige Wahl.",
        ],
        table: {
          headers: ["Kennzeichen", "Für wen", "Gültigkeit", "Typischer Einsatz"],
          rows: [
            ["Kurzzeitkennzeichen", "jeder", "bis zum 5. Tag nach Zuteilung, ein Fahrzeug", "Überführung nach dem Kauf, Probefahrt, Fahrt zur HU"],
            ["Rotes Kennzeichen", "Autohandel, Werkstätten, Hersteller", "dauerhaft, wechselnde Fahrzeuge", "regelmäßige Probe-, Prüfungs- und Überführungsfahrten"],
            ["Ausfuhrkennzeichen", "jeder, bei Export", "mehrere Tage bis ein Jahr", "Fahrzeug dauerhaft ins Ausland bringen"],
          ],
        },
      },
      {
        heading: "Wobei wir Ihnen helfen",
        paragraphs: [
          "Kurzzeitkennzeichen werden nicht über die digitale Schnittstelle vergeben, die wir für Zulassung und Abmeldung nutzen. Ob wir das Kennzeichen bei Ihrer Zulassungsstelle für Sie beantragen können, hängt deshalb von der Behörde ab. Schreiben Sie uns kurz, wo das Fahrzeug steht – wir sagen Ihnen dann Weg und Preis, bevor Kosten entstehen.",
          `Die eigentliche Zulassung nach der Überführung erledigen wir ohne Behördengang: Umschreibung nach dem Kauf oder Wiederzulassung für ${P.zulassung} inklusive amtlicher Gebühren.`,
        ],
        links: [
          { href: "/leistungen/halterwechsel/", label: "Auto nach dem Kauf umschreiben" },
          { href: "/leistungen/wiederzulassung/", label: "Abgemeldetes Auto wieder zulassen" },
        ],
      },
    ],
    faq: [
      {
        question: "Wie lange ist ein Kurzzeitkennzeichen gültig?",
        answer:
          "Höchstens bis zum Ende des fünften Tages nach der Zuteilung. Das Ablaufdatum steht im gelben Feld auf dem Schild. Danach darf das Fahrzeug damit nicht mehr gefahren werden – eine Verlängerung gibt es nicht, nur ein neues Kurzzeitkennzeichen.",
      },
      {
        question: "Was kostet ein Kurzzeitkennzeichen?",
        answer: `Die amtliche Gebühr beträgt ${euro(officialFees.shortTermPlate[0])}. Dazu kommen die Schilder (marktüblich ${euroRange(plateCosts)}) und die Versicherung für fünf Tage, deren Preis je nach Versicherer stark schwankt.`,
      },
      {
        question: "Kann ich ein Kurzzeitkennzeichen online beantragen?",
        answer:
          "Nicht über das bundesweite i-Kfz-Portal. Manche Zulassungsstellen haben eigene Online-Formulare, bei denen Sie das Kennzeichen vorab beantragen und dann nur noch abholen. Ob Ihre Behörde das anbietet, steht auf ihrer Website.",
      },
      {
        question: "Bekomme ich ein Kurzzeitkennzeichen ohne TÜV?",
        answer:
          "Ja, aber dann dürfen Sie nur zur HU-Prüfstelle im Bezirk des Fahrzeugstandorts oder einem angrenzenden Bezirk und zurück fahren – nach nicht bestandener HU zusätzlich direkt in eine Werkstatt zur Reparatur. Eine Überführung über weite Strecken ist ohne gültige HU nicht erlaubt.",
      },
      {
        question: "Brauche ich für ein Kurzzeitkennzeichen eine Versicherung?",
        answer:
          "Ja. Sie brauchen eine eVB-Nummer, die ausdrücklich für ein Kurzzeitkennzeichen ausgestellt ist. Eine normale eVB für eine reguläre Zulassung reicht nicht. Viele Versicherer stellen sie kurzfristig online aus.",
      },
      {
        question: "Wo beantrage ich das Kurzzeitkennzeichen – am Wohnort oder am Standort des Autos?",
        answer:
          "Sie haben die Wahl: bei der Zulassungsstelle Ihres Wohnorts oder bei der, in deren Bezirk das Fahrzeug steht. Kaufen Sie ein Auto weit entfernt, kann die Zulassungsstelle am Standort praktischer sein.",
      },
      {
        question: "Kann ich das Kurzzeitkennzeichen für mehrere Autos nutzen?",
        answer:
          "Nein. Seit 2015 ist das Kurzzeitkennzeichen an ein Fahrzeug gebunden und darf nur an dem Auto verwendet werden, für das es zugeteilt wurde. Für wechselnde Fahrzeuge gibt es für Händler und Werkstätten das rote Kennzeichen.",
      },
      {
        question: "Kann jemand anderes das Kurzzeitkennzeichen für mich holen?",
        answer:
          "In der Regel ja, mit schriftlicher Vollmacht und Ihrem Ausweis bzw. einer Kopie davon. Welche Nachweise genau verlangt werden, legt die Zulassungsstelle fest.",
      },
      {
        question: "Muss ich das Kurzzeitkennzeichen abmelden?",
        answer:
          "Nein. Es verliert mit dem Ablaufdatum automatisch seine Gültigkeit. Die Schilder dürfen danach nicht mehr verwendet werden.",
      },
      {
        question: "Darf ich mit dem Kurzzeitkennzeichen ins Ausland fahren?",
        answer:
          "Im Ausland wird das deutsche Kurzzeitkennzeichen nicht überall anerkannt. Prüfen Sie das vor der Fahrt für jedes Land auf der Strecke. Soll das Fahrzeug dauerhaft ins Ausland, ist meist das Ausfuhrkennzeichen die richtige Lösung.",
      },
    ],
    related: ["halterwechsel", "wiederzulassung", "neuzulassung"],
    guides: ["auto-anmelden-ohne-tuev", "evb-nummer", "halterwechsel-nach-autokauf"],
    keywords: [
      "Kurzzeitkennzeichen beantragen",
      "Kurzzeitkennzeichen Kosten",
      "Kurzzeitkennzeichen ohne TÜV",
      "Kurzzeitkennzeichen Unterlagen",
      "Überführungskennzeichen",
      "5-Tage-Kennzeichen",
    ],
  },

  saisonkennzeichen: {
    sections: [
      {
        heading: "Nur fahren, wenn die Saison läuft – Steuer und Beitrag sparen",
        paragraphs: [
          "Mit einem Saisonkennzeichen ist Ihr Fahrzeug automatisch nur in einem festen Zeitraum zwischen 2 und 11 Monaten zugelassen – klassisch etwa April bis Oktober für Motorrad, Cabrio oder Wohnmobil. Kfz-Steuer und Versicherung zahlen Sie nur für den Saisonzeitraum, und das jährliche An- und Abmelden entfällt komplett.",
          "Der Saisonzeitraum steht rechts auf dem Kennzeichen (z. B. „04/10“). Außerhalb der Saison darf das Fahrzeug nicht im öffentlichen Raum gefahren oder geparkt werden – eine private Garage oder ein Stellplatz ist Voraussetzung. Wir richten das Saisonkennzeichen direkt im Rahmen Ihrer Zulassung ein.",
        ],
      },
    ],
    faq: [
      {
        question: "Welche Zeiträume sind beim Saisonkennzeichen möglich?",
        answer:
          "Frei wählbar zwischen 2 und 11 vollen Monaten, z. B. März bis November. Der Zeitraum gilt jedes Jahr automatisch – ohne erneute Behördengänge.",
      },
      {
        question: "Was kostet ein Saisonkennzeichen?",
        answer:
          "Das Saisonkennzeichen ist ein Zusatz zur jeweiligen Zulassung (z. B. Neuzulassung oder Umschreibung). Den Aufpreis nennen wir Ihnen vorab in der verbindlichen Festpreis-Bestätigung.",
      },
      {
        question: "Wo darf mein Fahrzeug außerhalb der Saison stehen?",
        answer:
          "Nur auf privatem Grund – Garage, Carport oder privater Stellplatz. Im öffentlichen Verkehrsraum abgestellte Fahrzeuge außerhalb der Saison gelten als unzulässig geparkt und können kostenpflichtig entfernt werden.",
      },
    ],
    related: ["neuzulassung", "wiederzulassung", "wunschkennzeichen"],
    guides: ["was-kostet-eine-kfz-zulassung"],
    keywords: ["Saisonkennzeichen beantragen", "Saisonkennzeichen Zeitraum", "Motorrad Saisonkennzeichen"],
  },

  wunschkennzeichen: {
    sections: [
      {
        heading: "Ihr Kennzeichen, Ihre Kombination",
        paragraphs: [
          "Initialen, Geburtsjahr oder das Kürzel des Lieblingsvereins: Ein Wunschkennzeichen macht das Fahrzeug persönlich – und ist günstiger, als viele denken. Wir prüfen die Verfügbarkeit Ihrer Wunschkombination bei der zuständigen Zulassungsstelle, reservieren sie und übernehmen Prägung und Zuteilung im Rahmen Ihrer Zulassung.",
          "Tipp: Nennen Sie uns zwei bis drei Alternativen. Beliebte Kombinationen sind schnell vergriffen, und mit Ausweichoptionen verlieren wir keine Zeit im Zulassungsprozess.",
        ],
      },
    ],
    faq: [
      {
        question: "Was kostet ein Wunschkennzeichen?",
        answer:
          `Bei uns ${P.wunschkennzeichen} als Zusatz zu jeder Zulassung – Verfügbarkeitsprüfung, Reservierung und Zuteilung inklusive der amtlichen Gebühr. ${wunschkennzeichenHinweis} Geprägte Schilder liefern wir auf Wunsch für ${P.kennzeichen} pro Paar mit.`,
      },
      {
        question: "Wie lange bleibt ein Wunschkennzeichen reserviert?",
        answer:
          "Das legt jede Zulassungsbehörde selbst fest – von 14 Tagen (Hamburg) bis rund sechs Monaten (Köln). Da wir die Reservierung direkt mit Ihrer Zulassung verbinden, spielt die Frist für Sie praktisch keine Rolle.",
      },
      {
        question: "Welche Kombinationen sind nicht erlaubt?",
        answer:
          "Kombinationen mit verbotenen Kürzeln (z. B. NS-Bezüge wie HJ, SS, NSDAP) vergeben die Behörden nicht. Auch die Länge ist begrenzt: maximal 8 Zeichen inklusive Unterscheidungszeichen des Bezirks.",
      },
    ],
    ctaLink: {
      href: "/wunschkennzeichen-generator/",
      label: "Wunschkennzeichen finden",
      text: "Noch keine Idee für Ihre Kombination? Unser KI-Kennzeichenassistent schlägt nach Initialen, Zahl oder Datum zulässige Kombinationen für Ihren Bezirk vor und zeigt sie als Kennzeichen – kostenlos und ohne Anmeldung.",
    },
    related: ["neuzulassung", "halterwechsel", "ummeldung"],
    guides: ["wunschkennzeichen-reservieren", "kennzeichen-mitnehmen", "was-kostet-eine-kfz-zulassung"],
    keywords: ["Wunschkennzeichen reservieren", "Wunschkennzeichen Kosten", "Kennzeichen prägen lassen"],
  },

  "ersatz-dokumente": {
    sections: [
      {
        heading: "Fahrzeugschein, Fahrzeugbrief oder Kennzeichen verloren?",
        paragraphs: [
          "Der Verlust von Zulassungsdokumenten ist mit besonderen Formalitäten verbunden: Für die Zulassungsbescheinigung Teil II (Fahrzeugbrief) verlangt die Behörde eine Versicherung an Eides statt, teils mit Aufgebotsverfahren; bei gestohlenen Kennzeichen ist eine polizeiliche Anzeige nötig. Genau hier nehmen wir Ihnen die Arbeit ab: Wir bereiten alle Erklärungen vor, stimmen den Ablauf mit der Behörde ab und beantragen Ersatzdokumente bzw. neue Kennzeichen.",
          "Nach Diebstahl von Kennzeichen erhalten Sie eine neue Kombination – die alte wird zur Fahndung ausgeschrieben. So sind Sie geschützt, falls die gestohlenen Schilder missbraucht werden.",
        ],
      },
    ],
    faq: [
      {
        question: "Was tun, wenn der Fahrzeugbrief (ZB II) verloren ist?",
        answer:
          `Für den Ersatz der Zulassungsbescheinigung Teil II ist eine Versicherung an Eides statt zum Verbleib des Dokuments erforderlich. Wir bereiten die Erklärung vor und beantragen das Ersatzdokument – je nach Behörde dauert das ${ZEIT.ersatzDokumente}. Beim Fahrzeugbrief muss zuerst das Aufgebot ablaufen – laut Kraftfahrt-Bundesamt 14 Tage nach der Veröffentlichung.`,
      },
      {
        question: "Meine Kennzeichen wurden gestohlen – darf ich noch fahren?",
        answer:
          "Nein, ohne gestempelte Kennzeichen darf das Fahrzeug nicht im öffentlichen Verkehr bewegt werden. Erstatten Sie Anzeige bei der Polizei; mit der Anzeige beantragen wir umgehend neue Kennzeichen für Sie.",
      },
      {
        question: "Was kostet der Ersatz verlorener Dokumente?",
        answer:
          "Das hängt vom Dokument ab: Der Ersatz des Fahrzeugscheins ist deutlich günstiger als der des Fahrzeugbriefs mit eidesstattlicher Versicherung. Wir nennen Ihnen vorab einen verbindlichen Festpreis für Ihren Fall.",
      },
    ],
    related: ["abmeldung", "wiederzulassung"],
    guides: ["auto-anmelden-ohne-fahrzeugschein", "auto-zulassen-ohne-fahrzeugbrief", "auto-anmelden-unterlagen"],
    keywords: ["Fahrzeugbrief verloren", "Fahrzeugschein verloren", "Kennzeichen gestohlen was tun"],
  },

  privatkunden: {
    sections: [
      {
        heading: "Ihr persönlicher Zulassungsservice",
        paragraphs: [
          "Behördengänge kosten Zeit, Nerven und oft einen halben Urlaubstag. Bei KFZ-Zulassungsprofis reichen Sie alles bequem digital ein – per Formular oder WhatsApp – und haben eine feste Ansprechperson, die Ihren Auftrag von der ersten Prüfung bis zur Zustellung begleitet. Keine Warteschleife, kein Ticketsystem: Sie schreiben einfach der Person, die Ihren Fall kennt.",
          STRIPE_ENABLED
            ? "Alle Leistungen gelten deutschlandweit zum transparenten Komplettpreis. Den Festpreis sehen Sie, bevor Sie bestellen, und bezahlen ihn direkt im Online-Formular. Für Leistungen ohne festen Preis erhalten Sie vorab eine verbindliche Festpreis-Bestätigung."
            : "Alle Leistungen gelten deutschlandweit zum transparenten Komplettpreis. Vor Beauftragung erhalten Sie immer eine verbindliche Festpreis-Bestätigung – Überraschungen ausgeschlossen.",
        ],
      },
    ],
    faq: [
      {
        question: "Wie reiche ich meine Unterlagen ein?",
        answer:
          "Ganz einfach per Online-Formular oder WhatsApp: Fotos oder Scans genügen für den Start. Originale benötigen wir nur, wenn die Behörde sie ausdrücklich verlangt – das sagen wir Ihnen rechtzeitig.",
      },
      {
        question: "Ist der Service in ganz Deutschland verfügbar?",
        answer:
          "Ja, digitale Zulassungsvorgänge wickeln wir bei jeder deutschen Zulassungsbehörde ab. Den persönlichen Abhol- und Bringservice bieten wir zusätzlich regional an.",
      },
      {
        question: "Woher weiß ich, welcher Vorgang der richtige für mich ist?",
        answer:
          "Das müssen Sie nicht selbst entscheiden. Beschreiben Sie uns kurz Ihre Situation – wir prüfen, ob z. B. eine Ummeldung, Umschreibung oder Adressänderung nötig ist, und bestätigen den Preis, bevor Sie beauftragen.",
      },
    ],
    related: ["neuzulassung", "halterwechsel", "abhol-bringservice"],
    guides: ["auto-anmelden-unterlagen", "was-kostet-eine-kfz-zulassung", "i-kfz-online-zulassung"],
    keywords: ["Zulassungsservice privat", "Kfz-Zulassung Hilfe", "Auto anmelden lassen"],
  },

  gewerbekunden: {
    sections: [
      {
        heading: "Zulassungen im Volumen – planbar und zuverlässig",
        paragraphs: [
          "Für Autohäuser, Gebrauchtwagenhändler, Leasinggesellschaften und Fuhrparkbetreiber ist die Zulassung ein täglicher Kostenfaktor. Wir bieten feste Staffelkonditionen, Sammelabwicklung mehrerer Fahrzeuge und auf Wunsch die tägliche Abholung Ihrer Zulassungsunterlagen. Ihre Vorgänge laufen über eine Rahmenvollmacht – ohne dass für jedes Fahrzeug neue Formulare nötig sind.",
          "Ein fester Ansprechpartner kennt Ihre Abläufe und Prioritäten. Eilige Kundenfahrzeuge kennzeichnen Sie einfach als eilig – wir reichen sie vorrangig ein. Wie schnell die Behörde entscheidet, können wir nicht beeinflussen.",
        ],
      },
    ],
    faq: [
      {
        question: "Wie funktionieren die Staffelpreise?",
        answer:
          "Die Konditionen richten sich nach Ihrem monatlichen Zulassungsvolumen. Fordern Sie ein individuelles Angebot an – Sie erhalten eine transparente Preisliste je Vorgangsart ohne versteckte Zuschläge.",
      },
      {
        question: "Können mehrere Fahrzeuge gleichzeitig eingereicht werden?",
        answer:
          "Ja, Sammelaufträge sind Standard: Sie übermitteln uns die Vorgänge gebündelt, wir liefern Kennzeichen und Papiere gesammelt zurück – auf Wunsch mit täglicher Abholung und Zustellung.",
      },
      {
        question: "Arbeiten Sie auch mit Zulassungsstellen außerhalb Ihrer Region?",
        answer:
          "Ja, wir lassen bundesweit bei allen Zulassungsbehörden zu – auch, wenn Ihre Kundschaft über ganz Deutschland verteilt ist.",
      },
    ],
    related: ["neuzulassung", "abmeldung", "abhol-bringservice"],
    guides: ["fahrzeugzulassung-unternehmen", "i-kfz-online-zulassung", "was-kostet-eine-kfz-zulassung"],
    keywords: [
      "Zulassungsservice Autohaus",
      "Kfz-Zulassung Gewerbe",
      "Zulassungsdienst Händler",
      "Fuhrpark Zulassung",
    ],
    ctaLink: {
      href: "/gewerbe/",
      label: "Zum Gewerbekunden-Bereich",
      text: "Alle Details für Autohäuser, Autohändler, Fuhrparks und Leasing-Anbieter – inklusive Branchenlösungen und Angebotsanfrage.",
    },
  },

  "abhol-bringservice": {
    sections: [
      {
        heading: "Wir kommen zu Ihnen",
        paragraphs: [
          "Manche Unterlagen gibt man ungern aus der Hand. In unserer Region holen wir Ihre Originaldokumente deshalb persönlich ab und bringen fertige Kennzeichen und Papiere direkt an Ihre Haustür oder in Ihr Autohaus – auf Wunsch zum festen Termin. Außerhalb unseres Einzugsgebiets übernehmen versicherte Versanddienstleister die Zustellung, sodass der Service deutschlandweit funktioniert.",
        ],
      },
    ],
    faq: [
      {
        question: "In welchem Gebiet ist der Abhol- und Bringservice verfügbar?",
        answer:
          "Den persönlichen Service bieten wir regional an – fragen Sie einfach mit Ihrer Postleitzahl an. Außerhalb des Gebiets läuft die Zustellung über versicherten Versand.",
      },
      {
        question: "Was kostet die Abholung?",
        answer:
          "Der Preis richtet sich nach der Entfernung. Sie erhalten ihn vorab in Ihrer verbindlichen Festpreis-Bestätigung – zusammen mit dem Wunschtermin.",
      },
    ],
    related: ["privatkunden", "gewerbekunden"],
    guides: [],
    keywords: ["Zulassungsservice Abholung", "Kennzeichen Lieferung", "Zulassung Bringservice"],
  },
};

export function getServiceContent(slug: string): ServiceContent | undefined {
  return serviceContent[slug];
}
