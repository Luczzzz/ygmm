#!/usr/bin/env bash
# Explicitly resets the selected demo schema. MYSQL_PWD is supported by mysql.
set -euo pipefail
schema=${YGMM_DB_NAME:-ygmm}
[[ "$schema" =~ ^[a-zA-Z0-9_]+$ ]] || { echo 'Invalid database name' >&2; exit 1; }
root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
mysql_args=(--default-character-set=utf8mb4 -h "${YGMM_DB_HOST:-127.0.0.1}" -P "${YGMM_DB_PORT:-3306}" -u "${YGMM_DB_USER:-ygmm}" "$schema")
for file in ry_20261117.sql quartz.sql ygmm.sql; do mysql "${mysql_args[@]}" < "$root/$file"; done
printf 'Reset %s. Clear the dedicated demo Redis database before restarting the application.\n' "$schema"
