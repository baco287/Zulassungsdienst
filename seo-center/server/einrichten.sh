#!/bin/bash
# ==================================================================
# SEO Center kfz-zulassungsprofis.de auf dem QonteX-Server qx einrichten oder erneuern
# (Vorbild: SEO Center von qontex.de). Teil 1: Grundeinrichtung, danach nur Ansicht.
# Teil 2 (Agent, Schlüssel, Zeitplan, Freigaben): seo-intelligence/server/einrichten.sh
#
# Adresse: https://seo.kfz-zulassungsprofis.de/ (eigene Adresse, Benutzername und Passwort)
#
# Vorher nötig:
#   - Der Code liegt auf main von baco287/Zulassungsdienst (Ordner seo-center/ und seo-intelligence/).
#   - Bei All-Inkl (KAS der Domain) ein A-Eintrag „seo“ auf die Adresse von qx.
#
# Aufruf vom Mac (als root auf qx). Die Passwortzeile „benutzer:hash“ kommt in SEO_HTPASSWD,
# nur der Hash (openssl passwd -apr1), nie das Passwort:
#   ssh qx "SEO_HTPASSWD='name:<hash>' bash -s" < seo-center/server/einrichten.sh
#   ssh qx 'bash -s' < seo-center/server/einrichten.sh                  (ohne neues Passwort)
#
# Was es tut, und nur das:
#   - Benutzer seo-kfz, Teil-Klon von baco287/Zulassungsdienst unter /opt/seo-center-kfz/repo
#     (öffentlich, ohne Schlüssel; nur seo-center/, seo-intelligence/, inhalte/, config/)
#   - Dienst seo-center-kfz (node seo-center/server.mjs auf 127.0.0.1:3720, nur Ansicht),
#     holt beim Start den neuesten Stand von main; Neustart jede Nacht um 4:35 Uhr
#   - Daten in /var/lib/seo-kfz
#   - nginx: ein EIGENER Eintrag /etc/nginx/sites-available/seo.kfz-zulassungsprofis.de mit Passwort,
#     nicht für Suchmaschinen, Zertifikat von Let's Encrypt. Die Einträge der anderen Dienste auf qx
#     werden weder gelesen noch geändert.
# ==================================================================
set -euo pipefail

ADRESSE=seo.kfz-zulassungsprofis.de
BENUTZER=seo-kfz
HEIM=/opt/seo-center-kfz
REPO=$HEIM/repo
DATEN=/var/lib/seo-kfz
PORT=3720
SEITE=/etc/nginx/sites-available/$ADRESSE
PROXY_SCHNIPSEL=/etc/nginx/snippets/seo-kfz-proxy.conf
PASSWORTDATEI=/etc/nginx/seo-kfz.htpasswd
QUELLE=https://github.com/baco287/Zulassungsdienst.git

# Zeigt die Adresse schon auf diesen Server? Sonst bekommt sie kein Zertifikat.
gefunden=$(getent ahostsv4 "$ADRESSE" | awk 'NR==1 {print $1}' || true)
if [ -z "$gefunden" ] || ! hostname -I | tr ' ' '\n' | grep -qxF "$gefunden"; then
  echo "$ADRESSE zeigt noch nicht auf diesen Server (gefunden: ${gefunden:-nichts})." >&2
  echo "Bitte bei All-Inkl einen A-Eintrag „seo“ auf die Adresse von qx anlegen und warten, bis er gilt." >&2
  exit 1
fi

id "$BENUTZER" >/dev/null 2>&1 || useradd --system --home-dir "$HEIM" --create-home --shell /usr/sbin/nologin "$BENUTZER"
install -d -o "$BENUTZER" -g "$BENUTZER" -m 700 "$DATEN"
if [ ! -d "$REPO/.git" ]; then
  runuser -u "$BENUTZER" -- git clone --quiet --depth 1 --filter=blob:none --sparse --branch main "$QUELLE" "$REPO"
fi
runuser -u "$BENUTZER" -- git -C "$REPO" sparse-checkout set seo-center seo-intelligence inhalte config
test -f "$REPO/seo-center/server.mjs" || { echo "seo-center/ liegt noch nicht auf main von baco287/Zulassungsdienst." >&2; exit 1; }

cat > /etc/systemd/system/seo-center-kfz.service <<UNIT
[Unit]
Description=SEO Center kfz-zulassungsprofis.de
After=network-online.target
Wants=network-online.target

[Service]
User=$BENUTZER
WorkingDirectory=$REPO
Environment=SEO_NUR_LESEN=1
Environment=PORT=$PORT
Environment=HOME=$HEIM
Environment=SEO_DATEN=$DATEN
# Neuesten Stand holen; schlägt das fehl (GitHub nicht erreichbar), startet es mit dem alten
ExecStartPre=-/usr/bin/git -C $REPO fetch --quiet --depth 1 origin main
ExecStartPre=-/usr/bin/git -C $REPO reset --quiet --hard origin/main
ExecStart=/usr/bin/node --no-warnings $REPO/seo-center/server.mjs
Restart=on-failure
RestartSec=10
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=$HEIM $DATEN

[Install]
WantedBy=multi-user.target
UNIT

cat > /etc/systemd/system/seo-center-kfz-neustart.service <<'UNIT'
[Unit]
Description=SEO Center kfz-zulassungsprofis.de neu starten (holt den neuesten Stand von main)

[Service]
Type=oneshot
ExecStart=/bin/systemctl restart seo-center-kfz.service
UNIT
cat > /etc/systemd/system/seo-center-kfz-neustart.timer <<'UNIT'
[Unit]
Description=SEO Center kfz-zulassungsprofis.de jede Nacht neu starten

[Timer]
OnCalendar=*-*-* 04:35:00
Persistent=true

[Install]
WantedBy=timers.target
UNIT

if [ -n "${SEO_HTPASSWD:-}" ]; then
  printf '%s\n' "$SEO_HTPASSWD" > "$PASSWORTDATEI"
fi
test -s "$PASSWORTDATEI" || { echo "Keine Passwortdatei $PASSWORTDATEI. Bitte mit SEO_HTPASSWD='name:<hash>' aufrufen." >&2; exit 1; }
chown root:www-data "$PASSWORTDATEI"
chmod 640 "$PASSWORTDATEI"

# Kopfzeilen für Rollen (Name und gemeinsames Geheimnis). Bleibt leer, bis Teil 2 mit AKTIVIEREN läuft.
mkdir -p /etc/nginx/snippets
[ -f "$PROXY_SCHNIPSEL" ] || install -o root -g root -m 600 /dev/null "$PROXY_SCHNIPSEL"

# Zuerst nur Port 80, damit Let's Encrypt die Adresse prüfen kann
http_block() {
  cat <<NGINX
# SEO Center kfz-zulassungsprofis.de, eingerichtet von seo-center/server/einrichten.sh
server {
    listen 80;
    listen [::]:80;
    server_name $ADRESSE;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 301 https://\$host\$request_uri; }
}
NGINX
}
if [ ! -d "/etc/letsencrypt/live/$ADRESSE" ]; then
  http_block > "$SEITE"
  ln -sf "$SEITE" "/etc/nginx/sites-enabled/$ADRESSE"
  nginx -t && systemctl reload nginx
  certbot certonly --webroot -w /var/www/html -d "$ADRESSE" --non-interactive --keep-until-expiring
fi

{
  http_block
  cat <<NGINX
server {
    listen 443 ssl;
    listen [::]:443 ssl;
    http2 on;
    server_name $ADRESSE;
    ssl_certificate /etc/letsencrypt/live/$ADRESSE/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$ADRESSE/privkey.pem;
NGINX
  [ -f /etc/letsencrypt/options-ssl-nginx.conf ] && echo "    include /etc/letsencrypt/options-ssl-nginx.conf;"
  [ -f /etc/letsencrypt/ssl-dhparams.pem ] && echo "    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;"
  cat <<NGINX
    client_max_body_size 1m;
    add_header X-Robots-Tag "noindex, nofollow" always;
    add_header Cache-Control "no-store" always;
    add_header Strict-Transport-Security "max-age=31536000" always;
    location = /robots.txt { auth_basic off; default_type text/plain; return 200 "User-agent: *\nDisallow: /\n"; }
    location / {
        auth_basic "SEO Center kfz-zulassungsprofis.de";
        auth_basic_user_file $PASSWORTDATEI;
        proxy_pass http://127.0.0.1:$PORT;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-For \$remote_addr;
        include $PROXY_SCHNIPSEL;
        proxy_read_timeout 300s;
    }
}
NGINX
} > "$SEITE.neu"
mv "$SEITE.neu" "$SEITE"
ln -sf "$SEITE" "/etc/nginx/sites-enabled/$ADRESSE"
# Passt etwas nicht, kommt der eigene Eintrag wieder weg: Auf diesem nginx hängen auch die anderen Dienste
if ! nginx -t; then
  rm -f "/etc/nginx/sites-enabled/$ADRESSE"
  nginx -t
  echo "Der nginx-Eintrag für $ADRESSE ist fehlerhaft und wurde abgeschaltet. Die anderen Dienste laufen unverändert." >&2
  exit 1
fi

systemctl daemon-reload
systemctl enable --now seo-center-kfz-neustart.timer >/dev/null
systemctl enable seo-center-kfz.service >/dev/null
systemctl restart seo-center-kfz.service
systemctl reload nginx
sleep 3
systemctl is-active seo-center-kfz.service
echo "SEO Center eingerichtet (nur Ansicht): https://$ADRESSE/"
echo "Weiter mit seo-intelligence/server/einrichten.sh (Schlüssel, Zeitplan, Freigaben)."
