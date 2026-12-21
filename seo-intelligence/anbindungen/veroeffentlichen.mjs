/* ==================================================================
   Freigegebene Ratgeber auf kfz-zulassungsprofis.de bringen.

   „github“: trägt den Artikel in inhalte/ratgeber.json auf main ein (neu anhängen oder den
             Eintrag mit derselben Adresse ersetzen) und schiebt das mit git hoch. Auf dem Server mit
             einem Schlüssel, der nur für dieses Repo gilt (SEO_GIT_SCHLUESSEL, Deploy Key), auf dem
             Mac mit der vorhandenen Anmeldung. Der Push auf main startet den Ablauf der Website
             (.github/workflows/deploy.yml): bauen, prüfen und zu All-Inkl hochladen, zusammen etwa
             16 Minuten. Der Build prüft jeden Artikel mit inhalte/ratgeber-regeln.mjs noch einmal
             und bricht bei einem Fehler ab, dann geht nichts online.
             SEO_GIT_ADRESSE ersetzt die Adresse des Repos (zum Testen gegen ein lokales Repo).
   „ordner“: schreibt ratgeber.json in einen Ordner (nur für Tests, SEO_ZIELORDNER).
   „aus“:    es wird nichts veröffentlicht (Standard).
   ================================================================== */
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eintragEinfuegen, nurFelder, ratgeberText } from "./website.mjs";

const REPO = "baco287/Zulassungsdienst";
const DATEI = "inhalte/ratgeber.json";
const VERSUCHE = 3;
export const AUTOR = { name: "SEO Center", email: "seo-center@kfz-zulassungsprofis.de" };
export const DAUER_TEXT = "Die Seite ist in etwa 20 Minuten online";

/* Vorhandene Datei lesen, Eintrag einfügen, im festen Format zurückgeben */
export function dateiMitEintrag(alterText, eintrag) {
  let liste = [];
  if (alterText && alterText.trim()) {
    liste = JSON.parse(alterText);
    if (!Array.isArray(liste)) throw new Error(`${DATEI} ist keine Liste.`);
  }
  return ratgeberText(eintragEinfuegen(liste, nurFelder(eintrag)));
}

function gitMit(umgebung) {
  const schluessel = umgebung.SEO_GIT_SCHLUESSEL;
  if (schluessel && !fs.existsSync(schluessel)) throw new Error(`SEO_GIT_SCHLUESSEL: Die Datei ${schluessel} gibt es nicht.`);
  const env = { PATH: umgebung.PATH ?? process.env.PATH, HOME: umgebung.HOME ?? os.homedir(), LC_ALL: "C", GIT_TERMINAL_PROMPT: "0" };
  if (schluessel)
    env.GIT_SSH_COMMAND = `ssh -F /dev/null -i "${schluessel}" -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=20 -o StrictHostKeyChecking=yes -o UserKnownHostsFile="${path.join(path.dirname(schluessel), "github-hosts")}"`;
  return {
    adresse: umgebung.SEO_GIT_ADRESSE || (schluessel ? `git@github.com:${REPO}.git` : `https://github.com/${REPO}.git`),
    git: (ordner, ...argumente) =>
      new Promise((gut, schlecht) =>
        execFile("git", ["-C", ordner, ...argumente], { env, timeout: 120_000, maxBuffer: 20 * 1024 * 1024 }, (e, aus, err) =>
          e ? schlecht(new Error(`git ${argumente[0]}: ${String(err || e.message).trim().slice(0, 400)}`)) : gut(aus)
        )
      ),
  };
}

export function veroeffentlicher(einstellungen, umgebung = process.env) {
  const pruefen = (eintrag) => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(eintrag?.slug ?? "")) throw new Error(`„${eintrag?.slug}“ ist keine gültige Adresse.`);
  };
  if (einstellungen.veroeffentlichung === "ordner") {
    const ordner = umgebung.SEO_ZIELORDNER;
    if (!ordner) throw new Error("SEO_ZIELORDNER fehlt.");
    return {
      name: "Testordner",
      dauer: "sofort im Testordner",
      async ablegen(eintrag) {
        pruefen(eintrag);
        const ziel = path.join(ordner, "ratgeber.json");
        fs.mkdirSync(ordner, { recursive: true });
        fs.writeFileSync(ziel, dateiMitEintrag(fs.existsSync(ziel) ? fs.readFileSync(ziel, "utf8") : "", eintrag));
      },
    };
  }
  if (einstellungen.veroeffentlichung !== "github") return null;
  const { git, adresse } = gitMit(umgebung);

  /* Jedes Mal eine frische, kleine Arbeitskopie: nur der neueste Stand und nur der Ordner inhalte/ */
  async function einmal(eintrag, ordner) {
    await git(ordner, "clone", "--quiet", "--depth=1", "--filter=blob:none", "--sparse", "--branch=main", adresse, ".");
    await git(ordner, "sparse-checkout", "set", "inhalte");
    const ziel = path.join(ordner, DATEI);
    const alt = fs.existsSync(ziel) ? fs.readFileSync(ziel, "utf8") : "";
    const neu = dateiMitEintrag(alt, eintrag);
    /* Zweiter Klick oder Wiederholung nach einem Abbruch: steht schon genau so da */
    if (neu === alt) return;
    fs.mkdirSync(path.dirname(ziel), { recursive: true });
    fs.writeFileSync(ziel, neu);
    await git(ordner, "add", "--", DATEI);
    await git(ordner, "-c", `user.name=${AUTOR.name}`, "-c", `user.email=${AUTOR.email}`, "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", `SEO Center: ${eintrag.title}`);
    await git(ordner, "push", "--quiet", "origin", "HEAD:main");
  }

  return {
    name: "GitHub",
    dauer: DAUER_TEXT,
    async ablegen(eintrag) {
      pruefen(eintrag);
      for (let versuch = 1; ; versuch++) {
        const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "seo-veroeffentlichen-"));
        try {
          return await einmal(eintrag, ordner);
        } catch (e) {
          /* Jemand anderes war in der Zwischenzeit schneller: mit dem neuen Stand noch einmal */
          if (versuch >= VERSUCHE || !/rejected|non-fast-forward|fetch first/i.test(e.message)) throw e;
        } finally {
          fs.rmSync(ordner, { recursive: true, force: true });
        }
      }
    },
  };
}
