#!/bin/zsh
# SEO Center von kfz-zulassungsprofis.de starten: Doppelklick genügt.
# Öffnet http://127.0.0.1:3720 im Browser. Zum Beenden dieses Fenster schließen.
cd "$(dirname "$0")"
if lsof -ti tcp:3720 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "SEO Center läuft schon."
  open "http://127.0.0.1:3720"
  exit 0
fi
(sleep 1.5 && open "http://127.0.0.1:3720") &
exec node server.mjs
