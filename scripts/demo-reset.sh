#!/usr/bin/env bash
# Deliberately limited to this Compose project, never an external database.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" != --confirm-fictional-data ]]; then
  echo 'Usage: scripts/demo-reset.sh --confirm-fictional-data' >&2
  echo 'Deletes this ygmm-demo Compose project database, sessions and all fictional business history.' >&2
  echo 'Preserves .env, TLS files, images and Python demo databases. Stop all browser sessions first.' >&2
  exit 2
fi
docker compose config --quiet
docker compose down --volumes --remove-orphans
docker compose up -d --wait --wait-timeout 240
printf '%s\n' 'Fresh schema and fictional seeds initialized; clear old browser site storage and log in again.'
