/* SEO Center kfz-zulassungsprofis.de: Oberfläche. Jeder Wert von außen läuft durch esc(), weil hier auch
   Titel fremder Websites und Suchbegriffe angezeigt werden. Adressen sind relativ. */
const WEBSITE = "https://kfz-zulassungsprofis.de";
const $ = (s, el = document) => el.querySelector(s);
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (z) => `&#${z.charCodeAt(0)};`);
const zahl = (n, stellen = 0) => (n === null || n === undefined ? "unbekannt" : new Intl.NumberFormat("de-DE", { minimumFractionDigits: stellen, maximumFractionDigits: stellen }).format(n));
const geld = (n) => `${zahl(n, 2)} $`;
const tag = (iso) => (iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }) : "");
const zeit = (iso) => (iso ? new Date(iso).toLocaleString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
/* Nur echte Webadressen werden anklickbar */
const link = (url, text) => (/^https?:\/\//i.test(url) ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>` : esc(text));
const marke = (text, art = "") => `<span class="marke ${art}">${esc(text)}</span>`;

let ich = { name: "", rolle: "ansicht" };
const darf = (rolle) => ({ ansicht: 1, redaktion: 2, freigabe: 3 })[ich.rolle] >= ({ ansicht: 1, redaktion: 2, freigabe: 3 })[rolle];

async function api(pfad, daten) {
  const a = await fetch(pfad, daten === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json", "X-SEO-Center": "1" }, body: JSON.stringify(daten) });
  const d = await a.json().catch(() => ({}));
  if (!a.ok) throw new Error(d.fehler ?? `Fehler ${a.status}`);
  return d;
}

let uhr;
function melden(text, fehler = false) {
  const m = $("#meldung");
  m.textContent = text;
  m.className = `meldung${fehler ? " fehler" : ""}`;
  m.hidden = false;
  clearTimeout(uhr);
  uhr = setTimeout(() => (m.hidden = true), fehler ? 9000 : 4500);
}

/* ---------- Bausteine ---------- */

/* Ab „hoechstens“ Zeilen steckt der Rest hinter einem Klick */
const tabelle = (kopf, zeilen, leer = "Noch keine Einträge.", hoechstens = Infinity) =>
  zeilen.length > hoechstens
    ? `${tabelle(kopf, zeilen.slice(0, hoechstens))}<details class="rest"><summary class="klein">${zeilen.length - hoechstens} weitere</summary>${tabelle(kopf, zeilen.slice(hoechstens))}</details>`
    : zeilen.length
    ? `<div class="tabelle"><table><thead><tr>${kopf.map((h) => `<th${h.startsWith(">") ? ' class="rechts"' : ""}>${esc(h.replace(/^>/, ""))}</th>`).join("")}</tr></thead><tbody>${zeilen.join("")}</tbody></table></div>`
    : `<p class="leise">${esc(leer)}</p>`;
const td = (html, rechts = false) => `<td${rechts ? ' class="rechts zahl"' : ""}>${html}</td>`;
const feld = (titel, inhalt, rechts = "") => `<section class="feld"><div class="kopfzeile"><h2>${esc(titel)}</h2>${rechts}</div><div>${inhalt}</div></section>`;
const statusArt = { "Bereit zur Freigabe": "aktiv", Freigegeben: "gut", Geplant: "gut", Veröffentlicht: "gut", Abgelehnt: "schlecht", "Aktualisierung erforderlich": "warn", fertig: "gut", teilweise: "warn", fehler: "schlecht", abgebrochen: "schlecht", laeuft: "aktiv" };
const LAUFNAME = { taeglich: "Täglicher Lauf", woechentlich: "Wöchentlicher Lauf", monatlich: "Monatlicher Lauf", briefing: "Briefing", entwurf: "Entwurf", pruefung: "Prüfung" };
const STAND = { laeuft: "läuft", fertig: "fertig", teilweise: "mit Fehlern", fehler: "fehlgeschlagen", abgebrochen: "abgebrochen" };

const veraenderung = (a, b, aussage, einheit = "") =>
  !aussage ? "zu wenig Daten für einen Vergleich" : `${a - b >= 0 ? "+" : "−"}${zahl(Math.abs(a - b))}${einheit} zum Zeitraum davor`;
function marktWerte(name, m) {
  const ctr = m.jetzt.ctr === null ? "unbekannt" : `${zahl(m.jetzt.ctr * 100, 1)} %`;
  return `<div><dt>${esc(name)}: Impressionen</dt><dd>${zahl(m.jetzt.impressionen)}<small>${veraenderung(m.jetzt.impressionen, m.vorher.impressionen, m.aussagekraeftig)}</small></dd></div>
    <div><dt>${esc(name)}: Klicks</dt><dd>${zahl(m.jetzt.klicks)}<small>Klickrate ${ctr}, Position ${zahl(m.jetzt.position, 1)}</small></dd></div>`;
}

/* Eine Säule je Tag. Oben rechts steht der höchste Tag, beim Darüberfahren oder Antippen der gewählte. */
function saeulen(titel, punkte) {
  const hoch = punkte.reduce((a, p) => (p.wert > a.wert ? p : a), { wert: 0 });
  const text = (p) => `${tag(p.tag)}: ${zahl(p.wert)}`;
  const ruhe = hoch.wert ? `höchster Tag ${text(hoch)}` : "bisher keine";
  return `<figure class="saeulen"><figcaption><b>${esc(titel)}</b><output data-ruhe="${esc(ruhe)}">${esc(ruhe)}</output></figcaption>
    <svg viewBox="0 0 ${punkte.length * 10} 100" preserveAspectRatio="none" role="img" aria-label="${esc(`${titel}, ${ruhe}. Alle Werte stehen in der Tabelle darunter.`)}">${punkte.map((p, n) => { const h = hoch.wert ? (p.wert / hoch.wert) * 98 : 0; return `<g data-wert="${esc(text(p))}"><rect class="flaeche" x="${n * 10}" width="10" height="100"/><rect class="saeule" x="${n * 10 + 1}" y="${(100 - h).toFixed(1)}" width="8" height="${h.toFixed(1)}"/></g>`; }).join("")}</svg>
    <div class="achse"><span>${tag(punkte[0]?.tag)}</span><span>${tag(punkte[punkte.length - 1]?.tag)}</span></div></figure>`;
}

/* ---------- Bereiche ---------- */

const BEREICHE = {
  uebersicht: ["Übersicht", uebersicht],
  inhalte: ["Inhalte", inhalte],
  keywords: ["Suchbegriffe", keywords],
  ki: ["KI-Suche", kiSuche],
  berichte: ["Berichte", berichte],
  technik: ["Technik", technik],
  seiten: ["Website", seiten],
  agent: ["Agent", agent],
};

async function uebersicht() {
  const d = await api("api/si/uebersicht");
  laufband(d.laeuft);
  const g = d.google;
  const kritisch = d.technik.filter((t) => t.schwere === "kritisch");
  const tun = [
    ...d.warten.map((i) => `<li><span class="text">Entwurf lesen und entscheiden: <button class="wie-link" data-inhalt="${i.id}">${esc(i.titel)}</button></span>${marke("Bereit zur Freigabe", "aktiv")}</li>`),
    ...d.faellig.map((i) => `<li><span class="text">Geplant für ${tag(i.geplant_fuer)}, wartet auf „Veröffentlichen“: <button class="wie-link" data-inhalt="${i.id}">${esc(i.titel)}</button></span>${marke("fällig", "warn")}</li>`),
    ...kritisch.map((t) => `<li><span class="text">${esc(t.text)}</span>${marke("kritischer Fehler", "schlecht")}</li>`),
    ...d.kiWarnungen.map((w) => `<li><span class="text">KI-Suche: <button class="wie-link" data-ziel="ki">${esc(w.titel)}</button></span>${marke("Warnung", "warn")}</li>`),
  ];
  return `
    ${feld("Das wartet auf Sie", tun.length ? `<ul class="liste">${tun.join("")}</ul>` : `<p class="leise">Nichts offen. Kein Entwurf wartet auf Freigabe, kein kritischer Fehler auf der Website.</p>`)}
    ${g
      ? `<section class="feld"><div class="kopfzeile"><h2>Google, ${tag(g.von)} bis ${tag(g.bis)}</h2><p class="leise">Quelle: Search Console</p></div>
         <dl class="werte">${marktWerte("Deutschland", g.DE)}<div><dt>Alle Länder: Klicks</dt><dd>${zahl(g.gesamt.jetzt.klicks)}<small>${zahl(g.gesamt.jetzt.impressionen)} Impressionen</small></dd></div>
         <div><dt>Anfragen, von Hand gezählt</dt><dd>${zahl(d.anfragen.DE + d.anfragen.andere)}<small>aus Deutschland ${zahl(d.anfragen.DE)}, letzte 28 Tage</small></dd></div></dl>
         ${g.gesamt.aussagekraeftig ? "" : `<p class="leise">Unter ${zahl(d.mindestImpressionen)} Impressionen je Zeitraum wäre ein Vergleich Zufall. Deshalb steht hier noch kein Trend.</p>`}</section>
         <div class="zwei">${feld("Wonach gesucht wurde", tabelle(["Suchbegriff", ">Impr.", ">Klicks", ">Position"], g.anfragen.map((a) => `<tr>${td(esc(a.name))}${td(zahl(a.impressionen), true)}${td(zahl(a.klicks), true)}${td(zahl(a.position, 1), true)}</tr>`)) + `<p class="leise klein">Google blendet seltene Suchbegriffe aus, deshalb ist die Summe kleiner als oben.</p>`)}
         ${feld("Welche Seiten erscheinen", tabelle(["Seite", ">Impr.", ">Klicks", ">Position"], g.seiten.map((a) => `<tr>${td(link(`${WEBSITE}${a.name}`, a.name))}${td(zahl(a.impressionen), true)}${td(zahl(a.klicks), true)}${td(zahl(a.position, 1), true)}</tr>`)))}</div>`
      : feld("Google", `<p class="leise">Noch keine Zahlen gespeichert. Sie kommen mit dem ersten täglichen Lauf (Bereich „Agent“).</p>`)}
    <div class="zwei">
      ${feld("Empfehlungen aus den Zahlen", d.empfehlungen.length ? `<ul class="liste">${d.empfehlungen.map((e) => `<li><span class="text"><b>${esc(e.titel)}</b><br><span class="leise">${esc(e.text)}${e.belege.impressionen ? ` Grundlage: ${zahl(e.belege.impressionen)} Impressionen, ${zahl(e.belege.klicks)} Klicks, Position ${zahl(e.belege.position, 1)}.` : ""}</span></span>${darf("redaktion") ? `<button class="knopf hell schmal" data-post="api/si/empfehlungen/${e.id}" data-daten='{"status":"erledigt"}'>Erledigt</button>` : ""}</li>`).join("")}</ul>` : `<p class="leise">Keine. Eine Empfehlung entsteht erst, wenn genug Zahlen dafür sprechen.</p>`)}
      ${feld("Verbindungen", `<ul class="liste">${d.anbindungen.map((a) => `<li><span class="text"><b>${esc(a.name)}</b><br><span class="leise">${esc(a.wofuer)}${a.verbunden ? "" : a.verfuegbar === false ? `. ${esc(a.fehlt)}` : `. Fehlt: ${esc(a.fehlt)}`}</span></span>${a.verbunden ? marke("verbunden", "gut") : a.verfuegbar === false ? marke("nicht verfügbar") : marke("nicht verbunden", "warn")}</li>`).join("")}</ul>`)}
    </div>
    ${darf("redaktion") ? feld("Anfrage eintragen", `<p class="leise">Ohne Namen, Kennzeichen und Kontaktdaten. So lässt sich später sehen, über welche Leistung und welche Seite Anfragen kommen.</p>
      <form data-form="api/si/anfragen"><label>Datum<input type="date" name="datum" required></label><label>Land<select name="markt"><option value="DE">Deutschland</option><option value="andere">anderes</option></select></label>
      <label>Weg<select name="weg"><option>Formular</option><option>Telefon</option><option>WhatsApp</option><option>E-Mail</option></select></label><label>Leistung<input name="leistung" maxlength="80"></label><button class="knopf">Eintragen</button></form>`) : ""}`;
}

async function inhalte(id) {
  if (id) return inhaltEinzeln(id);
  const d = await api("api/si/inhalte");
  const gruppen = ["Bereit zur Freigabe", "Freigegeben", "Geplant", "Aktualisierung erforderlich", "Qualitätsprüfung", "In Bearbeitung", "Briefing", "Recherche", "Idee", "Veröffentlicht", "Abgelehnt"];
  const teile = gruppen
    .map((s) => [s, d.inhalte.filter((i) => i.status === s)])
    .filter(([, l]) => l.length)
    .map(([s, l]) =>
      feld(`${s} (${l.length})`, tabelle(["Titel", "Suchbegriff", ">Punkte", ">Fassung", "Geändert"], l.map((i) => `<tr>${td(`<button class="wie-link" data-inhalt="${i.id}">${esc(i.titel)}</button>${i.geplant_fuer ? `<br><span class="leise">geplant für ${tag(i.geplant_fuer)}</span>` : ""}${i.pfad ? `<br>${link(`${WEBSITE}${i.pfad}`, i.pfad)}` : ""}`)}${td(esc(i.begriff ?? ""))}${td(i.punkte === null ? "" : zahl(i.punkte), true)}${td(i.version ?? "", true)}${td(zeit(i.geaendert))}</tr>`)))
    );
  return teile.join("") || feld("Inhalte", `<p class="leise">Noch keine Inhalte. Unter „Suchbegriffe“ wird aus einem Begriff eine Idee, oder der wöchentliche Lauf legt welche an.</p>`);
}

/* Titel bei Google wie lib/seo.ts der Website: „ | KFZ-Zulassungsprofis“ nur, wenn es in 63 Zeichen passt */
const TITEL_ZUSATZ = " | KFZ-Zulassungsprofis";
const titelBeiGoogle = (titel) => {
  const t = String(titel ?? "").trim();
  return t.length + TITEL_ZUSATZ.length <= 63 ? `${t}${TITEL_ZUSATZ}` : t;
};
const eigenerLink = (href, text) => (/^\/[a-z0-9/-]*\/$/.test(href ?? "") ? link(`${WEBSITE}${href}`, text) : esc(text));

/* Vorschau eines Eintrags aus inhalte/ratgeber.json, so wie ihn die Website zeigt */
const entwurfHtml = (s) => `<div class="entwurf">
  <div class="google"><b>${esc(titelBeiGoogle(s.title))}</b><p class="leise">${esc(s.description)}</p><p class="leise klein">${esc(`${WEBSITE}/ratgeber/${s.slug}/`)}</p></div>
  <h3>${esc(s.title)}</h3><p>${esc(s.description)}</p>
  ${s.antwort ? `<p class="kasten"><b>Kurz gesagt.</b> ${esc(s.antwort)}</p>` : `<p class="kasten warn">Die kurze Antwort fehlt.</p>`}
  ${(s.sections ?? []).map((a) => `<h4>${esc(a.heading)}</h4>${(a.paragraphs ?? []).map((p) => `<p>${esc(p)}</p>`).join("")}${a.list?.length ? `<ul>${a.list.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>` : ""}${a.links?.length ? `<p class="leise">Weiterlesen: ${a.links.map((l) => eigenerLink(l.href, l.label)).join(", ")}</p>` : ""}`).join("")}
  <h4>Häufige Fragen</h4>${(s.faq ?? []).map((f) => `<p><b>${esc(f.question)}</b><br>${esc(f.answer)}</p>`).join("")}
  ${s.sources?.length ? `<h4>Offizielle Quellen</h4><ul>${s.sources.map((q) => `<li>${link(q.href, q.label)}</li>`).join("")}</ul>` : ""}
  <p class="leise klein">Leistungen: ${esc((s.relatedServices ?? []).join(", ") || "keine")}. Weitere Ratgeber: ${esc((s.relatedGuides ?? []).join(", ") || "keine")}. Suchwörter: ${esc((s.keywords ?? []).join(", "))}.</p></div>`;

/* Leere Vorlage für Texte von Hand, Aufbau wie in inhalte/ratgeber.json.
   Adresse, Suchbegriff, Leistung, Datum und Herkunft ergänzt der Server. */
const VORLAGE = {
  title: "", description: "", antwort: "",
  sections: [1, 2, 3].map(() => ({ heading: "", paragraphs: [""] })),
  faq: [1, 2, 3].map(() => ({ question: "", answer: "" })),
  relatedGuides: [], keywords: [], sources: [],
};

const VEROEFFENTLICHEN_FRAGE = "Der Artikel wird in inhalte/ratgeber.json auf GitHub eingetragen und geht danach online auf kfz-zulassungsprofis.de. Bauen und Hochladen dauern etwa 20 Minuten. Veröffentlichen?";

async function inhaltEinzeln(id) {
  const d = await api(`api/si/inhalte/${id}`);
  const i = d.inhalt;
  const f = d.fassung;
  const p = d.pruefbericht;
  const post = (text, weg, art = "", daten = {}, frage = "") => `<button class="knopf ${art}" data-post="api/si/inhalte/${id}/${weg}" data-daten='${esc(JSON.stringify(daten))}'${frage ? ` data-frage="${esc(frage)}"` : ""}>${esc(text)}</button>`;
  const r = darf("redaktion");
  const fg = darf("freigabe");
  const aktionen = {
    Idee: r && post("Briefing schreiben lassen", "briefing"),
    Recherche: r && post("Briefing schreiben lassen", "briefing"),
    Briefing: r && post("Text schreiben lassen", "schreiben"),
    "In Bearbeitung": r && (f ? post("Prüfen", "pruefen") : "") + post(f ? "Überarbeiten lassen" : "Text schreiben lassen", "schreiben", "hell"),
    Qualitätsprüfung: r && post("Noch einmal prüfen", "pruefen"),
    "Bereit zur Freigabe": (fg ? post(`Fassung ${f?.version} freigeben`, "freigeben", "", { version: f?.version }, "Haben Sie den ganzen Text gelesen? Mit der Freigabe darf genau diese Fassung auf die Website.") : "") + (r ? post("Zurück in Bearbeitung", "zurueck", "hell") : ""),
    Freigegeben: (fg ? post("Jetzt veröffentlichen", "veroeffentlichen", "", {}, VEROEFFENTLICHEN_FRAGE) : "") + (r ? post("Zurück in Bearbeitung", "zurueck", "hell") : ""),
    Geplant: (fg ? post("Jetzt veröffentlichen", "veroeffentlichen", "", {}, VEROEFFENTLICHEN_FRAGE) : "") + (r ? post("Zurück in Bearbeitung", "zurueck", "hell") : ""),
    Veröffentlicht: r && post("Muss aktualisiert werden", "wieder", "hell"),
    "Aktualisierung erforderlich": r && post("Überarbeiten lassen", "schreiben"),
    Abgelehnt: r && post("Wieder aufnehmen", "wieder", "hell"),
  }[i.status];
  const ablehnen = fg && !["Veröffentlicht", "Abgelehnt", "Aktualisierung erforderlich"].includes(i.status) ? post("Ablehnen", "ablehnen", "rot", {}, "Diesen Inhalt ablehnen? Der Suchbegriff wird verworfen.") : "";
  return `<p><button class="wie-link" data-ziel="inhalte">Alle Inhalte</button></p>
  <section class="feld"><div class="kopfzeile"><h2>${esc(i.titel)}</h2>${marke(i.status, statusArt[i.status])}</div>
    <p class="leise">Ratgeber${d.suchbegriff ? `, Suchbegriff „${esc(d.suchbegriff.begriff)}“` : ""}${i.angebot ? `, gehört zu ${esc(i.angebot)}` : ""}${i.geplant_fuer ? `, geplant für ${tag(i.geplant_fuer)}` : ""}${i.pfad ? `, online: ${link(`${WEBSITE}${i.pfad}`, i.pfad)}` : ""}</p>
    <div class="knoepfe">${aktionen || ""}${ablehnen}</div>
    ${i.status === "Freigegeben" && fg ? `<form data-form="api/si/inhalte/${id}/planen"><label>Oder für später planen<input type="date" name="tag" required></label><button class="knopf hell">Planen</button></form>` : ""}</section>
  <div class="seite-mit-rand"><div>
    ${f ? feld(`Text, Fassung ${f.version}`, entwurfHtml(f.daten), `<span class="leise">${zahl(f.woerter)} Wörter, ${esc(f.von)}, ${zeit(f.zeit)}</span>`) : ""}
    ${r && !["Veröffentlicht", "Abgelehnt"].includes(i.status) ? feld("Text von Hand ändern", `<details><summary>Als Datei bearbeiten</summary><form data-form="api/si/inhalte/${id}/text" data-json="daten"><label class="breit">Aufbau wie in inhalte/ratgeber.json<textarea class="json" name="daten" required spellcheck="false">${esc(JSON.stringify(f?.daten ?? VORLAGE, null, 2))}</textarea></label><label class="breit">Was wurde geändert?<input name="grund" maxlength="200"></label><button class="knopf">Als neue Fassung speichern</button></form></details>`) : ""}
  </div><div>
    ${p ? feld("Qualitätsprüfung", `<div class="stufen">${p.kritisch.length ? `<div class="kasten schlecht"><h3>${p.kritisch.length} kritische Punkte</h3><ul class="punkte">${p.kritisch.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : `<div class="kasten gut"><h3>Bestanden</h3><p>Keine kritischen Punkte. Das ersetzt nicht das Lesen vor der Freigabe.</p></div>`}${p.hinweise.length ? `<div class="kasten warn"><h3>Hinweise</h3><ul class="punkte">${p.hinweise.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}${p.faktencheck ? `<details><summary>Faktencheck, ${p.faktencheck.aussagen.length} Aussagen</summary><ul class="punkte">${p.faktencheck.aussagen.map((a) => `<li>${marke(a.urteil, { belegt: "gut", unbelegt: "warn", falsch: "schlecht" }[a.urteil])} ${esc(a.text)} <span class="leise">${esc(a.begruendung)}</span></li>`).join("")}</ul></details>` : ""}</div>`, `<span class="leise">${zeit(p.zeit)}</span>`) : f ? feld("Qualitätsprüfung", `<p class="leise">Diese Fassung ist noch nicht geprüft.</p>`) : ""}
    ${r && f && ["In Bearbeitung", "Bereit zur Freigabe", "Aktualisierung erforderlich"].includes(i.status) ? feld("Änderung wünschen", `<form data-form="api/si/inhalte/${id}/schreiben"><label class="breit">Was soll anders werden?<textarea name="wunsch" required maxlength="1500"></textarea></label><button class="knopf hell">Überarbeiten lassen</button></form>`) : ""}
    ${d.quellen.length ? feld("Quellen", `<ul class="liste">${d.quellen.map((q) => `<li><span class="text">${link(q.url, q.titel)}<br><span class="leise">${esc(q.herausgeber)}, abgerufen ${tag(q.abgerufen)}</span></span>${q.erreichbar === null ? "" : marke(q.erreichbar ? "erreichbar" : "selbst öffnen", q.erreichbar ? "gut" : "warn")}</li>`).join("")}</ul>`) : ""}
    ${d.briefing ? feld("Briefing", `<div class="stufen"><p><b>Suchfrage:</b> ${esc(d.briefing.daten.suchfrage)}</p><p><b>Eigener Nutzen:</b> ${esc(d.briefing.daten.eigenerNutzen)}</p><ul class="punkte">${(d.briefing.daten.gliederung ?? []).map((g) => `<li><b>${esc(g.ueberschrift)}</b> ${esc(g.inhalt)}</li>`).join("")}</ul>${d.briefing.daten.belegeNoetig?.length ? `<div class="kasten warn"><h3>Dafür braucht es eine Quelle</h3><ul class="punkte">${d.briefing.daten.belegeNoetig.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}${(d.briefing.daten.belege ?? []).map((q) => `<p class="leise">Beleg: ${link(q.url, q.titel)}</p>`).join("")}</div>${r ? `<details><summary>Geprüfte Quelle hinzufügen</summary><form data-form="api/si/inhalte/${id}/beleg"><label>Titel<input name="titel" required maxlength="160"></label><label>Herausgeber<input name="herausgeber" required maxlength="100"></label><label class="breit">Adresse<input type="url" name="url" required pattern="https://.*"></label><label class="breit">Was steht dort?<textarea name="aussage" required maxlength="600"></textarea></label><button class="knopf hell">Hinzufügen</button></form></details>` : ""}`, `<span class="leise">Fassung ${d.briefing.version}</span>`) : ""}
    ${feld("Verlauf", `<ul class="liste">${d.verlauf.map((v) => `<li><span class="text">${v.von ? `${esc(v.von)} → ` : ""}<b>${esc(v.nach)}</b>${v.grund ? `<br><span class="leise">${esc(v.grund)}</span>` : ""}</span><span class="leise">${esc(v.wer)}, ${zeit(v.zeit)}</span></li>`).join("")}</ul>${d.versionen.length > 1 ? `<details><summary>Alle ${d.versionen.length} Fassungen</summary><ul class="liste">${d.versionen.map((v) => `<li><span class="text">Fassung ${v.version}: ${esc(v.grund)}</span><button class="wie-link" data-fassung="${v.version}" data-von="${id}">ansehen</button></li>`).join("")}</ul></details>` : ""}`)}
  </div></div>`;
}

const ABSICHT = { kauf: "will beauftragen", vergleich: "vergleicht", information: "informiert sich", marke: "sucht KFZ-Zulassungsprofis", unbekannt: "unbekannt" };
async function keywords() {
  const d = await api("api/si/keywords");
  const summe = Object.values(d.gewichte).reduce((a, b) => a + b, 0);
  const NAME = { kaufabsicht: "Kaufabsicht", relevanz: "Passt zu KFZ-Zulassungsprofis", nachfrage: "Nachfrage", luecke: "Lücke auf der Website", wettbewerb: "Wettbewerb", aufwand: "Aufwand" };
  const zeile = (k) => {
    const werte = k.messwerte.filter((m) => m.art !== "klicks").map((m) => `${{ impressionen: "Impressionen", position: "Position", suchvolumen: "Suchvolumen", schwierigkeit: "Schwierigkeit" }[m.art]} ${m.markt}: ${zahl(m.wert, m.art === "position" ? 1 : 0)} (${m.quelle})`);
    const aktion = !darf("redaktion") ? "" : k.inhalt_id ? `<button class="wie-link" data-inhalt="${k.inhalt_id}">${esc(k.inhalt_status)}</button>` : k.status === "offen" ? `<div class="knoepfe">${k.ziel_art ? `<button class="knopf hell schmal" data-post="api/si/keywords/${k.id}/idee" data-weiter="inhalt">Als Idee anlegen</button>` : ""}<button class="wie-link" data-post="api/si/keywords/${k.id}" data-daten='{"status":"verworfen"}'>verwerfen</button></div>` : k.status === "verworfen" ? `<button class="wie-link" data-post="api/si/keywords/${k.id}" data-daten='{"status":"offen"}'>wieder öffnen</button>` : "";
    return `<tr>${td(`<b>${esc(k.begriff)}</b><br><span class="leise">${esc(ABSICHT[k.absicht])}, ${esc(k.herkunft)}</span>${k.ueberschneidung ? `<br>${marke("schon bedient", "gut")} ${link(`${WEBSITE}${k.ueberschneidung.pfad}`, k.ueberschneidung.pfad)}` : ""}`)}
      ${td(k.punkte === null ? "unbewertet" : `<span class="balken"><svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true"><rect width="${k.punkte}" height="10" fill="#0b63c4"/></svg></span>${zahl(k.punkte)}<br><span class="leise">Datenlage ${zahl(k.datenlage)}\u00a0%</span>`)}
      ${td(`${werte.length ? esc(werte.join("; ")) : marke("unbekannt", "warn")}${k.bewertung ? `<details><summary class="klein">So kommen die Punkte zustande</summary><ul class="punkte klein">${Object.entries(k.bewertung).map(([n, b]) => `<li>${esc(NAME[n])} (Gewicht ${zahl((d.gewichte[n] / summe) * 100)} %): ${b.wert === null ? "<b>unbekannt, zählt nicht mit</b>" : `${zahl(b.wert * 100)} von 100`}, ${esc(b.text)} <span class="leise">[${esc(b.herkunft)}]</span></li>`).join("")}</ul></details>` : ""}`)}
      ${td(esc(d.angebote.find((a) => a.pfad === k.angebot)?.name ?? "keine"))}${td(aktion)}</tr>`;
  };
  const gruppe = (titel, status) => {
    const l = d.keywords.filter((k) => k.status === status);
    return l.length ? feld(`${titel} (${l.length})`, tabelle(["Suchbegriff", "Punkte", "Messwerte", "Leistung", ""], l.map(zeile))) : "";
  };
  return `${feld("So werden Suchbegriffe bewertet", `<p class="leise">Punkte sind eine Rechenregel, keine Vorhersage. Fehlt ein Messwert, steht dort „unbekannt“ und er zählt nicht mit. „Datenlage“ zeigt, wie viel der Bewertung bekannt ist. Sortiert wird nach Punkten mal Datenlage.</p>`)}
    ${darf("redaktion") ? feld("Suchbegriff hinzufügen", `<form data-form="api/si/keywords"><label>Suchbegriff<input name="begriff" required maxlength="120"></label>
      <label>Gehört zu<select name="angebot"><option value="">keiner Leistung</option>${d.angebote.map((a) => `<option value="${esc(a.pfad)}">${esc(a.name)}</option>`).join("")}</select></label>
      <label class="breit">Worauf soll die Seite eingehen?<textarea name="hinweis" maxlength="600"></textarea></label><button class="knopf">Hinzufügen</button></form>`) : ""}
    ${gruppe("Offen", "offen")}${gruppe("In Arbeit", "in-arbeit")}${gruppe("Schon bedient", "abgedeckt")}${gruppe("Verworfen", "verworfen")}
    ${d.keywords.length ? "" : feld("Suchbegriffe", `<p class="leise">Noch keine. Der wöchentliche Lauf liest die Themenliste und die Search Console ein.</p>`)}`;
}

const LIEST = { antwort: "öffnet eine Seite, weil gerade jemand fragt", suche: "liest Seiten für den eigenen Suchindex", training: "sammelt Texte zum Lernen" };
let tage = 28;
async function kiSuche() {
  const d = await api(`api/si/ki/${tage}`);
  laufband(d.laeuft);
  const g = d.google;
  const z = d.zugriffe;
  const wahl = `<div class="zeitraum" role="group" aria-label="Zeitraum">${d.zeitraeume.map((n) => `<button type="button" data-tage="${n}" aria-pressed="${n === tage}">${n} Tage</button>`).join("")}</div>`;
  const prozent = (a, b) => (b ? `${zahl((a / b) * 100, 1)} %` : "unbekannt");
  const davor = (feld) => (g.vorher ? veraenderung(g.jetzt[feld], g.vorher[feld], g.aussagekraeftig) : "noch kein Vergleich möglich");
  const stoerung = (x, was) => (x.fehler ? `<p class="kasten warn">${was} konnten zuletzt nicht geholt werden (${zeit(x.fehlerZeit)} Uhr). Sie sehen den Stand davor.</p>` : "");
  const summe = (art) => z.dienste.filter((x) => x.art === art).reduce((n, x) => n + x.abrufe, 0);
  const seite = (p) => link(`${WEBSITE}${p}`, p);
  const alle = d.aufbau?.seiten ?? [];
  const luecken = alle.filter((x) => x.fehlt.length);
  return `
    ${d.warnungen.length ? feld("Warnungen", `<ul class="liste">${d.warnungen.map((w) => `<li><span class="text"><b>${esc(w.titel)}</b><br><span class="leise">${esc(w.text)}</span><br>${esc(w.tun)}</span>${marke("Warnung", "warn")}</li>`).join("")}</ul>`) : d.aufbau ? `<p class="kasten gut">Keine Warnung. Kein KI-Dienst ist in robots.txt gesperrt${g?.aussagekraeftig ? ", und die Zahlen sind nicht eingebrochen" : ". Für einen Vergleich der Zahlen ist es noch zu früh"}.</p>` : ""}
    ${g?.jetzt
      ? `<section class="feld"><div class="kopfzeile"><h2>Googles KI-Antworten, ${tag(g.von)} bis ${tag(g.bis)}</h2>${wahl}</div>
        <div class="stufen">${stoerung(g, "Die Google-Zahlen")}<dl class="werte"><div><dt>Klicks aus KI-Antworten</dt><dd>${zahl(g.jetzt.klicks)}<small>${davor("klicks")}</small></dd></div>
        <div><dt>Impressionen in KI-Antworten</dt><dd>${zahl(g.jetzt.impressionen)}<small>${davor("impressionen")}</small></dd></div>
        <div><dt>Anteil an allen Google-Klicks</dt><dd>${prozent(g.jetzt.klicks, g.alleKlicks)}<small>${g.alleKlicks === null ? "Vergleichszahl fehlt" : `von ${zahl(g.alleKlicks)} Klicks`}</small></dd></div></dl>
        <div class="diagramme">${saeulen("Klicks je Tag", g.verlauf.map((t) => ({ tag: t.tag, wert: t.klicks })))}${saeulen("Impressionen je Tag", g.verlauf.map((t) => ({ tag: t.tag, wert: t.impressionen })))}</div>
        <details><summary class="klein">Alle Tage als Tabelle</summary>${tabelle(["Tag", ">Impr.", ">Klicks"], [...g.verlauf].reverse().map((t) => `<tr>${td(tag(t.tag))}${td(zahl(t.impressionen), true)}${td(zahl(t.klicks), true)}</tr>`))}</details>
        <p class="leise klein">Gezählt wird, wenn Google die Website in der KI-Übersicht oder im KI-Modus zeigt. Die Zahlen stecken auch in den normalen Google-Zahlen. Wonach gesucht wurde, gibt Google hier nicht heraus. Quelle: Search Console, Zahlen seit ${tag(g.seit)}, abgerufen ${zeit(g.abgerufen)} Uhr.</p></div></section>`
      : feld("Googles KI-Antworten", `<p class="leise">${g?.leer ? "Google hat kfz-zulassungsprofis.de bisher in keiner KI-Antwort gezählt." : g?.fehler ? `Google hat die Zahlen nicht geliefert: ${esc(g.fehler)}` : d.verbunden.google ? "Noch keine Zahlen gespeichert. Sie kommen mit dem nächsten täglichen Lauf (Bereich „Agent“)." : "Die Search Console ist hier noch nicht verbunden. Bis dahin ist unbekannt, wie oft Google die Website in KI-Antworten zeigt."}</p>`)}
    ${z?.dienste
      ? `<section class="feld"><div class="kopfzeile"><h2>ChatGPT, Claude und Perplexity, ${tag(z.von)} bis ${tag(z.bis)}</h2>${g?.jetzt ? "" : wahl}</div>
        <div class="stufen">${stoerung(z, "Die Abrufe")}<dl class="werte"><div><dt>Geöffnet nach einer Frage</dt><dd>${zahl(summe("antwort"))}<small>Jemand hat gefragt, der Dienst hat dafür eine Seite gelesen.</small></dd></div>
        <div><dt>Besuche von dort</dt><dd>${zahl(z.besuche.reduce((n, b) => n + b.n, 0))}<small>${z.besuche.length ? z.besuche.map((b) => `${esc(b.von)} ${zahl(b.n)}`).join(", ") : "bisher keine erkannt"}</small></dd></div>
        <div><dt>Für den Suchindex gelesen</dt><dd>${zahl(summe("suche"))}<small>damit der Dienst die Seiten kennt</small></dd></div></dl>
        ${tabelle(["Dienst", "Was er tut", ">Abrufe", ">Davor", "Zugang"], z.dienste.map((x) => `<tr>${td(`<b>${esc(x.anbieter)}</b><br><span class="leise">${esc(x.id)}</span>`)}${td(LIEST[x.art])}${td(zahl(x.abrufe), true)}${td(x.vorher === null ? "" : zahl(x.vorher), true)}${td(x.gesperrt ? marke("gesperrt", "schlecht") : x.abgewiesen ? marke(`${zahl(x.abgewiesen)} abgewiesen`, "warn") : marke("frei", "gut"))}</tr>`))}
        <p class="leise klein">Quelle: eigenes Protokoll des Servers, ohne IP-Adressen, gesammelt seit ${tag(z.seit)}. Gezählt wird nach dem Namen, mit dem sich ein Dienst meldet. Besuche erkennt der Server nur, wenn der Dienst die Herkunft mitschickt, es können also mehr sein.</p></div></section>`
      : feld("ChatGPT, Claude und Perplexity", `<p class="leise">${!d.verbunden.protokoll ? `${marke("nicht verfügbar")} Die Website liegt bei All-Inkl, dort gibt es kein eigenes Zugriffsprotokoll. Wie oft ChatGPT, Claude und Perplexity die Seiten lesen, ist deshalb unbekannt. Es gibt hier auch keine Warnungen dazu.` : z?.fehler ? `Das Protokoll ist nicht lesbar: ${esc(z.fehler)}` : "Noch nichts ausgewertet. Das passiert beim nächsten Lauf."}</p>`)}
    ${g?.jetzt || z?.dienste ? `<div class="zwei">
      ${g?.jetzt ? feld("Stärkste Seiten in Googles KI-Antworten", tabelle(["Seite", ">Impr.", ">Klicks"], g.seiten.map((x) => `<tr>${td(seite(x.seite))}${td(zahl(x.impressionen), true)}${td(zahl(x.klicks), true)}</tr>`), "In diesem Zeitraum keine.", 12)) : ""}
      ${z?.dienste ? feld("Was ChatGPT und Co. lesen", tabelle(["Seite", ">Nach einer Frage", ">Suchindex"], z.seiten.map((x) => `<tr>${td(seite(x.seite))}${td(zahl(x.antwort), true)}${td(zahl(x.suche), true)}</tr>`), "In diesem Zeitraum keine.", 12)) : ""}
    </div>` : ""}
    ${d.aufbau ? feld("Aufbau der Seiten", `<div class="stufen"><p class="leise">Damit ein KI-Dienst eine Seite gut zitieren kann, prüft der Agent drei Dinge: Steht oben eine kurze Antwort? Gibt es Fragen und Antworten? Sind Quellen genannt? Quellen erwartet er nur bei Ratgebern.</p>
      <dl class="werte">${[["Kurze Antwort", "antwort", alle, "Seiten"], ["Fragen und Antworten", "fragen", alle, "Seiten"], ["Quellen", "quellen", alle.filter((x) => x.ratgeber), "Ratgebern"]].map(([n, f, l, was]) => `<div><dt>${n}</dt><dd>${zahl(l.filter((x) => x[f]).length)}<small>von ${zahl(l.length)} ${was}</small></dd></div>`).join("")}</dl>
      ${tabelle(["Seite", ">Impr. in KI-Antworten", "Fehlt"], luecken.map((x) => `<tr>${td(`${link(`${WEBSITE}${x.seite}`, x.titel || x.seite)}<br><span class="leise">${esc(x.seite)}</span>`)}${td(d.google?.jetzt || d.google?.leer ? zahl(x.impressionen) : "unbekannt", true)}${td(x.fehlt.map((f) => marke(f, "warn")).join(" "))}</tr>`), "Auf keiner Seite fehlt etwas.", 15)}
      <p class="leise klein">Impressionen der letzten 90 Tage. Oben stehen die Seiten, die Google schon in KI-Antworten zeigt.</p></div>`, `<span class="leise">geprüft ${zeit(d.aufbau.zeit)} Uhr</span>`) : feld("Aufbau der Seiten", `<p class="leise">Noch nicht geprüft. Im Bereich „Technik“ auf „Jetzt prüfen“ klicken.</p>`)}`;
}

async function berichte() {
  const d = await api("api/si/berichte");
  if (!d.berichte.length) return feld("Berichte", `<p class="leise">Noch kein Bericht. Der erste entsteht mit dem wöchentlichen Lauf.</p>`);
  return d.berichte
    .map((b, n) => {
      const v = b.daten.vergleich;
      const inhalt = `<dl class="werte">${marktWerte("Deutschland", v.DE)}</dl>
        <div class="zwei"><div>${tabelle(["Seite", ">Impr.", ">Klicks", ">Position"], v.seiten.slice(0, 10).map((s) => `<tr>${td(esc(s.name))}${td(zahl(s.impressionen), true)}${td(zahl(s.klicks), true)}${td(zahl(s.position, 1), true)}</tr>`))}</div>
        <ul class="punkte"><li>${b.daten.veroeffentlicht.length ? `Neu online: ${b.daten.veroeffentlicht.map((x) => esc(x.titel)).join(", ")}` : "Keine neue Seite in diesem Zeitraum."}</li><li>${zahl(b.daten.warten)} Entwürfe warteten auf Freigabe.</li><li>Technik: ${zahl(b.daten.technik.kritisch)} kritische Fehler offen, ${zahl(b.daten.technik.behoben)} Befunde behoben.</li><li>Anfragen (${esc(b.daten.anfragen.herkunft)}): aus Deutschland ${zahl(b.daten.anfragen.DE)}, andere ${zahl(b.daten.anfragen.andere ?? 0)}.</li><li>Kosten im Monat: ${geld(b.daten.kosten.monat)} von ${geld(b.daten.kosten.limit.jeMonat)}.</li></ul></div>`;
      return `<section class="feld"><details${n === 0 ? " open" : ""}><summary>${b.art === "woche" ? "Wochenbericht" : "Monatsbericht"} ${tag(b.von)} bis ${tag(b.bis)}</summary><div class="stufen">${inhalt}</div></details></section>`;
    })
    .join("");
}

async function technik() {
  const [p, u] = await Promise.all([api("api/pruefung"), api("api/si/uebersicht")]);
  const b = p.pruefung;
  if (p.laeuft) pruefband(true);
  const liste = (x, leer) => (x.length ? `<ul class="punkte">${x.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="leise">${leer}</p>`);
  const knopf = darf("redaktion") ? `<button class="knopf schmal" data-post="api/pruefen" ${p.laeuft ? "disabled" : ""}>${p.laeuft ? "Prüfung läuft …" : "Jetzt prüfen"}</button>` : "";
  return `${p.laeuft ? `<p class="kasten">Die Live-Seite wird gerade geprüft. Das dauert einige Minuten, weil das Center höflich und langsam abruft (zwei Seiten gleichzeitig, mit Pause).</p>` : ""}
    ${feld("Live-Seite", b ? `<div class="stufen"><p class="leise">Geprüft ${zeit(b.zeit)} in ${zahl(b.dauerSekunden / 60, 1)} Minuten: ${zahl(b.seiten.length)} Seiten und ${zahl(b.linkziele)} interne Linkziele. Nicht abgerufen werden /api/, /analytics/, /seo/ und /_next/.</p><div class="kasten ${b.kritisch.length ? "schlecht" : "gut"}"><h3>Kritische Fehler: ${b.kritisch.length}</h3>${liste(b.kritisch, "Keine.")}</div><div><h3 class="klein">Hinweise: ${b.hinweise.length}</h3>${liste(b.hinweise, "Keine.")}</div>
      <details><summary>Alle Seiten mit Titel</summary>${tabelle(["Seite", "Titel bei Google", ">Zeichen Titel", ">Zeichen Beschreibung"], b.seiten.map((s) => `<tr>${td(link(`${WEBSITE}${s.pfad}`, s.pfad))}${td(esc(s.titel))}${td((s.titel ?? "").length, true)}${td((s.beschreibung ?? "").length, true)}</tr>`))}</details></div>` : `<p class="leise">Hier noch nicht geprüft.</p>`, knopf)}
    ${feld("Befunde des Agenten", u.technik.length ? `<ul class="liste">${u.technik.map((t) => `<li><span class="text">${esc(t.text)}</span><span>${marke(t.schwere, t.schwere === "kritisch" ? "schlecht" : "warn")} <span class="leise">seit ${tag(t.zuerst)}</span></span></li>`).join("")}</ul>` : `<p class="leise">Nichts offen.</p>`)}
    ${feld("Preise, Impressum und Behördendaten", `<p>Ausführliche Prüfung von Preisen, Impressum und Behördendaten: ${link(`${WEBSITE}/seo/`, "bisheriges Center")}</p><p class="leise">Dieses SEO Center prüft Technik, Aufbau und die Ratgeber aus inhalte/ratgeber.json. Die Prüfungen des bisherigen Centers laufen dort unverändert weiter.</p>`)}`;
}

async function seiten() {
  const { seiten: s, fest, stand } = await api("api/seiten");
  return `${feld(`Ratgeber aus dem SEO Center online (${s.length})`, tabelle(["Titel", "Suchbegriff", "Datum", "Geändert", ">Wörter", ">Fragen"], s.map((x) => `<tr>${td(`${link(x.url, x.titel)}<br><span class="leise">${esc(x.pfad)}</span>`)}${td(esc(x.suchbegriff ?? ""))}${td(tag(x.veroeffentlicht))}${td(tag(x.geaendert))}${td(zahl(x.woerter), true)}${td(zahl(x.fragen), true)}</tr>`), "Noch keiner. Freigegebene Artikel stehen nach dem Veröffentlichen hier."), `<span class="leise">aus inhalte/ratgeber.json</span>`)}
    ${feld(`Feste Ratgeber der Website (${fest.length})`, tabelle(["Titel", "Adresse"], fest.map((x) => `<tr>${td(link(x.url, x.titel))}${td(esc(x.pfad))}</tr>`), "Noch unbekannt. Im Bereich „Technik“ auf „Jetzt prüfen“ klicken.") + `<p class="leise klein">Diese Artikel stehen im Code der Website (lib/ratgeber.ts). Das SEO Center verändert sie nicht und legt keinen Artikel mit derselben Adresse an.</p>`, stand ? `<span class="leise">laut Sitemap, ${zeit(stand)}</span>` : "")}`;
}

async function agent() {
  const d = await api("api/si/agent");
  laufband(d.laeuft);
  const start = (art, text) => `<li><span class="text"><b>${LAUFNAME[art]}</b><br><span class="leise">${text} ${d.zeitplanAktiv ? `Nächster Termin: ${zeit(d.naechste[art])}.` : "Zeitplan ist noch nicht eingeschaltet."}</span></span>${darf("redaktion") ? `<button class="knopf hell schmal" data-post="api/si/lauf" data-daten='{"art":"${art}"}' ${d.laeuft ? "disabled" : ""}>Jetzt starten</button>` : ""}</li>`;
  return `<dl class="werte"><div><dt>Kosten heute</dt><dd>${geld(d.kosten.tag)}<small>Limit ${geld(d.kosten.limit.jeTag)}</small></dd></div><div><dt>Kosten diesen Monat</dt><dd>${geld(d.kosten.monat)}<small>Limit ${geld(d.kosten.limit.jeMonat)}</small></dd></div><div><dt>Limit je Lauf</dt><dd>${geld(d.kosten.limit.jeLauf)}<small>danach hört der Lauf auf</small></dd></div></dl>
    <div class="zwei">${feld("Läufe starten", `<ul class="liste">${start("taeglich", "Google-Zahlen, Live-Seite, KI-Suche, geplante Seiten.")}${start("woechentlich", "Suchbegriffe, Wettbewerb, Ideen, Entwürfe, Bericht.")}${start("monatlich", "Ladezeiten, alte Seiten, neue Themen, Bericht.")}</ul>`)}
    ${feld("Module", `<ul class="liste">${d.module.map((m) => `<li><span class="text"><b>${esc(m.name)}</b><br><span class="leise">${esc(m.was)}${m.zuletzt ? `. Zuletzt: ${esc(m.zuletzt.text)}` : ""}</span></span><span class="leise">${m.zuletzt ? zeit(m.zuletzt.zeit) : "noch nie"}</span></li>`).join("")}</ul>`)}</div>
    ${feld("Protokoll", tabelle(["Lauf", "Start", "Dauer", "Ausgelöst von", "Ergebnis", ">Kosten"], d.laeufe.map((l) => `<tr>${td(`<button class="wie-link" data-lauf="${l.id}">${esc(LAUFNAME[l.art] ?? l.art)}</button><div data-protokoll="${l.id}" hidden></div>`)}${td(zeit(l.start))}${td(l.ende ? `${zahl((new Date(l.ende) - new Date(l.start)) / 1000)} s` : "")}${td(esc(l.ausloeser))}${td(marke(STAND[l.status], statusArt[l.status]))}${td(geld(l.dollar), true)}</tr>`), "Noch kein Lauf."))}
    ${feld("Verbrauch der letzten 30 Tage", tabelle(["Aufgabe", "Dienst", ">Anfragen", ">Eingabe", ">Ausgabe", ">Kosten"], d.verbrauch.map((v) => `<tr>${td(esc(v.modul))}${td(`${esc(v.dienst)}, ${esc(v.modell)}`)}${td(zahl(v.n), true)}${td(zahl(v.eingabe), true)}${td(zahl(v.ausgabe), true)}${td(geld(v.dollar), true)}</tr>`), "Noch kein Verbrauch."))}`;
}

/* ---------- Anzeigen und Reagieren ---------- */

const ort = () => {
  const [bereich, id] = location.hash.slice(1).split("/");
  return { bereich: BEREICHE[bereich] ? bereich : "uebersicht", id: /^\d+$/.test(id ?? "") ? id : null };
};

let reihe = 0;
async function zeigen({ ruhig = false } = {}) {
  const { bereich, id } = ort();
  const nr = ++reihe;
  document.querySelectorAll("#reiter button").forEach((b) => (b.dataset.ziel === bereich ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  /* Am Handy ist die Leiste breiter als der Bildschirm: den gewählten Reiter ins Bild holen */
  const reiter = $("#reiter [aria-current]");
  for (let el = reiter?.parentElement; el && el !== document.body; el = el.parentElement)
    if (el.scrollWidth > el.clientWidth) el.scrollLeft = reiter.offsetLeft - (el.clientWidth - reiter.offsetWidth) / 2;
  if (!ruhig) $("#inhalt").innerHTML = `<p class="leise">Lädt …</p>`;
  try {
    const html = await BEREICHE[bereich][1](id);
    if (nr === reihe) $("#inhalt").innerHTML = html;
  } catch (e) {
    if (nr === reihe) $("#inhalt").innerHTML = feld("Das hat nicht geklappt", `<p>${esc(e.message)}</p>`);
  }
}

let takt;
function laufband(an) {
  $("#laufband").hidden = !an;
  clearInterval(takt);
  if (!an) return;
  takt = setInterval(async () => {
    const { laeuft } = await api("api/si/agent").catch(() => ({ laeuft: true }));
    if (laeuft) return;
    laufband(false);
    melden("Der Agent ist fertig.");
    /* Wer gerade tippt, verliert seinen Text nicht */
    if (!document.activeElement?.closest("form")) zeigen({ ruhig: true });
  }, 2500);
}

/* Die Live-Prüfung ist kein Lauf des Agenten: Sie hat ihren eigenen Stand */
let pruefTakt;
function pruefband(an) {
  clearInterval(pruefTakt);
  if (!an) return;
  pruefTakt = setInterval(async () => {
    const { laeuft } = await api("api/pruefung").catch(() => ({ laeuft: true }));
    if (laeuft) return;
    clearInterval(pruefTakt);
    melden("Die Prüfung ist fertig.");
    if (!document.activeElement?.closest("form")) zeigen({ ruhig: true });
  }, 5000);
}

async function senden(pfad, daten, weiter) {
  const a = await api(pfad, daten);
  if (pfad === "api/pruefen") {
    pruefband(true);
    melden("Die Prüfung läuft. Sie dauert einige Minuten.");
    return zeigen({ ruhig: true });
  }
  if (a.gestartet) {
    laufband(true);
    return melden("Gestartet. Das dauert einen Moment.");
  }
  melden(a.pfad ? `${a.dauer ?? "Die Seite ist in etwa 20 Minuten online"}: ${a.pfad}` : "Gespeichert.");
  if (weiter === "inhalt" && a.id) return void (location.hash = `inhalte/${a.id}`);
  await zeigen({ ruhig: true });
}

document.addEventListener("click", async (e) => {
  const k = e.target.closest("button");
  if (!k) return;
  if (k.dataset.tage) {
    tage = Number(k.dataset.tage);
    await zeigen({ ruhig: true });
    return $(`[data-tage="${tage}"]`)?.focus();
  }
  const { ziel, inhalt, post, daten, frage, weiter, wartet, lauf, fassung, von } = k.dataset;
  try {
    if (ziel) location.hash = ziel;
    else if (inhalt) location.hash = `inhalte/${inhalt}`;
    else if (lauf) {
      const el = $(`[data-protokoll="${lauf}"]`);
      if (el.hidden) {
        const { protokoll } = await api(`api/si/laeufe/${lauf}`);
        el.innerHTML = `<ul class="punkte klein">${protokoll.map((p) => `<li>${p.stufe === "info" ? "" : marke(p.stufe, p.stufe === "fehler" ? "schlecht" : "warn")} <b>${esc(p.modul)}:</b> ${esc(p.text)}</li>`).join("") || "<li>Keine Einträge.</li>"}</ul>`;
      }
      el.hidden = !el.hidden;
    } else if (fassung) {
      const v = await api(`api/si/inhalte/${von}/fassung/${fassung}`);
      $(".entwurf").outerHTML = `<p class="kasten warn">Sie sehen Fassung ${esc(v.version)} vom ${zeit(v.zeit)}, nicht die neueste.</p>${entwurfHtml(v.daten)}`;
      scrollTo({ top: 0 });
    } else if (post) {
      if (frage && !confirm(frage)) return;
      k.disabled = true;
      if (wartet) melden(wartet);
      await senden(post, JSON.parse(daten || "{}"), weiter);
    }
  } catch (f) {
    melden(f.message, true);
  } finally {
    if (k.isConnected) k.disabled = false;
  }
});

document.addEventListener("pointerover", (e) => {
  const ziel = e.target.closest?.(".saeulen");
  for (const o of document.querySelectorAll(".saeulen output")) o.textContent = (o.closest(".saeulen") === ziel && e.target.closest("[data-wert]")?.dataset.wert) || o.dataset.ruhe;
});

document.addEventListener("submit", async (e) => {
  const f = e.target.closest("[data-form]");
  if (!f) return;
  e.preventDefault();
  const knopf = $("button:not([type=button])", f);
  knopf.disabled = true;
  try {
    const d = Object.fromEntries(new FormData(f));
    if (f.dataset.json) {
      try {
        d[f.dataset.json] = JSON.parse(d[f.dataset.json]);
      } catch {
        throw new Error("Der Text ist kein gültiges JSON. Meist fehlt ein Komma oder ein Anführungszeichen.");
      }
    }
    if (f.contains(document.activeElement)) document.activeElement.blur();
    await senden(f.dataset.form, d);
  } catch (x) {
    melden(x.message, true);
  } finally {
    if (knopf.isConnected) knopf.disabled = false;
  }
});

addEventListener("hashchange", async () => {
  await zeigen();
  scrollTo({ top: 0 });
  $("#inhalt").focus({ preventScroll: true });
});

$("#reiter").innerHTML = Object.entries(BEREICHE).map(([s, [name]]) => `<button type="button" data-ziel="${s}">${esc(name)}</button>`).join("");
ich = await api("api/info").catch(() => ich);
$("#wer").textContent = ich.rolle === "ansicht" ? "Nur Ansicht" : `${ich.name}, ${{ redaktion: "Redaktion", freigabe: "darf freigeben" }[ich.rolle]}`;
await zeigen();
