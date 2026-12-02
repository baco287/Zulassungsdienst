/*
 * KI-Sachbearbeiter – Oberfläche des Admin-Bereichs.
 *
 * Holt Daten von daten.php (nur lesen) und schickt Aktionen an aktion.php (POST mit JSON,
 * Kopfzeile X-KZP-CSRF). Dokumente kommen als Bild oder PDF von dokument.php. Die Wörter für
 * Zustand, Marken, Hinweise und nächste Schritte kommen fertig vom Server (intern/sachbearbeiter/
 * Akte.php, Verwaltung.php); hier wird nur angezeigt.
 *
 * SICHERHEIT: Namen, Anmerkungen und alle aus Dokumenten gelesenen Angaben stammen von Unbekannten.
 * Sie werden ausschließlich als Text eingesetzt (textContent bzw. value) – in dieser Datei gibt es
 * kein innerHTML und keine Adressen aus Daten. Die strenge Content-Security-Policy der Seite
 * verbietet zusätzlich jedes Inline-Skript.
 *
 * WER BEARBEITET: Der Login ist für alle gleich. Die Seite fragt deshalb einmal nach dem Namen der
 * Person, merkt ihn im Browser und sendet ihn mit jeder Aktion mit – Bestätigungen, Korrekturen und
 * das Öffnen einer Akte stehen mit diesem Namen im Protokoll. (Derselbe Merker wie im E-Mail-Assistenten.)
 */
(function () {
  'use strict';

  var MERK_SCHLUESSEL = 'kzp-assistent-bearbeiter';
  var NEU_LADEN_MS = 60000;
  var ZOOM = [100, 150, 200, 300];

  var LEER_TEXT = {
    offen: 'Keine offenen Aufträge.',
    neu: 'Keine neuen Aufträge.',
    nicht_analysiert: 'Alles ist ausgewertet.',
    vorgeprueft: 'Noch kein Auftrag ist vollständig vorgeprüft.',
    unvollstaendig: 'Bei keinem Auftrag fehlen Unterlagen.',
    widerspruch: 'Kein Auftrag mit Widerspruch.',
    mitarbeiter: 'Nichts von Hand zu klären.',
    abgeschlossen: 'Noch keine abgeschlossene Prüfung.'
  };

  var STAND_FARBE = {
    vorhanden: 'gruen', fehlend: 'rot', unleserlich: 'rot', widerspruechlich: 'rot', nicht_erforderlich: 'grau', manuell: 'gelb',
    erkannt: 'blau', unsicher: 'gelb', bestaetigt: 'gruen', korrigiert: 'gruen', leer: 'grau', fehlt: 'rot', abweichend: 'rot'
  };

  var zustand = {
    csrf: '',
    start: null,
    reiter: 'auftraege',
    filter: 'offen',
    seite: 1,
    akteId: 0,
    akte: null,
    dateiId: 0,
    zoom: 0,
    drehung: 0,
    bearbeiter: '',
    beschaeftigt: false,
    abholen: false,
    abholenAb: 0
  };

  function $(id) { return document.getElementById(id); }

  // -- Bausteine für die Anzeige ----------------------------------------------

  function el(tag, eigenschaften, kinder) {
    var knoten = document.createElement(tag);
    var name, wert, k;
    for (name in eigenschaften || {}) {
      wert = eigenschaften[name];
      if (wert === null || wert === undefined || wert === false) { continue; }
      if (name === 'klasse') { knoten.className = wert; }
      else if (name === 'text') { knoten.textContent = wert; }
      else if (name === 'daten') { for (k in wert) { knoten.dataset[k] = wert[k]; } }
      else { knoten.setAttribute(name, wert === true ? '' : String(wert)); }
    }
    (kinder || []).forEach(function (kind) {
      if (kind !== null && kind !== undefined && kind !== false) { knoten.append(kind); }
    });
    return knoten;
  }

  function absatz(text, klasse) { return el('p', { text: text, klasse: klasse || null }); }

  function marke(text, farbe) { return el('span', { klasse: 'marke-klein', text: text, daten: { farbe: farbe || 'grau' } }); }

  function marken(liste) {
    return el('span', { klasse: 'marken' }, (liste || []).map(function (m) { return marke(m.text, m.farbe); }));
  }

  function knopf(text, klasse, beiKlick) {
    var b = el('button', { type: 'button', klasse: 'knopf ' + (klasse || ''), text: text });
    b.addEventListener('click', beiKlick);
    return b;
  }

  function kasten(titel, kinder, klasse) {
    return el('section', { klasse: 'teil ' + (klasse || '') }, [el('h2', { text: titel })].concat(kinder));
  }

  var GELD = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var GELD_FEIN = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'USD', minimumFractionDigits: 4, maximumFractionDigits: 4 });

  function dollar(betrag) {
    var b = Number(betrag) || 0;
    return (b > 0 && b < 0.1 ? GELD_FEIN : GELD).format(b);
  }

  function zeitTeile(sekunden) {
    var d = new Date(sekunden * 1000);
    var ort = { timeZone: 'Europe/Berlin' };
    return {
      tag: d.toLocaleDateString('de-DE', Object.assign({ day: '2-digit', month: '2-digit', year: 'numeric' }, ort)),
      uhr: d.toLocaleTimeString('de-DE', Object.assign({ hour: '2-digit', minute: '2-digit' }, ort))
    };
  }

  function zeitKurz(sekunden) {
    if (!sekunden) { return ''; }
    var t = zeitTeile(sekunden);
    var heute = zeitTeile(Date.now() / 1000);
    return t.tag === heute.tag ? t.uhr : t.tag.slice(0, 6) + ' ' + t.uhr;
  }

  function zeitLang(sekunden) {
    if (!sekunden) { return ''; }
    var t = zeitTeile(sekunden);
    return t.tag + ', ' + t.uhr + ' Uhr';
  }

  function groesse(bytes) {
    if (bytes < 1024 * 1024) { return Math.max(1, Math.round(bytes / 1024)) + ' KB'; }
    return (bytes / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';
  }

  // -- Rückmeldungen -----------------------------------------------------------

  var meldungUhr = 0;

  function melde(text, fehler) {
    var m = $('meldung');
    m.textContent = text;
    m.dataset.art = fehler ? 'fehler' : 'ok';
    m.hidden = false;
    window.clearTimeout(meldungUhr);
    meldungUhr = window.setTimeout(function () { m.hidden = true; }, fehler ? 8000 : 4000);
  }

  function rueckmeldung(knoten, text, fehler) {
    knoten.textContent = text;
    knoten.dataset.art = fehler ? 'fehler' : 'ok';
  }

  /** Zeigt den Dialog und liefert den Wert des gewählten Knopfes (Escape: null). */
  function dialog(o) {
    return new Promise(function (fertig) {
      var d = $('dialog');
      var form = $('dialog-form');
      var erledigt = false;

      function schliesse(wert) {
        if (erledigt) { return; }
        erledigt = true;
        d.removeEventListener('cancel', abbruch);
        form.removeEventListener('submit', absenden);
        if (typeof d.close === 'function' && d.open) { d.close(); } else { d.removeAttribute('open'); }
        fertig(wert);
      }
      function abbruch(ereignis) { ereignis.preventDefault(); schliesse(null); }
      function absenden(ereignis) {
        ereignis.preventDefault();
        var standard = o.knoepfe.filter(function (k) { return k.standard; })[0];
        schliesse(standard ? standard.wert : null);
      }

      $('dialog-titel').textContent = o.titel;
      $('dialog-inhalt').replaceChildren.apply($('dialog-inhalt'), o.inhalt || []);
      var knoepfe = o.knoepfe.map(function (k) {
        var b = el('button', { type: k.standard ? 'submit' : 'button', klasse: 'knopf' + (k.art ? ' knopf--' + k.art : ''), text: k.text });
        if (!k.standard) { b.addEventListener('click', function () { schliesse(k.wert); }); }
        return b;
      });
      $('dialog-knoepfe').replaceChildren.apply($('dialog-knoepfe'), knoepfe);

      d.addEventListener('cancel', abbruch);
      form.addEventListener('submit', absenden);
      if (typeof d.showModal === 'function') { d.showModal(); } else { d.setAttribute('open', ''); }
      (o.fokus || knoepfe[0]).focus();
    });
  }

  function rueckfrage(titel, texte, jaText, art) {
    return dialog({
      titel: titel,
      inhalt: texte.map(function (t) { return typeof t === 'string' ? absatz(t) : t; }),
      knoepfe: [
        { text: 'Abbrechen', wert: false },
        { text: jaText, wert: true, art: art || 'haupt', standard: true }
      ]
    }).then(function (wert) { return wert === true; });
  }

  /** Fragt nach einem kurzen Text (Begründung); liefert ihn oder null. */
  function frageText(titel, erklaerung, platzhalter, jaText) {
    var feld = el('input', { klasse: 'eingabe', type: 'text', maxlength: '200', placeholder: platzhalter, autocomplete: 'off' });
    return dialog({
      titel: titel,
      inhalt: [absatz(erklaerung), feld],
      fokus: feld,
      knoepfe: [
        { text: 'Abbrechen', wert: false },
        { text: jaText, wert: true, art: 'haupt', standard: true }
      ]
    }).then(function (wert) { return wert === true ? feld.value.trim() : null; });
  }

  // -- Wer bearbeitet ----------------------------------------------------------

  function setzeBearbeiter(name) {
    zustand.bearbeiter = name;
    $('wer-name').textContent = name || 'noch niemand';
    try { window.localStorage.setItem(MERK_SCHLUESSEL, name); } catch (e) { /* privater Modus: gilt dann nur für diese Sitzung */ }
    // Für eingebettete Bilder und PDFs: Dort lässt sich keine Kopfzeile mitschicken.
    document.cookie = 'kzp_bearbeiter=' + encodeURIComponent(name) + '; path=/assistent/sachbearbeiter/; max-age=2592000; samesite=strict'
      + (window.location.protocol === 'https:' ? '; secure' : '');
  }

  function frageBearbeiter() {
    var feld = el('input', { klasse: 'eingabe', type: 'text', maxlength: '40', autocomplete: 'name', value: zustand.bearbeiter });
    return dialog({
      titel: 'Wer bearbeitet gerade?',
      inhalt: [absatz('Der Login ist für alle gleich. Damit nachvollziehbar bleibt, wer eine Akte geöffnet, etwas bestätigt oder geändert hat, steht Ihr Name im Protokoll jeder Akte.'), feld],
      fokus: feld,
      knoepfe: [
        { text: 'Abbrechen', wert: false },
        { text: 'Übernehmen', wert: true, art: 'haupt', standard: true }
      ]
    }).then(function (wert) {
      var name = feld.value.replace(/\s+/g, ' ').trim();
      if (wert === true && name !== '') { setzeBearbeiter(name); return true; }
      return false;
    });
  }

  function mitBearbeiter() {
    return zustand.bearbeiter !== '' ? Promise.resolve(true) : frageBearbeiter();
  }

  // -- Netz --------------------------------------------------------------------

  function antwortAlsJson(antwort) {
    return antwort.json().catch(function () { return null; }).then(function (daten) {
      if (daten === null || typeof daten !== 'object') {
        return { ok: false, fehler: antwort.status === 401 ? 'Bitte neu anmelden (Seite neu laden).' : 'Der Server hat nicht wie erwartet geantwortet (HTTP ' + antwort.status + ').' };
      }
      return daten;
    });
  }

  function hole(was, parameter) {
    var adresse = 'daten.php?was=' + encodeURIComponent(was);
    for (var name in parameter || {}) { adresse += '&' + encodeURIComponent(name) + '=' + encodeURIComponent(parameter[name]); }
    return fetch(adresse, {
      method: 'GET', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Accept': 'application/json', 'X-KZP-Bearbeiter': encodeURIComponent(zustand.bearbeiter) }
    }).then(antwortAlsJson, function () { return { ok: false, fehler: 'Keine Verbindung zum Server.' }; });
  }

  function sende(aktion, daten) {
    var koerper = Object.assign({ aktion: aktion, bearbeiter: zustand.bearbeiter }, daten || {});
    return fetch('aktion.php', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-KZP-CSRF': zustand.csrf },
      body: JSON.stringify(koerper)
    }).then(antwortAlsJson, function () { return { ok: false, fehler: 'Keine Verbindung zum Server. Bitte den Stand prüfen, bevor Sie es noch einmal versuchen.' }; });
  }

  /**
   * Führt eine Aktion aus und zeigt das Ergebnis. Verlangt den Namen der Person; fragt bei einer
   * Rückfrage des Servers („bestaetigen“) nach und sendet dann mit „trotzdem“ noch einmal.
   */
  function tue(aktion, daten, danach) {
    if (zustand.beschaeftigt) {
      melde('Einen Augenblick – die vorige Aktion läuft noch. Bitte danach noch einmal klicken.', true);
      return Promise.resolve(null);
    }
    return mitBearbeiter().then(function (ok) {
      if (!ok) { return null; }
      zustand.beschaeftigt = true;
      document.body.dataset.beschaeftigt = '1';
      return sende(aktion, daten).then(function (antwort) {
        zustand.beschaeftigt = false;
        delete document.body.dataset.beschaeftigt;
        if (antwort.neu_laden) { melde(antwort.fehler, true); return antwort; }
        if (!antwort.ok && antwort.bestaetigen) {
          return rueckfrage('Bitte prüfen', [antwort.fehler], 'Trotzdem', 'haupt').then(function (ja) {
            return ja ? tue(aktion, Object.assign({}, daten, { trotzdem: true }), danach) : antwort;
          });
        }
        if (!antwort.ok && antwort.hindernisse) {
          dialog({
            titel: 'Noch nicht abschließbar',
            inhalt: [absatz(antwort.fehler), el('ul', null, antwort.hindernisse.map(function (h) { return el('li', { text: h }); }))],
            knoepfe: [{ text: 'Verstanden', wert: true, art: 'haupt', standard: true }]
          });
          return antwort;
        }
        melde(antwort.ok ? (antwort.meldung || 'Erledigt.') : (antwort.fehler || 'Das hat nicht geklappt.'), !antwort.ok);
        if (danach) { danach(antwort); }
        return antwort;
      });
    });
  }

  // -- Kopf: Zustand -----------------------------------------------------------

  function setzeBalken(id, wert, grenze) {
    var anteil = grenze > 0 ? Math.min(1, wert / grenze) : (wert > 0 ? 1 : 0);
    var balken = $(id);
    balken.firstElementChild.style.width = Math.round(anteil * 100) + '%';
    balken.dataset.stufe = anteil >= 1 ? 'voll' : (anteil >= 0.8 ? 'knapp' : '');
  }

  function setzeSchalter(id, wortId, an, wortAn, wortAus) {
    var s = $(id);
    s.setAttribute('aria-checked', an ? 'true' : 'false');
    s.disabled = false;
    $(wortId).textContent = an ? wortAn : wortAus;
  }

  function zeigeStart(start) {
    zustand.start = start;
    zustand.csrf = start.csrf;
    var aktiv = start.annahme && start.ki.bereit;
    $('stand').dataset.art = aktiv ? 'aktiv' : (start.annahme || start.ki.ki_aktiv ? 'achtung' : 'pausiert');
    $('stand-satz').textContent = start.satz;
    var zusatz = [];
    if (start.eingang_wartend > 0) { zusatz.push(start.eingang_wartend === 1 ? 'Ein Eingang wartet auf das Einsortieren.' : start.eingang_wartend + ' Eingänge warten auf das Einsortieren.'); }
    if (start.letzter_lauf) { zusatz.push('Letzter Lauf: ' + zeitKurz(start.letzter_lauf.start) + (start.letzter_lauf.hinweis ? ' (' + start.letzter_lauf.hinweis + ')' : '') + '.'); }
    if ((start.annahme || start.ki.ki_aktiv) && !start.zeitauftrag_laeuft) { zusatz.push('Der Zeitauftrag hat seit über einem Tag nicht geprüft – abgeholt wird nur, solange diese Seite offen ist.'); }
    $('stand-zusatz').textContent = zusatz.join(' ');
    setzeSchalter('annahme-schalter', 'annahme-wort', start.annahme, 'Annahme an', 'Annahme aus');
    setzeSchalter('ki-schalter', 'ki-wort', start.ki.ki_aktiv, 'KI-Auswertung an', 'KI-Auswertung aus');
    $('heute-wert').textContent = dollar(start.ki.heute_usd) + ' von ' + dollar(start.ki.limit_tag_usd);
    $('monat-wert').textContent = dollar(start.ki.monat_usd) + ' von ' + dollar(start.ki.limit_monat_usd);
    setzeBalken('heute-balken', start.ki.heute_usd, start.ki.limit_tag_usd);
    setzeBalken('monat-balken', start.ki.monat_usd, start.ki.limit_monat_usd);
    $('offen-zahl').textContent = String(start.zaehler.offen);
    $('lauf-info').textContent = zustand.abholen ? 'Neue Eingänge werden abgeholt …' : 'Neue Aufträge holt diese Seite beim Öffnen selbst ab.';
    zeigeFilter();
    fuelleEinstellungen();
  }

  function ladeStart() {
    return hole('start').then(function (start) {
      if (!start.ok) { $('stand-satz').textContent = start.fehler || 'Der Stand konnte nicht geladen werden.'; return null; }
      zeigeStart(start);
      return start;
    });
  }

  /**
   * Holt ab, was bereitliegt (neue Eingänge, wartende Dateien) – ohne auf den Zeitauftrag zu warten,
   * den GitHub nur einige Male am Tag startet. Läuft im Hintergrund; danach zeigen Kopf und Liste den
   * neuen Stand. Hat ein Versuch nichts gebracht (etwa ein nicht lesbarer Eingang), ruht das zehn Minuten.
   */
  function holeAb() {
    if (zustand.abholen || zustand.beschaeftigt || !zustand.start || !zustand.start.abholen_noetig || Date.now() < zustand.abholenAb) {
      return Promise.resolve(false);
    }
    zustand.abholen = true;
    $('lauf-info').textContent = 'Neue Eingänge werden abgeholt …';
    return sende('abholen', {}).then(function (antwort) {
      zustand.abholen = false;
      var getan = antwort.ok === true && antwort.getan === true;
      zustand.abholenAb = Date.now() + (getan ? 0 : 600000);
      if (getan && antwort.meldung) { melde(antwort.meldung, false); }
      return ladeStart().then(function () {
        if (!getan) { return false; }
        if (zustand.akteId !== 0) { return ladeAkte(false).then(function () { return true; }); }
        if (zustand.reiter === 'auftraege') { return ladeListe().then(function () { return true; }); }
        return true;
      });
    });
  }

  // -- Liste -------------------------------------------------------------------

  function zeigeFilter() {
    var start = zustand.start;
    var knoepfe = Object.keys(start.filter).map(function (schluessel) {
      var zahl = start.zaehler[schluessel];
      var b = el('button', { type: 'button', klasse: 'chip', 'aria-pressed': zustand.filter === schluessel ? 'true' : 'false', text: start.filter[schluessel] + ' (' + zahl + ')' });
      b.addEventListener('click', function () { zustand.filter = schluessel; zustand.seite = 1; zeigeFilter(); ladeListe(); });
      return b;
    });
    $('filter').replaceChildren.apply($('filter'), knoepfe);
  }

  function ladeListe() {
    return hole('liste', { filter: zustand.filter, seite: zustand.seite }).then(function (liste) {
      var ul = $('liste');
      if (!liste.ok) { ul.replaceChildren(); $('liste-leer').hidden = false; $('liste-leer').textContent = liste.fehler || 'Die Liste konnte nicht geladen werden.'; return; }
      ul.replaceChildren.apply(ul, liste.eintraege.map(function (e) {
        var b = el('button', { type: 'button', klasse: 'eintrag' }, [
          el('span', { klasse: 'eintrag__von', text: e.name !== '' ? e.name : 'Ohne Namen' }),
          el('span', { klasse: 'eintrag__zeit', text: zeitKurz(e.eingang_am) }),
          el('span', { klasse: 'eintrag__betreff', text: e.vorgang_name + ' · ' + e.referenz + ' · ' + (e.dateien === 1 ? '1 Datei' : e.dateien + ' Dateien') }),
          el('span', { klasse: 'eintrag__kurz', text: e.satz }),
          marken(e.marken)
        ]);
        b.addEventListener('click', function () { oeffneAkte(e.id, true); });
        return el('li', null, [b]);
      }));
      zustand.seite = liste.seite;
      $('liste-leer').hidden = liste.eintraege.length > 0;
      $('liste-leer').textContent = LEER_TEXT[zustand.filter] || 'Keine Aufträge.';
      $('blaettern').hidden = liste.seiten <= 1;
      $('liste-seite').textContent = 'Seite ' + liste.seite + ' von ' + liste.seiten;
      $('liste-neuere').disabled = liste.seite <= 1;
      $('liste-aeltere').disabled = liste.seite >= liste.seiten;
    });
  }

  // -- Akte --------------------------------------------------------------------

  function oeffneAkte(id, mitVerlauf) {
    mitBearbeiter().then(function (ok) {
      if (!ok) { return; }
      zustand.akteId = id;
      zustand.dateiId = 0;
      zustand.zoom = 0;
      zustand.drehung = 0;
      if (mitVerlauf) { window.history.pushState({ akte: id }, '', '#akte-' + id); }
      $('liste-ansicht').hidden = true;
      $('akte-ansicht').hidden = false;
      $('akte').replaceChildren(absatz('Akte wird geladen …', 'leer'));
      ladeAkte(true);
    });
  }

  function schliesseAkte() {
    zustand.akteId = 0;
    zustand.akte = null;
    $('akte-ansicht').hidden = true;
    $('liste-ansicht').hidden = false;
    ladeStart().then(ladeListe);
  }

  function ladeAkte(nachOben) {
    var id = zustand.akteId;
    var scroll = window.scrollY;
    return hole('akte', { id: id }).then(function (akte) {
      if (zustand.akteId !== id) { return; }
      if (!akte.ok) {
        $('akte').replaceChildren(absatz(akte.fehler || 'Die Akte konnte nicht geladen werden.', 'leer'));
        return;
      }
      zustand.akte = akte;
      if (!akte.dateien.some(function (d) { return d.id === zustand.dateiId; })) {
        zustand.dateiId = akte.dateien.length > 0 ? akte.dateien[0].id : 0;
      }
      zeigeAkte();
      if (nachOben) { $('akte').focus({ preventScroll: true }); window.scrollTo(0, 0); } else { window.scrollTo(0, scroll); }
    });
  }

  function neu() { return ladeAkte(false).then(function () { ladeStart(); }); }

  function zeile(name, wert) {
    return wert === '' || wert === null || wert === undefined ? null : el('div', { klasse: 'zeile' }, [el('dt', { text: name }), el('dd', { text: wert })]);
  }

  function zeigeAkte() {
    var akte = zustand.akte;
    var a = akte.auftrag;
    var teile = [];

    teile.push(el('div', { klasse: 'akte__kopf' }, [
      el('h1', { text: (a.vorgang_name || a.leistung || 'Vorgang offen') + ' · ' + a.referenz }),
      marken(a.marken),
      absatz('Eingegangen ' + zeitLang(a.eingang_am) + '. Akte und Dokumente werden am ' + zeitTeile(a.loeschen_ab).tag + ' gelöscht.'
        + (a.abgeschlossen ? ' Abgeschlossen von ' + a.abgeschlossen_von.replace(/^[^:]*:/, '') + ' am ' + zeitLang(a.abgeschlossen_am) + '.' : ''), 'klein')
    ]));

    if (a.test) { teile.push(el('div', { klasse: 'banner' }, [el('strong', { text: 'Testauftrag. ' }), 'Alle Dokumente sind künstlich – kein Kunde, keine echten Daten.'])); }

    // Auftrag und nächste Schritte nebeneinander.
    var vorgangWahl = el('select', { klasse: 'eingabe eingabe--schmal', 'aria-label': 'Vorgang' }, [el('option', { value: '', text: '– Vorgang wählen –' })].concat(
      Object.keys(akte.vorgaenge).map(function (v) { return el('option', { value: v, text: akte.vorgaenge[v], selected: v === a.vorgang }); })));
    vorgangWahl.disabled = a.abgeschlossen;
    vorgangWahl.addEventListener('change', function () {
      if (vorgangWahl.value === '') { return; }
      tue('vorgang', { auftrag_id: a.id, vorgang: vorgangWahl.value }, neu);
    });
    var auftragKasten = kasten('Auftrag', [
      el('dl', { klasse: 'zeilen' }, [
        zeile('Auftraggeber', a.name),
        zeile('Kundenart', a.kundenart_name),
        zeile('E-Mail', a.email),
        zeile('Telefon', a.telefon),
        zeile('PLZ / Ort', (a.plz + ' ' + a.ort).trim()),
        zeile('Fahrzeug (Angabe des Kunden)', a.fahrzeug),
        zeile('Leistung im Formular', a.leistung),
        zeile('Anmerkung', a.anmerkung)
      ]),
      el('label', { klasse: 'feld' }, [el('span', { klasse: 'feld__name', text: 'Vorgang für die Prüfung' }), vorgangWahl]),
      akte.eingaenge.length > 1 || akte.eingaenge.some(function (e) { return e.abweichender_name; })
        ? el('ul', { klasse: 'eingaenge klein' }, akte.eingaenge.map(function (e) {
          return el('li', { text: zeitKurz(e.eingang_am) + ' · ' + e.art_name + ' · ' + (e.dateien === 1 ? '1 Datei' : e.dateien + ' Dateien')
            + (e.abweichender_name ? ' · anderer Name: ' + e.name + ' – Zuordnung prüfen' : ''), klasse: e.abweichender_name ? 'warn' : null });
        }))
        : null
    ]);
    var schritte = kasten(a.abgeschlossen ? 'Vorprüfung abgeschlossen' : 'Empfohlene nächste Schritte', [
      a.abgeschlossen
        ? absatz('Zum Ändern die Prüfung wieder öffnen.')
        : el('ol', { klasse: 'schritte' }, akte.schritte.map(function (s) { return el('li', { text: s }); })),
      absatz('Die Vorprüfung ist keine Entscheidung der Zulassungsbehörde. Formal plausibel heißt nicht gültig: eVB, IBAN und Dokumente prüft verbindlich nur die Behörde.', 'klein')
    ], 'teil--blau');
    teile.push(el('div', { klasse: 'spalten-2' }, [auftragKasten, schritte]));

    if (akte.widersprueche.length > 0) { teile.push(zeigeWidersprueche(akte)); }
    teile.push(zeigeUnterlagen(akte));
    if (akte.klaeren.length > 0 || akte.hinweise.length > 0 || akte.routine.length > 0) { teile.push(zeigeHinweise(akte)); }
    teile.push(zeigeDokumente(akte));
    if (akte.angaben.length > 0) { teile.push(zeigeAngaben(akte)); }
    teile.push(zeigeAbschluss(akte));
    teile.push(zeigeProtokoll(akte));

    // Was jemand getippt, aber noch nicht gespeichert hat, soll ein Neuaufbau der Akte nicht wegwischen
    // (er folgt auf jede Aktion). Wieder eingesetzt wird es nur, wenn der Wert auf dem Server derselbe
    // geblieben ist wie beim Tippen – sonst gilt der neue Stand.
    var getippt = {};
    Array.prototype.forEach.call($('akte').querySelectorAll('.angabe .eingabe'), function (e) {
      if (e.id && e.value !== e.dataset.original) { getippt[e.id] = { wert: e.value, original: e.dataset.original }; }
    });
    var protokollOffen = !!$('akte').querySelector('details.protokoll[open]');
    var fokus = document.activeElement && document.activeElement.id ? document.activeElement.id : '';

    $('akte').replaceChildren.apply($('akte'), teile);

    Object.keys(getippt).forEach(function (id) {
      var e = $(id);
      if (e && !e.disabled && e.dataset.original === getippt[id].original) {
        e.value = getippt[id].wert;
        e.dispatchEvent(new Event('input'));
      }
    });
    if (protokollOffen) { $('akte').querySelector('details.protokoll').open = true; }
    if (fokus !== '' && $(fokus) && $('akte').contains($(fokus))) { $(fokus).focus({ preventScroll: true }); }
  }

  function zuDatei(dateiId) {
    if (!dateiId) { return null; }
    return knopf('Dokument zeigen', 'knopf--klein knopf--leise', function () {
      zustand.dateiId = dateiId;
      zustand.zoom = 0;
      zustand.drehung = 0;
      zeigeAkte();
      var ziel = $('dokumente');
      if (ziel) { ziel.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    });
  }

  function zeigeWidersprueche(akte) {
    var a = akte.auftrag;
    return kasten('Widersprüche', akte.widersprueche.map(function (w) {
      var offen = w.geklaert === null;
      return el('div', { klasse: 'punkt', daten: { art: offen ? 'rot' : 'erledigt' } }, [
        el('p', { klasse: 'punkt__titel' }, [w.titel, ' ', marke(offen ? 'Offen' : 'Geklärt', offen ? 'rot' : 'gruen')]),
        el('ul', { klasse: 'werte' }, w.werte.map(function (wert) {
          return el('li', null, [el('code', { text: wert.wert }), ' – ' + wert.quellen.join(', '), ' ', zuDatei(wert.dateien[0])]);
        })),
        w.lesefehler ? absatz('Die Werte unterscheiden sich nur in leicht verwechselbaren Zeichen – vermutlich ein Lesefehler. Bitte am Original vergleichen und die falsche Angabe berichtigen.', 'klein') : null,
        offen
          ? (a.abgeschlossen ? null : el('div', { klasse: 'knoepfe' }, [knopf('Als geklärt markieren …', 'knopf--klein', function () {
            frageText('Widerspruch geklärt', 'Stimmt eine Angabe nicht, berichtigen Sie sie besser unten beim Dokument – dann verschwindet der Widerspruch von selbst. Ist die Abweichung in Ordnung, notieren Sie kurz, warum.', 'z. B. telefonisch mit dem Kunden geklärt', 'Als geklärt speichern')
              .then(function (notiz) { if (notiz !== null) { tue('widerspruch_klaeren', { auftrag_id: a.id, schluessel: w.schluessel, notiz: notiz }, neu); } });
          })]))
          : el('p', { klasse: 'klein' }, ['Geklärt von ' + w.geklaert.von.replace(/^[^:]*:/, '') + ' am ' + zeitLang(w.geklaert.am) + ': ' + w.geklaert.notiz + ' ',
            a.abgeschlossen ? null : knopf('Zurücknehmen', 'knopf--klein knopf--leise', function () { tue('klaerung_zurueck', { auftrag_id: a.id, schluessel: w.schluessel }, neu); })])
      ]);
    }), 'teil--rot');
  }

  function zeigeUnterlagen(akte) {
    var a = akte.auftrag;
    if (akte.unterlagen.length === 0) {
      return kasten('Unterlagen', [absatz('Für diesen Auftrag ist kein Vorgang mit hinterlegten Anforderungen gewählt. Bitte oben den Vorgang festlegen – oder die Unterlagen von Hand prüfen.')]);
    }
    var zeilen = akte.unterlagen.map(function (u) {
      var aktion = null;
      if (!a.abgeschlossen && u.von_hand) {
        aktion = knopf('Zurücknehmen', 'knopf--klein knopf--leise', function () { tue('klaerung_zurueck', { auftrag_id: a.id, schluessel: 'unterlage:' + u.id }, neu); });
      } else if (!a.abgeschlossen && u.erledigbar) {
        aktion = knopf('Erledigt …', 'knopf--klein', function () {
          frageText('Unterlage von Hand erledigen', 'Liegt „' + u.titel + '“ auf anderem Weg vor (WhatsApp, Post, Original im Büro), ist sie am Original geprüft oder für diesen Fall nicht nötig? Bitte kurz notieren.', 'z. B. per WhatsApp am 02.12. erhalten', 'Speichern')
            .then(function (notiz) { if (notiz !== null) { tue('unterlage_liegt_vor', { auftrag_id: a.id, unterlage_id: u.id, notiz: notiz }, neu); } });
        });
      }
      return el('li', { klasse: 'unterlage', daten: { stand: u.stand } }, [
        el('div', { klasse: 'unterlage__kopf' }, [
          el('span', { klasse: 'unterlage__titel', text: u.titel }),
          marke(u.stand_name, u.stand === 'vorhanden' && !u.gesehen ? 'blau' : STAND_FARBE[u.stand])
        ]),
        u.hinweis !== '' ? absatz(u.hinweis, 'klein') : null,
        u.von_hand ? absatz('Von Hand bestätigt von ' + u.von_hand.von.replace(/^[^:]*:/, '') + ' am ' + zeitLang(u.von_hand.am) + ': ' + u.von_hand.notiz, 'klein') : null,
        u.quelle !== '' ? el('p', { klasse: 'quelle', text: 'Grundlage: ' + u.quelle }) : null,
        el('div', { klasse: 'knoepfe' }, [zuDatei(u.dateien[0]), aktion])
      ]);
    });
    return kasten('Unterlagen für: ' + a.vorgang_name, [
      absatz('Regeln mit Stand ' + akte.matrix_stand.split('-').reverse().join('.') + ' – sie stehen fest in der Anforderungsmatrix und stammen nicht von der KI. Behörden weichen im Einzelnen ab; solche Punkte sind „manuell zu prüfen“. „Erkannt – noch nicht bestätigt“ heißt: Die KI hat das Dokument erkannt, aber noch kein Mitarbeiter hat es angesehen.', 'klein'),
      el('ul', { klasse: 'unterlagen' }, zeilen)
    ]);
  }

  function zeigeHinweise(akte) {
    function liste(eintraege, art) {
      return el('ul', { klasse: 'punkte' }, eintraege.map(function (e) {
        var dateiId = e.datei_id || (e.dateien && e.dateien[0]) || 0;
        return el('li', { daten: { art: art } }, [el('span', { text: e.text }), ' ', zuDatei(dateiId)]);
      }));
    }
    var kinder = [];
    if (akte.klaeren.length > 0) { kinder.push(el('h3', { text: 'Bitte klären' }), liste(akte.klaeren, 'gelb')); }
    if (akte.hinweise.length > 0) { kinder.push(el('h3', { text: 'Hinweise' }), liste(akte.hinweise, 'blau')); }
    if (akte.routine.length > 0) { kinder.push(el('h3', { text: 'Am Original zu prüfen' }), liste(akte.routine, 'grau')); }
    return kasten('Von Hand zu prüfen', kinder);
  }

  // Dokumente: links das Original, rechts die gelesenen Angaben.
  function zeigeDokumente(akte) {
    var a = akte.auftrag;
    if (akte.dateien.length === 0) {
      return el('section', { klasse: 'teil', id: 'dokumente' }, [el('h2', { text: 'Dokumente' }), absatz('Zu diesem Auftrag wurden keine Dateien hochgeladen.')]);
    }
    var datei = akte.dateien.filter(function (d) { return d.id === zustand.dateiId; })[0] || akte.dateien[0];

    var wahl = el('div', { klasse: 'dateiwahl', role: 'tablist', 'aria-label': 'Dateien des Auftrags' }, akte.dateien.map(function (d, i) {
      var name = d.dokumente.length > 0 ? d.dokumente.map(function (x) { return x.art_kurz; }).join(' + ') : 'Datei ' + (i + 1);
      var b = el('button', { type: 'button', role: 'tab', klasse: 'dateitab', 'aria-selected': d.id === datei.id ? 'true' : 'false', daten: { status: d.status } }, [
        el('span', { klasse: 'dateitab__name', text: name }),
        el('span', { klasse: 'dateitab__status', text: d.status === 'fertig' ? '' : (d.status === 'wartet' ? 'wartet' : (d.status === 'fehler' ? 'Fehler' : 'von Hand')) })
      ]);
      b.addEventListener('click', function () { zustand.dateiId = d.id; zustand.zoom = 0; zustand.drehung = 0; zeigeAkte(); });
      return b;
    }));

    return el('section', { klasse: 'teil teil--breit', id: 'dokumente' }, [
      el('h2', { text: 'Dokumente und gelesene Angaben' }),
      wahl,
      el('div', { klasse: 'pruefplatz' }, [zeigeBetrachter(datei), zeigeAngabenZuDatei(datei, a)])
    ]);
  }

  function zeigeBetrachter(datei) {
    var kinder = [];
    var original = el('a', { klasse: 'knopf knopf--klein knopf--leise', href: 'dokument.php?id=' + datei.id + '&art=original', target: '_blank', rel: 'noopener noreferrer',
      text: datei.ansicht === 'pdf' ? 'In neuem Tab öffnen' : 'Original herunterladen' });
    if (datei.ansicht === 'bild') {
      var bild = el('img', { klasse: 'betrachter__bild', src: 'dokument.php?id=' + datei.id, alt: 'Hochgeladenes Dokument: ' + datei.name, daten: { drehung: String(zustand.drehung) } });
      bild.style.width = ZOOM[zustand.zoom] + '%';
      var rahmen = el('div', { klasse: 'betrachter__rahmen', tabindex: '0', 'aria-label': 'Dokument, mit den Pfeiltasten verschiebbar' }, [bild]);
      kinder.push(el('div', { klasse: 'betrachter__leiste' }, [
        knopf('Kleiner', 'knopf--klein', function () { zustand.zoom = Math.max(0, zustand.zoom - 1); bild.style.width = ZOOM[zustand.zoom] + '%'; }),
        knopf('Größer', 'knopf--klein', function () { zustand.zoom = Math.min(ZOOM.length - 1, zustand.zoom + 1); bild.style.width = ZOOM[zustand.zoom] + '%'; }),
        knopf('Drehen', 'knopf--klein', function () { zustand.drehung = (zustand.drehung + 90) % 360; bild.dataset.drehung = String(zustand.drehung); }),
        original
      ]), rahmen);
    } else if (datei.ansicht === 'pdf') {
      kinder.push(el('div', { klasse: 'betrachter__leiste' }, [original]),
        el('iframe', { klasse: 'betrachter__pdf', src: 'dokument.php?id=' + datei.id + '&art=original', title: 'Hochgeladene PDF: ' + datei.name }));
    } else {
      kinder.push(el('div', { klasse: 'betrachter__leer' }, [absatz('Für diese Datei gibt es keine Ansicht im Browser.'), original]));
    }
    kinder.push(absatz(datei.name + ' · ' + groesse(datei.bytes), 'klein'));
    return el('div', { klasse: 'betrachter' }, kinder);
  }

  function artWahl(akte, vorwahl, beschriftung) {
    return el('select', { klasse: 'eingabe eingabe--schmal', 'aria-label': beschriftung }, [el('option', { value: '', text: '– Dokumentart wählen –' })].concat(
      Object.keys(akte.dokumentarten).filter(function (art) { return art !== 'unklar'; }).map(function (art) {
        return el('option', { value: art, text: akte.dokumentarten[art], selected: art === vorwahl });
      })));
  }

  function zeigeAngabenZuDatei(datei, a) {
    var akte = zustand.akte;
    var kinder = [];
    if (datei.status_text !== '') {
      kinder.push(el('p', { klasse: 'dateistand', text: datei.status_text, daten: { status: datei.status } }));
    }
    var gesperrt = a.abgeschlossen;

    datei.dokumente.forEach(function (dok) {
      var wahl = artWahl(akte, dok.art, 'Dokumentart');
      wahl.disabled = gesperrt;
      wahl.addEventListener('change', function () {
        if (wahl.value === '' || wahl.value === dok.art) { return; }
        rueckfrage('Dokumentart ändern?', ['Angaben, die es bei der neuen Dokumentart nicht gibt, entfallen (ihre Werte stehen danach im Protokoll).'], 'Ändern').then(function (ja) {
          if (ja) { tue('dokumentart', { dokument_id: dok.id, art: wahl.value }, neu); } else { wahl.value = dok.art; }
        });
      });
      var bestaetigen = (!gesperrt && !dok.von_hand && dok.art !== 'unklar')
        ? knopf(dok.wird_ausgelesen ? 'Dokumentart stimmt' : 'Am Original geprüft', 'knopf--klein knopf--haupt', function () {
          tue('dokument_bestaetigen', { dokument_id: dok.id, art: dok.art }, neu);
        })
        : null;
      var kopf = el('div', { klasse: 'dokument__kopf' }, [
        el('h3', { text: dok.art_name + (dok.seiten !== '' && datei.ansicht === 'pdf' ? ' (Seite ' + dok.seiten + ')' : '') }),
        el('div', { klasse: 'dokument__art' }, [wahl,
          dok.von_hand
            ? marke('Von Hand bestätigt' + (dok.bestaetigt_von !== '' ? ' (' + dok.bestaetigt_von.replace(/^[^:]*:/, '') + ')' : ''), 'gruen')
            : (dok.art === 'unklar' ? marke('Nicht erkannt', 'gelb') : (dok.erkennung === 'unsicher' ? marke('Unsicher erkannt', 'gelb') : marke('Von der KI erkannt', 'blau'))),
          bestaetigen,
          gesperrt ? null : knopf('Entfernen', 'knopf--klein knopf--leise', function () {
            rueckfrage('Dokument entfernen?', ['Der Eintrag und seine Angaben werden entfernt (die Werte stehen danach im Protokoll). Die Datei selbst bleibt in der Akte.'], 'Entfernen', 'rot')
              .then(function (ja) { if (ja) { tue('dokument_entfernen', { dokument_id: dok.id }, neu); } });
          })])
      ]);
      var teile = [kopf];
      if (dok.auffaelligkeiten.length > 0) {
        teile.push(el('ul', { klasse: 'auffaellig klein' }, dok.auffaelligkeiten.map(function (t) { return el('li', { text: t }); })));
      }
      if (!dok.wird_ausgelesen) {
        teile.push(absatz(dok.von_hand ? 'Aus dieser Dokumentart wird nichts ausgelesen. Am Original geprüft.' : 'Aus dieser Dokumentart wird nichts ausgelesen. Bitte am Original prüfen und danach „Am Original geprüft“ wählen.', 'klein'));
      } else {
        teile.push(el('div', { klasse: 'angaben' }, dok.felder.map(function (f) { return zeigeFeld(dok, f, gesperrt); })));
      }
      kinder.push(el('div', { klasse: 'dokument' }, teile));
    });

    if (!gesperrt) {
      var neuArt = artWahl(akte, '', 'Dokumentart für ein weiteres Dokument');
      var fuss = [el('div', { klasse: 'dokument__neu' }, [neuArt, knopf(datei.dokumente.length === 0 ? 'Dokumentart festlegen' : 'Weiteres Dokument in dieser Datei', 'knopf--klein', function () {
        if (neuArt.value === '') { melde('Bitte zuerst eine Dokumentart wählen.', true); return; }
        tue('dokument_anlegen', { datei_id: datei.id, art: neuArt.value }, neu);
      })])];
      var knoepfe = [];
      if (datei.von_hand_moeglich) {
        knoepfe.push(knopf('Als von Hand geprüft markieren', 'knopf--klein', function () { tue('datei_von_hand', { datei_id: datei.id }, neu); }));
      }
      if (datei.neu_auswertbar) {
        knoepfe.push(knopf('Neu auswerten', 'knopf--klein knopf--leise', function () {
          rueckfrage('Datei neu auswerten?', ['Die KI liest die Datei noch einmal. Bisherige Angaben zu dieser Datei – auch bestätigte und berichtigte – werden dabei ersetzt. Das kostet einen weiteren KI-Aufruf.'], 'Neu auswerten')
            .then(function (ja) { if (ja) { tue('neu_auswerten', { datei_id: datei.id }, neu); } });
        }));
      }
      if (knoepfe.length > 0) { fuss.push(el('div', { klasse: 'knoepfe' }, knoepfe)); }
      kinder.push(el('div', { klasse: 'dokument__fuss' }, fuss));
    }
    return el('div', { klasse: 'angabenspalte' }, kinder);
  }

  function zeigeFeld(dok, f, gesperrt) {
    var eingabe;
    if (f.typ === 'janein') {
      eingabe = el('select', { klasse: 'eingabe' }, ['', 'ja', 'nein', 'unklar'].map(function (w) {
        return el('option', { value: w, text: w === '' ? '–' : w, selected: w === f.wert });
      }));
    } else {
      eingabe = el('input', { klasse: 'eingabe', type: 'text', value: f.wert, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '200' });
    }
    eingabe.disabled = gesperrt;
    var feldId = 'f-' + dok.id + '-' + f.name;
    eingabe.id = feldId;
    eingabe.dataset.original = f.wert;

    var geprueft = f.stand === 'bestaetigt' || f.stand === 'korrigiert';
    // Bestätigt wird genau der Wert, der hier steht: Der Server lehnt ab, wenn inzwischen etwas anderes gilt.
    var stimmt = (f.id > 0 && f.wert !== '' && !geprueft && !gesperrt)
      ? knopf('Stimmt', 'knopf--klein knopf--haupt', function () { tue('feld_bestaetigen', { feld_id: f.id, wert: f.wert }, neu); })
      : null;
    // Eine Angabe, die die KI nicht lesen konnte: Wert eintragen – oder vermerken, dass sie nicht auf dem Dokument steht.
    var fehlt = (f.id > 0 && f.wert === '' && !geprueft && !gesperrt)
      ? knopf('Steht nicht drauf', 'knopf--klein', function () { tue('feld_speichern', { dokument_id: dok.id, name: f.name, wert: '' }, neu); })
      : null;
    var speichern = knopf('Speichern', 'knopf--klein knopf--haupt', function () {
      tue('feld_speichern', { dokument_id: dok.id, name: f.name, wert: eingabe.value }, neu);
    });
    speichern.hidden = true;
    function geaendert() {
      var anders = eingabe.value !== f.wert;
      speichern.hidden = !anders;
      if (stimmt) { stimmt.hidden = anders; }
      if (fehlt) { fehlt.hidden = anders; }
    }
    eingabe.addEventListener('input', geaendert);
    eingabe.addEventListener('change', geaendert);
    if (f.typ !== 'janein') {
      eingabe.addEventListener('keydown', function (ereignis) {
        if (ereignis.key === 'Enter' && !speichern.hidden) { ereignis.preventDefault(); speichern.click(); }
      });
    }

    var zusatz = [];
    if (f.fundstelle !== '') { zusatz.push('Steht bei: ' + f.fundstelle); }
    if (f.wert_ki !== '' && f.stand === 'korrigiert') { zusatz.push('KI las: ' + f.wert_ki); }
    if (geprueft && f.geprueft_von !== '') { zusatz.push(f.stand_name + ' von ' + f.geprueft_von.replace(/^[^:]*:/, '') + ', ' + zeitKurz(f.geprueft_am)); }

    return el('div', { klasse: 'angabe', daten: { stand: f.stand, kritisch: f.kritisch ? '1' : '0' } }, [
      el('label', { klasse: 'angabe__name', 'for': feldId }, [f.titel, f.kritisch ? el('span', { klasse: 'kern', text: 'Kernangabe' }) : null]),
      el('div', { klasse: 'angabe__zeile' }, [eingabe, marke(f.stand_name, STAND_FARBE[f.stand]), stimmt, fehlt, speichern]),
      f.hinweis !== '' ? el('p', { klasse: 'angabe__hinweis', text: f.hinweis }) : null,
      zusatz.length > 0 ? el('p', { klasse: 'angabe__zusatz', text: zusatz.join(' · ') }) : null
    ]);
  }

  function zeigeAngaben(akte) {
    var a = akte.auftrag;
    return kasten('Angaben im Überblick', [
      absatz('Zusammengeführt aus allen Dokumenten. „Gelesen“ heißt: von der KI abgelesen und formal plausibel – noch nicht von einem Menschen geprüft. Was der Vorgang braucht, muss vor dem Abschluss am Dokument bestätigt oder hier von Hand erledigt sein.', 'klein'),
      el('ul', { klasse: 'ueberblick' }, akte.angaben.map(function (g) {
        var aktion = null;
        if (!a.abgeschlossen && g.von_hand) {
          aktion = knopf('Zurücknehmen', 'knopf--klein knopf--leise', function () { tue('klaerung_zurueck', { auftrag_id: a.id, schluessel: 'angabe:' + g.name }, neu); });
        } else if (!a.abgeschlossen && g.offen) {
          aktion = knopf('Erledigt …', 'knopf--klein', function () {
            frageText('Angabe von Hand erledigen', '„' + g.titel + '“ ist für diesen Vorgang nötig, aber noch nicht bestätigt. Am besten die Angabe unten beim Dokument bestätigen oder eintragen. Liegt sie auf anderem Weg vor, bitte kurz notieren, woher.', 'z. B. vom Kunden am Telefon genannt, Original liegt im Büro', 'Speichern')
              .then(function (notiz) { if (notiz !== null) { tue('angabe_erledigt', { auftrag_id: a.id, name: g.name, notiz: notiz }, neu); } });
          });
        }
        return el('li', { daten: { stand: g.stand } }, [
          el('span', { klasse: 'ueberblick__name', text: g.titel }),
          el('span', { klasse: 'ueberblick__werte' }, (g.werte.length === 0 ? [el('span', { text: '–' })] : g.werte.map(function (w) {
            return el('span', { klasse: 'ueberblick__wert' }, [el('code', { text: w.wert }), el('small', { text: ' ' + w.quellen.join(', ') })]);
          })).concat(g.von_hand ? [el('small', { text: 'Von Hand erledigt von ' + g.von_hand.von.replace(/^[^:]*:/, '') + ': ' + g.von_hand.notiz })] : [])),
          el('span', { klasse: 'ueberblick__stand' }, [marke(g.stand_name, STAND_FARBE[g.stand]), aktion])
        ]);
      }))
    ]);
  }

  function zeigeAbschluss(akte) {
    var a = akte.auftrag;
    var kinder = [];
    if (a.abgeschlossen) {
      kinder.push(el('div', { klasse: 'knoepfe' }, [knopf('Wieder öffnen', '', function () { tue('wieder_oeffnen', { auftrag_id: a.id }, neu); })]));
    } else {
      if (akte.hindernisse.length > 0) {
        kinder.push(absatz('Vor dem Abschluss ist noch offen:', 'klein'), el('ul', { klasse: 'punkte' }, akte.hindernisse.map(function (h) { return el('li', { text: h, daten: { art: 'gelb' } }); })));
      } else {
        kinder.push(absatz('Alle Pflichtunterlagen liegen vor und sind von einem Mitarbeiter bestätigt, es gibt keinen offenen Widerspruch, und die Kernangaben sind bestätigt.'));
      }
      kinder.push(el('div', { klasse: 'knoepfe' }, [
        knopf('Vorprüfung abschließen', 'knopf--haupt', function () {
          tue('abschliessen', { auftrag_id: a.id }, function (antwort) { if (antwort.ok) { neu(); } });
        }),
        knopf('Jetzt prüfen', '', function () { tue('jetzt_pruefen', { auftrag_id: a.id }, neu); })
      ]));
    }
    kinder.push(el('div', { klasse: 'knoepfe knoepfe--rechts' }, [knopf('Akte und Dokumente löschen …', 'knopf--klein knopf--rot', function () {
      rueckfrage('Akte endgültig löschen?', ['Die Akte ' + a.referenz + ' wird mit allen hochgeladenen Dokumenten, Angaben und Korrekturen gelöscht. Das lässt sich nicht rückgängig machen. Die E-Mail mit dem Auftrag im Postfach bleibt.'], 'Endgültig löschen', 'rot')
        .then(function (ja) {
          if (ja) { tue('auftrag_loeschen', { auftrag_id: a.id, referenz: a.referenz }, function (antwort) { if (antwort.geloescht) { window.history.replaceState(null, '', '#'); schliesseAkte(); } }); }
        });
    })]));
    kinder.push(absatz('KI-Kosten dieser Akte: ' + dollar(akte.kosten.usd) + ' (' + akte.kosten.aufrufe + (akte.kosten.aufrufe === 1 ? ' Aufruf' : ' Aufrufe') + ').', 'klein'));
    return kasten('Abschluss', kinder);
  }

  function zeigeProtokoll(akte) {
    return el('details', { klasse: 'teil protokoll' }, [
      el('summary', { text: 'Protokoll (' + akte.protokoll.length + ')' }),
      el('ul', null, akte.protokoll.map(function (p) {
        return el('li', null, [
          el('span', { klasse: 'protokoll__zeit', text: zeitKurz(p.zeit) }),
          el('span', { klasse: 'protokoll__wer', text: p.nutzer === 'system' ? 'System' : p.nutzer.replace(/^[^:]*:/, '') }),
          el('span', { klasse: 'protokoll__text', text: p.text })
        ]);
      }))
    ]);
  }

  // -- Kosten ------------------------------------------------------------------

  function ladeKosten() {
    return hole('kosten').then(function (k) {
      var ziel = $('kosten');
      if (!k.ok) { ziel.replaceChildren(absatz(k.fehler || 'Die Kosten konnten nicht geladen werden.', 'leer')); return; }
      var groesster = Math.max.apply(null, k.je_tag.map(function (t) { return t.usd; }).concat([0.0001]));
      function kennzahl(name, wert, zusatz) {
        return el('div', { klasse: 'kennzahl' }, [el('dt', { text: name }), el('dd', null, [wert, el('small', { text: zusatz })])]);
      }
      function gruppe(titel, liste) {
        return el('div', { klasse: 'feldblock' }, [el('h3', { text: titel }), liste.length === 0 ? absatz('Noch nichts in diesem Monat.', 'klein')
          : el('ul', { klasse: 'kostenliste' }, liste.map(function (g) { return el('li', null, [el('span', { text: g.name }), el('span', { text: dollar(g.usd) + ' · ' + g.aufrufe + (g.aufrufe === 1 ? ' Aufruf' : ' Aufrufe') })]); }))]);
      }
      ziel.replaceChildren(
        el('dl', { klasse: 'kennzahlen' }, [
          kennzahl('Diesen Monat', dollar(k.stand.monat_usd), 'von ' + dollar(k.stand.limit_monat_usd) + ' · ' + k.stand.aufrufe_monat + ' Aufrufe'),
          kennzahl('Je ausgewerteter Datei', dollar(k.kosten_je_datei_usd), k.dateien_monat + (k.dateien_monat === 1 ? ' Datei' : ' Dateien')),
          kennzahl('Je Auftrag', dollar(k.kosten_je_auftrag_usd), k.auftraege_monat + (k.auftraege_monat === 1 ? ' Auftrag' : ' Aufträge')),
          kennzahl('E-Mail-Assistent, dieser Monat', dollar(k.email_assistent_monat_usd), 'dasselbe Claude-Guthaben')
        ]),
        el('div', { klasse: 'feldblock' }, [
          el('h3', { text: 'Letzte 14 Tage' }),
          el('ol', { klasse: 'tage' }, k.je_tag.map(function (t) {
            var balken = el('i');
            balken.style.height = Math.max(t.usd > 0 ? 4 : 0, Math.round(t.usd / groesster * 100)) + '%';
            return el('li', { title: t.tag.split('-').reverse().join('.') + ': ' + dollar(t.usd) + ', ' + t.aufrufe + ' Aufrufe' }, [el('span', { klasse: 'tage__balken' }, [balken]), el('span', { klasse: 'tage__name', text: t.tag.slice(8) + '.' })]);
          }))
        ]),
        el('div', { klasse: 'spalten-2' }, [gruppe('Wofür (dieser Monat)', k.je_zweck), gruppe('Welches Modell (dieser Monat)', k.je_modell)]),
        absatz('Jeder Aufruf wird mit seinen Token-Zahlen gebucht; bleibt eine Antwort aus, wird der Höchstpreis angesetzt. Preise mit Stand ' + k.preise_stand.split('-').reverse().join('.') + '.', 'klein')
      );
    });
  }

  // -- Einstellungen -----------------------------------------------------------

  function fuelleEinstellungen() {
    var start = zustand.start;
    var modell = $('modell-wahl');
    if (modell.options.length === 0) {
      Object.keys(start.modelle).forEach(function (m) { modell.append(el('option', { value: m, text: start.modelle[m] })); });
    }
    Array.prototype.forEach.call(document.querySelectorAll('[data-einstellung]'), function (feld) {
      // Was jemand gerade ändert, überschreibt das automatische Nachladen nicht.
      if (document.activeElement === feld || feld.dataset.geaendert === '1') { return; }
      var wert = start.einstellungen[feld.dataset.einstellung];
      if (feld.type === 'checkbox') { feld.checked = wert === '1'; } else { feld.value = feld.tagName === 'SELECT' ? wert : String(wert).replace('.', ','); }
    });
    $('k-testauftrag').disabled = !start.testauftrag_moeglich;
    $('technik').textContent = 'Akten werden höchstens ' + start.aufbewahrung_hoechstens + ' Tage aufbewahrt. Dokumente liegen verschlüsselt außerhalb des Web-Ordners.';
  }

  function speichereEinstellungen(form, rueckId) {
    var felder = Array.prototype.slice.call(form.querySelectorAll('[data-einstellung]'));
    var fehler = '';
    var kette = mitBearbeiter();
    felder.forEach(function (feld) {
      var schluessel = feld.dataset.einstellung;
      var wert = feld.type === 'checkbox' ? (feld.checked ? '1' : '0') : feld.value.trim();
      if (String(zustand.start.einstellungen[schluessel]).replace('.', ',') === wert.replace('.', ',')) { return; }
      kette = kette.then(function (ok) {
        if (!ok) { return false; }
        return sende('einstellung', { schluessel: schluessel, wert: wert }).then(function (antwort) {
          if (!antwort.ok) { fehler = antwort.fehler || 'Ein Wert wurde nicht angenommen.'; }
          return true;
        });
      });
    });
    kette.then(function (ok) {
      if (ok === false) { return; }
      if (fehler === '') { felder.forEach(function (feld) { delete feld.dataset.geaendert; }); }
      rueckmeldung($(rueckId), fehler !== '' ? fehler : 'Gespeichert.', fehler !== '');
      ladeStart();
    });
  }

  function zeigeSelbsttest() {
    rueckmeldung($('test-rueckmeldung'), 'Selbsttest läuft …', false);
    hole('selbsttest').then(function (t) {
      if (!t.ok) { rueckmeldung($('test-rueckmeldung'), t.fehler || 'Der Selbsttest konnte nicht laufen.', true); return; }
      rueckmeldung($('test-rueckmeldung'), '', false);
      $('selbsttest').replaceChildren.apply($('selbsttest'), t.punkte.map(function (p) {
        return el('li', { daten: { ok: p.ok ? '1' : '0' } }, [el('span', { klasse: 'pruefliste__marke', text: p.ok ? 'In Ordnung' : 'Prüfen' }), el('div', null, [el('b', { text: p.punkt }), el('span', { text: p.meldung })])]);
      }));
    });
  }

  function schalteAnnahme() {
    var an = $('annahme-schalter').getAttribute('aria-checked') !== 'true';
    if (!an) { tue('annahme_schalter', { an: false }, function () { ladeStart(); }); return; }
    var haken = el('input', { type: 'checkbox' });
    dialog({
      titel: 'Annahme echter Aufträge einschalten?',
      inhalt: [
        absatz('Ab dann wird von jedem Auftrag aus dem Formular eine verschlüsselte Kopie der Angaben und der hochgeladenen Unterlagen auf dem Webspace abgelegt – zusätzlich zur E-Mail wie bisher. Bisher wurden Unterlagen dort nicht gespeichert.'),
        el('ul', null, [
          el('li', { text: 'Die Datenschutzerklärung und die Seite „Datensicherheit“ beschreiben die Ablage und die KI-Auswertung der Unterlagen.' }),
          el('li', { text: 'Die Verträge mit Anthropic (Auftragsverarbeitung, Standardvertragsklauseln) sind geprüft und abgelegt.' }),
          el('li', { text: 'Ein Testauftrag mit künstlichen Dokumenten ist sauber durchgelaufen.' })
        ]),
        el('label', { klasse: 'wahl' }, [haken, el('span', { text: ' Diese Punkte sind erledigt (Einzelheiten: docs/ki-sachbearbeiter/BETRIEB.md).' })])
      ],
      knoepfe: [{ text: 'Abbrechen', wert: false }, { text: 'Einschalten', wert: true, art: 'haupt', standard: true }]
    }).then(function (ja) {
      if (ja !== true) { return; }
      if (!haken.checked) { melde('Bitte zuerst die Punkte bestätigen.', true); return; }
      tue('annahme_schalter', { an: true, bestaetigt: true }, function () { ladeStart(); });
    });
  }

  function schalteKi() {
    var an = $('ki-schalter').getAttribute('aria-checked') !== 'true';
    if (!an) { tue('ki_schalter', { an: false }, function () { ladeStart(); }); return; }
    rueckfrage('KI-Auswertung einschalten?', [
      'Ab dann gehen hochgeladene Unterlagen (außer Ausweisen) zum Auslesen an den KI-Dienst Claude von Anthropic. Das kostet je Datei etwa 0,1 Cent und zählt gegen das eingestellte Tages- und Monatslimit.',
      'Mit dem Testauftrag unter „Einstellungen“ lässt sich das zuerst ohne Kundendaten ausprobieren.'
    ], 'Einschalten').then(function (ja) { if (ja) { tue('ki_schalter', { an: true }, function () { ladeStart(); }); } });
  }

  // -- Reiter und Start --------------------------------------------------------

  function zeigeReiter(name) {
    zustand.reiter = name;
    ['auftraege', 'kosten', 'einstellungen'].forEach(function (r) {
      var aktiv = r === name;
      $('tab-' + r).setAttribute('aria-selected', aktiv ? 'true' : 'false');
      $('tab-' + r).tabIndex = aktiv ? 0 : -1;
      $('bereich-' + r).hidden = !aktiv;
    });
    if (name === 'kosten') { ladeKosten(); }
    if (name === 'auftraege' && zustand.akteId === 0) { ladeListe(); }
  }

  function ausAdresse() {
    var treffer = /^#akte-(\d{1,12})$/.exec(window.location.hash);
    if (treffer) {
      zeigeReiter('auftraege');
      oeffneAkte(Number(treffer[1]), false);
    } else if (zustand.akteId !== 0) {
      schliesseAkte();
    }
  }

  function los() {
    var gemerkt = '';
    try { gemerkt = window.localStorage.getItem(MERK_SCHLUESSEL) || ''; } catch (e) { gemerkt = ''; }
    if (gemerkt !== '') { setzeBearbeiter(gemerkt); }

    $('wer-knopf').addEventListener('click', frageBearbeiter);
    Array.prototype.forEach.call(document.querySelectorAll('.reiter__knopf'), function (b) {
      b.addEventListener('click', function () { zeigeReiter(b.dataset.reiter); });
    });
    $('liste-neuere').addEventListener('click', function () { zustand.seite = Math.max(1, zustand.seite - 1); ladeListe(); });
    $('liste-aeltere').addEventListener('click', function () { zustand.seite += 1; ladeListe(); });
    $('akte-zurueck').addEventListener('click', function () {
      if (window.history.state && window.history.state.akte) { window.history.back(); } else { window.history.replaceState(null, '', '#'); schliesseAkte(); }
    });
    $('k-jetzt').addEventListener('click', function () { tue('jetzt_pruefen', {}, function () { ladeStart().then(ladeListe); }); });
    $('annahme-schalter').addEventListener('click', schalteAnnahme);
    $('ki-schalter').addEventListener('click', schalteKi);
    Array.prototype.forEach.call(document.querySelectorAll('[data-einstellung]'), function (feld) {
      function merke() { feld.dataset.geaendert = '1'; }
      feld.addEventListener('input', merke);
      feld.addEventListener('change', merke);
    });
    $('f-grenzen').addEventListener('submit', function (e) { e.preventDefault(); speichereEinstellungen(e.target, 'grenzen-rueckmeldung'); });
    $('f-schutz').addEventListener('submit', function (e) { e.preventDefault(); speichereEinstellungen(e.target, 'schutz-rueckmeldung'); });
    $('k-selbsttest').addEventListener('click', zeigeSelbsttest);
    $('k-testauftrag').addEventListener('click', function () {
      rueckmeldung($('test-rueckmeldung'), 'Testauftrag wird angelegt und geprüft – das dauert bis zu einer Minute …', false);
      tue('testauftrag', {}, function (antwort) {
        rueckmeldung($('test-rueckmeldung'), antwort.ok ? antwort.meldung + ' Er steht jetzt unter „Aufträge“.' : (antwort.fehler || ''), !antwort.ok);
        ladeStart();
      });
    });
    window.addEventListener('popstate', ausAdresse);

    ladeStart().then(function (start) {
      if (!start) { return; }
      if (/^#akte-\d+$/.test(window.location.hash)) { ausAdresse(); } else { ladeListe(); }
      holeAb();
    });
    // Zähler und Liste halten sich von selbst aktuell – aber nicht, während jemand in einer Akte arbeitet.
    // Liegt dabei etwas Neues bereit, wird es gleich abgeholt.
    window.setInterval(function () {
      if (document.hidden || zustand.beschaeftigt || zustand.abholen) { return; }
      ladeStart().then(function () {
        if (zustand.reiter === 'auftraege' && zustand.akteId === 0) { ladeListe(); }
        holeAb();
      });
    }, NEU_LADEN_MS);
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', los); } else { los(); }
})();
