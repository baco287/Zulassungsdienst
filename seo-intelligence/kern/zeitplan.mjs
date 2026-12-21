/* Zeitplan aus einstellungen.json: nächste Termine für das SEO Center und die Einträge für
   systemd auf dem Server. Gerechnet wird immer in der Zeitzone aus den Einstellungen, der
   Server selbst läuft in Weltzeit. */
const TAGE = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const wandzeit = (d, zone) => d.toLocaleString("sv-SE", { timeZone: zone }).slice(0, 16);

function zeitpunkt(tag, uhrzeit, zone) {
  /* Passenden Abstand zur Weltzeit suchen (Sommer- und Winterzeit) */
  for (let stunden = -14; stunden <= 14; stunden++) {
    const d = new Date(new Date(`${tag}T${uhrzeit}:00Z`).getTime() + stunden * 3_600_000);
    if (wandzeit(d, zone) === `${tag} ${uhrzeit}`) return d;
  }
  return null;
}

export function naechsteLaeufe(zeitplan, ab = new Date()) {
  const naechster = ({ uhrzeit, wochentag, tag }) => {
    for (let n = 0; n < 63; n++) {
      const datum = new Date(new Date(`${wandzeit(ab, zeitplan.zeitzone).slice(0, 10)}T12:00:00Z`).getTime() + n * 86_400_000);
      if (wochentag !== undefined && datum.getUTCDay() !== wochentag) continue;
      if (tag !== undefined && datum.getUTCDate() !== tag) continue;
      const z = zeitpunkt(datum.toISOString().slice(0, 10), uhrzeit, zeitplan.zeitzone);
      if (z && z > ab) return z.toISOString();
    }
    return null;
  };
  return Object.fromEntries(["taeglich", "woechentlich", "monatlich"].map((art) => [art, naechster(zeitplan[art])]));
}

export function systemdTermin(zeitplan, art) {
  const { uhrzeit, wochentag, tag } = zeitplan[art];
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(uhrzeit)) throw new Error(`Zeitplan „${art}“: Uhrzeit „${uhrzeit}“ ist ungültig (HH:MM).`);
  return `${wochentag === undefined ? "" : `${TAGE[wochentag]} `}*-*-${tag === undefined ? "*" : String(tag).padStart(2, "0")} ${uhrzeit}:00 ${zeitplan.zeitzone}`;
}
