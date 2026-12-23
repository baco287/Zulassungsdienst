#!/usr/bin/env bash
# Veröffentlicht die angekündigte Preisänderung am Stichtag (Aufruf: .github/workflows/preiswechsel.yml).
# Ohne Angabe oder bei schon umgestellter Website passiert nichts.
set -euo pipefail

SEITE="${PREISWECHSEL_SEITE:-https://kfz-zulassungsprofis.de}"
PAUSE="${PREISWECHSEL_PAUSE:-60}"
HOECHSTENS_WARTEN=14400   # vier Stunden
NACHLAUF=864000           # zehn Tage: danach ist die Reihe vorbei

lesen() { node -p "const w=require('./config/preise.json').wechsel; w ? ($1) : ''"; }
AB=$(lesen "w.ab")
[ -n "$AB" ] || { echo "Keine Preisänderung angekündigt."; exit 0; }
SOLL=$(lesen "JSON.stringify(Object.entries(w.leistungen).sort())")
STICHTAG=$(TZ=Europe/Berlin date -d "$AB 00:01" +%s)

live() {
  curl -fsS -m 30 "$SEITE/api/preise.json?t=$(date +%s)" 2>/dev/null | SOLL="$SOLL" node -e '
    let t = ""; process.stdin.on("data", (d) => (t += d)).on("end", () => {
      try {
        const live = JSON.parse(t).leistungen;
        console.log(JSON.parse(process.env.SOLL).every(([s, n]) => live[s]?.preis === n) ? "neu" : "alt");
      } catch { console.log("unbekannt"); }
    });' || echo unbekannt
}
laeuft() { gh run list --workflow deploy.yml --limit 10 --json status --jq '[.[] | select(.status != "completed")] | length'; }
warten_bis_frei() {
  for _ in $(seq 1 45); do [ "$(laeuft)" = "0" ] && return 0; echo "Es läuft noch eine Veröffentlichung …"; sleep "$PAUSE"; done
  echo "::error::Eine andere Veröffentlichung wird nicht fertig."; return 1
}

REST=$((STICHTAG - $(date +%s)))
if [ "$REST" -gt "$HOECHSTENS_WARTEN" ]; then echo "Noch $((REST / 60)) Minuten bis zum Stichtag, zu früh zum Warten."; exit 0; fi
if [ "$REST" -lt "-$NACHLAUF" ]; then echo "Der Stichtag ist lange vorbei, nichts zu tun."; exit 0; fi
if [ "$REST" -gt 0 ]; then echo "Warte $((REST / 60)) Minuten bis zum Stichtag."; sleep "$REST"; fi

# Eine vor Mitternacht begonnene Veröffentlichung trägt noch die alten Preise. Erst zu Ende laufen lassen.
warten_bis_frei
if [ "$(live)" = "neu" ]; then echo "Die Website hat die neuen Preise schon."; exit 0; fi

echo "Veröffentliche die neuen Preise."
gh workflow run deploy.yml --ref main
sleep "$PAUSE"
warten_bis_frei
if [ "$(live)" = "neu" ]; then echo "Die neuen Preise sind online."; exit 0; fi
echo "::error::Die Preisänderung zum $AB ist nicht online (Preisliste: $(live)). Bitte den Lauf „Build & Deploy“ prüfen."
exit 1
