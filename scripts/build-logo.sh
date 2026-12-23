#!/usr/bin/env bash
# Erzeugt alle Logo-Dateien von KFZ-Zulassungsprofis aus einer Quelle.
#
#   bash scripts/build-logo.sh [Zielordner für die Markendateien]
#
# Logo seit Dezember 2026: „Das Wortschild“ – „KFZ“ steht im Kennzeichen, dahinter
# läuft „Zulassungsprofis“ weiter. Alle Formen sind Pfade aus
# assets/brand/logo-formen.json, es wird also keine Schrift gebraucht; das Schild
# steht genauso in components/Logo.tsx. Gerendert wird mit Headless Chrome, es wird
# nichts aus dem Netz geladen.
#
# Ergebnis im Projekt:
#   app/icon.svg            Browser-Symbol (Vektor, das Schild allein)
#   app/apple-icon.png      App-Symbol 180 × 180 (Schild auf Logo-Blau)
#   public/logo.svg         Logo als Vektor
#   public/logo.png         Logo auf Weiß (strukturierte Daten, 1200 × 300)
#   public/api/mail-logo.png       Logo im Kopf der Kundenmails (840 × 126, Grund #04183f)
#   assets/brand/logo-negativ.png  Logo für dunklen Grund, transparent (Vorschaubilder)
# Mit Zielordner zusätzlich: Varianten in hoher Auflösung für Druck und Social Media.
set -euo pipefail
cd "$(dirname "$0")/.."

CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$CHROME" ] || { echo "Google Chrome nicht gefunden: $CHROME"; exit 1; }

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

form() { node -p "require('./assets/brand/logo-formen.json')['$1']"; }
KFZ="$(form kfz)"; NAME="$(form name)"; KFZ_KLEIN="$(form kfzKlein)"
[ "$(form breite) $(form hoehe) $(form schild)" = "911 137 233" ] || { echo "Maße in logo-formen.json passen nicht zu diesem Skript."; exit 1; }

# Farben wie components/Logo.tsx (logoColors) und app/globals.css
NAVY="#04183f"; BLUE="#0058f8"

# Das Schild, 233 × 137. $1 = Rahmenfarbe (Navy auf hellem, Weiß auf dunklem Grund).
schild() {
  cat <<EOF
  <rect width="233" height="137" rx="20" fill="$1"/>
  <rect x="8.5" y="8.5" width="216" height="120" rx="11.5" fill="#ffffff"/>
  <path d="M20 8.5h8.5v120H20A11.5 11.5 0 0 1 8.5 117V20A11.5 11.5 0 0 1 20 8.5Z" fill="$BLUE"/>
  <path d="$KFZ" fill="$NAVY"/>
EOF
}
# Ganzes Logo, 911 × 137. $1 = Rahmenfarbe, $2 = Farbe des Namens.
logo() { echo "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 911 137\">"; schild "$1"; echo "  <path d=\"$NAME\" fill=\"$2\"/>"; echo "</svg>"; }
bildmarke() { echo "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 233 137\">"; schild "$1"; echo "</svg>"; }

# Browser-Symbol: das Schild mit größeren Buchstaben und schmalerem Rand, lesbar ab 16 px.
symbol() {
  cat <<EOF
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect y="11" width="64" height="42" rx="8" fill="$NAVY"/>
  <rect x="3.5" y="14.5" width="57" height="35" rx="5" fill="#ffffff"/>
  <path d="M8.5 14.5H12v35H8.5a5 5 0 0 1-5-5v-25a5 5 0 0 1 5-5Z" fill="$BLUE"/>
  <path d="$KFZ_KLEIN" fill="$NAVY"/>
</svg>
EOF
}
# App-Symbol: das Schild auf Logo-Blau. $1 = Eckenradius (iOS rundet selbst ab: 0).
app() {
  echo "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 320 320\"><rect width=\"320\" height=\"320\" rx=\"$1\" fill=\"$BLUE\"/><g transform=\"translate(37.7 88.1) scale(1.05)\">"
  schild "#ffffff"; echo "</g></svg>"
}

logo "$NAVY" "$NAVY" > public/logo.svg
symbol > app/icon.svg

# $1 Datei, $2 Breite, $3 Höhe, $4 Hintergrund (CSS), $5 SVG, $6 Breite des SVG in px, $7 Ausrichtung
render() {
  cat > "$WORK/seite.html" <<EOF
<!doctype html><meta charset="utf-8">
<style>
  html, body { margin: 0; width: $2px; height: $3px; background: $4; overflow: hidden; }
  body { display: flex; align-items: center; justify-content: ${7:-center}; }
  svg { display: block; flex: none; width: $6px; height: auto; }
</style>
$5
EOF
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --virtual-time-budget=1000 \
    --window-size="$2,$3" --screenshot="$1" "file://$WORK/seite.html" >/dev/null 2>&1
  echo "  $1 ($2 × $3)"
}

echo "Projektdateien:"
render "$PWD/app/apple-icon.png" 180 180 "$BLUE" "$(app 0)" 180
render "$PWD/public/logo.png" 1200 300 "#ffffff" "$(logo "$NAVY" "$NAVY")" 1040
render "$PWD/public/api/mail-logo.png" 840 126 "$NAVY" "$(logo "#ffffff" "#ffffff")" 838 flex-start
# linksbündig, damit es in den Vorschaubildern bündig über dem Text steht
render "$PWD/assets/brand/logo-negativ.png" 900 120 "transparent" "$(logo "#ffffff" "#ffffff")" 780 flex-start

if [ -n "${1:-}" ]; then
  ZIEL="$1"; mkdir -p "$ZIEL"
  echo "Markendateien in $ZIEL:"
  P="$ZIEL/$(date +%F)_Deutsche-Zulassung"
  logo "$NAVY" "$NAVY" > "${P}_logo.svg"
  logo "#ffffff" "#ffffff" > "${P}_logo-negativ.svg"
  bildmarke "$NAVY" > "${P}_bildmarke.svg"
  bildmarke "#ffffff" > "${P}_bildmarke-negativ.svg"
  symbol > "${P}_browser-symbol.svg"
  app 70 > "${P}_app-icon.svg"
  render "${P}_logo_transparent.png" 3000 600 "transparent" "$(logo "$NAVY" "$NAVY")" 2800
  render "${P}_logo_weiss.png" 3000 600 "#ffffff" "$(logo "$NAVY" "$NAVY")" 2700
  render "${P}_logo_negativ-transparent.png" 3000 600 "transparent" "$(logo "#ffffff" "#ffffff")" 2800
  render "${P}_logo_auf-blau.png" 3000 600 "$BLUE" "$(logo "#ffffff" "#ffffff")" 2700
  render "${P}_logo_auf-navy.png" 3000 600 "$NAVY" "$(logo "#ffffff" "#ffffff")" 2700
  render "${P}_bildmarke_transparent.png" 1600 960 "transparent" "$(bildmarke "$NAVY")" 1560
  render "${P}_app-icon_1024.png" 1024 1024 "transparent" "$(app 70)" 1024
  render "${P}_profilbild_1024.png" 1024 1024 "$BLUE" "$(app 0)" 1024
fi
echo "Fertig."
