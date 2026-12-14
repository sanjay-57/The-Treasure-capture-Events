#!/usr/bin/env bash
# Run on the Mac from the project folder:  bash deploy/deploy.sh
# Builds the site here (too heavy for the VPS), copies it up, installs packages there and restarts.
set -euo pipefail
HOST="${DEPLOY_HOST:-thetce@68.178.171.46}"
cd "$(dirname "$0")/.."

echo "→ Building the site..."
VITE_BACKEND=lan npx vite build

echo "→ Copying to ${HOST}..."
ssh "$HOST" 'mkdir -p ~/tce'
rsync -az --delete --exclude node_modules --exclude data --exclude .env --exclude test \
  package.json package-lock.json tsconfig.json src dist server deploy "$HOST:tce/"

echo "→ Installing packages and restarting..."
ssh "$HOST" 'set -e
cd ~/tce && npm install --omit=dev --no-audit --no-fund --loglevel=error
cd server && npm install --omit=dev --no-audit --no-fund --loglevel=error
if [ -f /etc/systemd/system/tce.service ]; then
  sudo systemctl restart tce && sleep 3 && echo "Site: $(systemctl is-active tce)"
else
  echo "First deploy done. Now run once on the server: bash ~/tce/deploy/setup-server.sh"
fi'
