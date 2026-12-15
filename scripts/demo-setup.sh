#!/usr/bin/env bash
# Local fictional-data deployment only. Existing secrets/certificates are preserved.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
command -v openssl >/dev/null
mkdir -p .local-demo/tls
if [[ ! -e .env ]]; then
  {
    echo 'YGMM_HTTPS_PORT=18443'
    printf 'MYSQL_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 24)"
    printf 'YGMM_DB_PASSWORD=%s\n' "$(openssl rand -hex 24)"
    printf 'REDIS_PASSWORD=%s\n' "$(openssl rand -hex 24)"
    printf 'TOKEN_SECRET=%s\n' "$(openssl rand -hex 48)"
  } > .env
fi
if [[ ! -e .local-demo/tls/localhost.crt && ! -e .local-demo/tls/localhost.key ]]; then
  openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 30 \
    -keyout .local-demo/tls/localhost.key -out .local-demo/tls/localhost.crt \
    -subj '/CN=localhost/O=YGMM Fictional Local Demo' \
    -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1' \
    -addext 'basicConstraints=critical,CA:FALSE' \
    -addext 'extendedKeyUsage=serverAuth'
fi
if [[ ! -s .local-demo/tls/localhost.crt || ! -s .local-demo/tls/localhost.key ]]; then
  echo 'Incomplete certificate pair; move both files aside before retrying.' >&2
  exit 1
fi
printf '%s\n' 'Local demo secrets and self-signed certificate ready. Fictional data only.'
