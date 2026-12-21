#!/bin/bash
# ==================================================================
# SEO Center kfz-zulassungsprofis.de, Teil 2: Agent auf dem Server qx einrichten oder erneuern.
# Setzt auf Teil 1 auf (seo-center/server/einrichten.sh muss schon gelaufen sein).
#
#   ssh qx 'bash -s' < seo-intelligence/server/einrichten.sh                        nur vorbereiten
#   ssh qx 'AKTIVIEREN=freigabe bash -s' < seo-intelligence/server/einrichten.sh   Freigaben online, kein Zeitplan
#   ssh qx 'AKTIVIEREN=1 bash -s' < seo-intelligence/server/einrichten.sh          Freigaben online und Zeitplan
#
# Ohne AKTIVIEREN entstehen nur Ordner, Einstellungsdatei, Schlüssel zum Veröffentlichen und Dienste.
# Es läuft nichts von selbst, und das SEO Center bleibt eine reine Ansicht.
# Schlüssel trägt der Betreiber danach selbst in /etc/seo-kfz/env ein.
#
# Anders als beim Vorbild (SEO Center von qontex.de):
#   - kein npm install und kein TypeScript-Lader: Der Code braucht nur Node selbst.
#   - kein eigenes Protokoll für KI-Dienste: Die Website liegt bei All-Inkl, nicht auf qx.
#   - nginx: Es ändert nur die eigene Datei /etc/nginx/snippets/seo-kfz-proxy.conf, die der Eintrag
#     von seo.kfz-zulassungsprofis.de einbindet. Andere Einträge auf qx bleiben unberührt.
# ==================================================================
set -euo pipefail

case "${AKTIVIEREN:-}" in
  "") ONLINE=0 ZEITPLAN=0 ;;
  freigabe) ONLINE=1 ZEITPLAN=0 ;;
  1) ONLINE=1 ZEITPLAN=1 ;;
  *) echo "AKTIVIEREN=$AKTIVIEREN gibt es nicht (freigabe oder 1)." >&2; exit 1 ;;
esac

BENUTZER=seo-kfz
HEIM=/opt/seo-center-kfz
REPO=$HEIM/repo
DATEN=/var/lib/seo-kfz
SICHERUNG=/var/backups/seo-kfz
ORDNER=/etc/seo-kfz
EINSTELLUNGEN=$ORDNER/env
PROXY_SCHNIPSEL=/etc/nginx/snippets/seo-kfz-proxy.conf
GIT_SCHLUESSEL=$ORDNER/github-schluessel

test -f "$REPO/seo-intelligence/lauf.mjs" || { echo "Der Agent ist noch nicht auf main (oder Teil 1 ist nicht gelaufen)." >&2; exit 1; }
test -f "$PROXY_SCHNIPSEL" || { echo "Teil 1 (seo-center/server/einrichten.sh) ist noch nicht gelaufen." >&2; exit 1; }

install -d -o "$BENUTZER" -g "$BENUTZER" -m 700 "$DATEN" "$SICHERUNG"
install -d -o root -g "$BENUTZER" -m 750 "$ORDNER"
if [ ! -f "$EINSTELLUNGEN" ]; then
  umask 077
  cat > "$EINSTELLUNGEN" <<ENV
# SEO Center kfz-zulassungsprofis.de. Leere Werte heißen: nicht verbunden.
SEO_DATEN=$DATEN
AUTO_PUBLISH=false
SEO_VEROEFFENTLICHUNG=aus
ANTHROPIC_API_KEY=
SEO_GOOGLE_DIENSTKONTO=
PAGESPEED_SCHLUESSEL=
SEO_GIT_SCHLUESSEL=$GIT_SCHLUESSEL
# Kein Zugriffsprotokoll für KI-Dienste: Die Website liegt bei All-Inkl. Leer lassen.
SEO_KI_PROTOKOLL=
# Wer darf was: name=ansicht, name=redaktion oder name=freigabe (Namen wie in der Passwortdatei von nginx)
SEO_ROLLEN=
SEO_PROXY_SCHLUESSEL=$(openssl rand -hex 32)
ENV
fi
chown root:"$BENUTZER" "$EINSTELLUNGEN"
chmod 640 "$EINSTELLUNGEN"

# Schlüssel zum Veröffentlichen. Der geheime Teil entsteht hier und verlässt den Server nie. Wirksam wird er erst, wenn
# der öffentliche Teil bei baco287/Zulassungsdienst als Deploy Key mit Schreibrecht eingetragen ist und
# SEO_VEROEFFENTLICHUNG=github gesetzt ist. Er gilt nur für dieses eine Repo.
[ -f "$GIT_SCHLUESSEL" ] || ssh-keygen -q -t ed25519 -N '' -C 'SEO Center kfz-zulassungsprofis.de auf qx' -f "$GIT_SCHLUESSEL" </dev/null
chown "$BENUTZER:$BENUTZER" "$GIT_SCHLUESSEL" && chmod 600 "$GIT_SCHLUESSEL"
# Woran der Server das echte GitHub erkennt, direkt von GitHub über HTTPS
curl -fsS -m 20 https://api.github.com/meta | node -e 'const k=JSON.parse(require("fs").readFileSync(0)).ssh_keys; if(!k?.length) process.exit(1); console.log(k.map((x)=>`github.com ${x}`).join("\n"))' > "$ORDNER/github-hosts.neu"
mv "$ORDNER/github-hosts.neu" "$ORDNER/github-hosts" && chmod 644 "$ORDNER/github-hosts"

cat > /etc/systemd/system/seo-kfz@.service <<UNIT
[Unit]
Description=SEO Center kfz-zulassungsprofis.de, Lauf %i
After=network-online.target seo-center-kfz.service
Wants=network-online.target
StartLimitIntervalSec=2h
StartLimitBurst=3

[Service]
Type=oneshot
User=$BENUTZER
WorkingDirectory=$REPO
Environment=HOME=$HEIM
Environment=SEO_AUSLOESER=Zeitplan
EnvironmentFile=$EINSTELLUNGEN
ExecStart=/usr/bin/node --no-warnings seo-intelligence/lauf.mjs %i
# Belegt oder gestört: nach zehn Minuten noch einmal. Was schon fertig ist, läuft nicht doppelt.
Restart=on-failure
RestartSec=10min
TimeoutStartSec=60min
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$HEIM $DATEN

[Install]
WantedBy=multi-user.target
UNIT

# Gleiche Zeiten wie beim Vorbild: täglich 6:15, montags 6:40, am 2. des Monats 7:10 (aus einstellungen.json)
for art in taeglich woechentlich monatlich; do
  termin=$(runuser -u "$BENUTZER" -- env SEO_DATEN="$DATEN" HOME="$HEIM" node --no-warnings "$REPO/seo-intelligence/lauf.mjs" termin "$art")
  cat > "/etc/systemd/system/seo-kfz-$art.timer" <<UNIT
[Unit]
Description=SEO Center kfz-zulassungsprofis.de, $art

[Timer]
Unit=seo-kfz@$art.service
OnCalendar=$termin
Persistent=true

[Install]
WantedBy=timers.target
UNIT
done

cat > /etc/systemd/system/seo-kfz-sicherung.service <<UNIT
[Unit]
Description=SEO Center kfz-zulassungsprofis.de, Sicherung (je Wochentag eine Datei)

[Service]
Type=oneshot
User=$BENUTZER
WorkingDirectory=$REPO
Environment=HOME=$HEIM
EnvironmentFile=$EINSTELLUNGEN
ExecStart=/bin/sh -c 'exec /usr/bin/node --no-warnings seo-intelligence/lauf.mjs sicherung $SICHERUNG/seo-\$(date +%%u).db'
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$DATEN $SICHERUNG
UNIT
cat > /etc/systemd/system/seo-kfz-sicherung.timer <<'UNIT'
[Unit]
Description=SEO Center kfz-zulassungsprofis.de, nächtliche Sicherung

[Timer]
OnCalendar=*-*-* 03:50:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

# Das SEO Center liest dieselbe Datenbank. Ohne AKTIVIEREN bleibt es eine reine Ansicht.
install -d /etc/systemd/system/seo-center-kfz.service.d
if [ "$ONLINE" = "1" ]; then
  grep -q '^SEO_ROLLEN=.*freigabe' "$EINSTELLUNGEN" || { echo "In $EINSTELLUNGEN fehlt bei SEO_ROLLEN jemand mit der Rolle freigabe." >&2; exit 1; }
  cat > /etc/systemd/system/seo-center-kfz.service.d/intelligence.conf <<UNIT
[Service]
UnsetEnvironment=SEO_NUR_LESEN
Environment=SEO_MODUS=server
Environment=SEO_ZEITPLAN=$ZEITPLAN
EnvironmentFile=$EINSTELLUNGEN
UNIT
  # nginx reicht den angemeldeten Namen weiter, zusammen mit dem gemeinsamen Geheimnis (nur in der eigenen Datei)
  schluessel=$(sed -n 's/^SEO_PROXY_SCHLUESSEL=//p' "$EINSTELLUNGEN")
  printf '%s\n' "proxy_set_header X-Remote-User \$remote_user;" "proxy_set_header X-SEO-Proxy \"$schluessel\";" > "$PROXY_SCHNIPSEL"
else
  cat > /etc/systemd/system/seo-center-kfz.service.d/intelligence.conf <<UNIT
[Service]
Environment=SEO_DATEN=$DATEN
UNIT
  : > "$PROXY_SCHNIPSEL"
fi
chown root:root "$PROXY_SCHNIPSEL" && chmod 600 "$PROXY_SCHNIPSEL"
if ! nginx -t; then
  : > "$PROXY_SCHNIPSEL"
  echo "nginx meldet einen Fehler. Die Kopfzeilen für Rollen sind wieder leer, das Center bleibt eine Ansicht." >&2
  exit 1
fi
systemctl reload nginx

systemctl daemon-reload
systemctl enable --now seo-kfz-sicherung.timer >/dev/null
if [ "$ZEITPLAN" = "1" ]; then
  systemctl enable --now seo-kfz-{taeglich,woechentlich,monatlich}.timer >/dev/null
else
  systemctl disable --now seo-kfz-{taeglich,woechentlich,monatlich}.timer >/dev/null 2>&1 || true
fi
systemctl restart seo-center-kfz.service
sleep 2
systemctl is-active seo-center-kfz.service
echo "Öffentlicher Teil des Schlüssels (bei GitHub unter baco287/Zulassungsdienst → Settings → Deploy keys mit Schreibrecht eintragen):"
cat "$GIT_SCHLUESSEL.pub"
if [ "$ZEITPLAN" = "1" ]; then echo "Eingeschaltet. Nächste Läufe:"; systemctl list-timers 'seo-kfz-*' --no-pager; elif [ "$ONLINE" = "1" ]; then echo "Freigaben online eingeschaltet, kein Zeitplan."; else echo "Vorbereitet, nichts läuft von selbst. Schlüssel in $EINSTELLUNGEN eintragen, dann mit AKTIVIEREN=freigabe oder AKTIVIEREN=1 noch einmal."; fi
