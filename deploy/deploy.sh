#!/usr/bin/env bash
# Build and restart on the VPS. Run from the repo root:  bash deploy/deploy.sh
set -euo pipefail

echo "==> pulling"
git pull --ff-only

echo "==> server dependencies"
cd server
npm ci --omit=dev 2>/dev/null || npm install --omit=dev
npx prisma generate

echo "==> database schema"
# Additive by default. Review the plan before applying anything destructive.
npx prisma db push

echo "==> building the client"
cd ../client
npm ci 2>/dev/null || npm install
npm run build

echo "==> restarting"
cd ..
pm2 reload deploy/ecosystem.config.cjs --env production --update-env || \
  pm2 start deploy/ecosystem.config.cjs --env production
pm2 save

echo
echo "==> health"
sleep 2
curl -s http://127.0.0.1:4000/api/health || echo "  no response — check: pm2 logs vrijji"
echo
