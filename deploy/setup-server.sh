#!/usr/bin/env bash
# Run ONCE on the VPS, after the first deploy.sh:  bash ~/tce/deploy/setup-server.sh
set -euo pipefail
cd "$(dirname "$0")/.."

sudo cp deploy/tce.service /etc/systemd/system/tce.service
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
# Lets deploy.sh restart the site without typing the password.
echo 'thetce ALL=(root) NOPASSWD: /usr/bin/systemctl restart tce, /usr/bin/systemctl reload caddy' | sudo tee /etc/sudoers.d/tce >/dev/null
sudo chmod 440 /etc/sudoers.d/tce
sudo visudo -c -q
if [ ! -f server/.env ]; then cp deploy/env.example server/.env; fi
chmod 600 server/.env
sudo systemctl daemon-reload
sudo systemctl enable tce
echo
echo "Done. Next: nano ~/tce/server/.env  (fill ADMIN_PASSWORD, B2_KEY_ID, B2_APP_KEY), then:"
echo "  sudo systemctl restart tce && sudo systemctl reload caddy"
