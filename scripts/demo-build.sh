#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
for file in backend/pom.xml admin/package-lock.json h5/package-lock.json backend/sql/ry_20261117.sql backend/sql/quartz.sql backend/sql/ygmm.sql; do
  [[ -f "$file" ]] || { echo "Missing integrated source: $file" >&2; exit 1; }
done
# Use MAVEN_REPO to reuse an existing local repository; no dependency sources are copied.
maven_args=(--batch-mode -f backend/pom.xml -DskipTests package)
if [[ -n "${MAVEN_REPO:-}" ]]; then
  maven_args=("-Dmaven.repo.local=$MAVEN_REPO" "${maven_args[@]}")
fi
mvn "${maven_args[@]}"
node -e 'const [major, minor] = process.versions.node.split(".").map(Number); if (!((major === 22 && minor >= 12) || major >= 24)) { console.error("Frontend build requires Node 22.12+ or Node 24+"); process.exit(1); }'
(cd admin && npm ci && npm run build:prod -- --base=/admin/)
(cd h5 && npm ci && npm run build)
for file in backend/ruoyi-admin/target/ruoyi-admin.jar admin/dist/index.html h5/dist/index.html; do
  [[ -s "$file" ]] || { echo "Missing build output: $file" >&2; exit 1; }
done
docker compose build
