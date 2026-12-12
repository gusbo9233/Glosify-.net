#!/usr/bin/env bash
# Start the two applications against the isolated development database.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(node -p 'process.versions.node.split(".")[0]')" != 24 ]]; then
  # Leave global Node and other projects alone. npm ships the runtime as a
  # platform-specific package and the ignored local copy can be reused offline.
  runtime="$PWD/tmp/node24"
  if [[ ! -x "$runtime/node_modules/.bin/node" ]]; then
    npm install --prefix "$runtime" --no-save --no-audit --no-fund node@24
  fi
  export PATH="$runtime/node_modules/.bin:$PATH"
fi
for directory in Glosify.Web Glosify.Web/engines; do
  if [[ ! -x "$directory/node_modules/.bin/tsc" ]]; then
    npm ci --prefix "$directory"
  fi
done
if ! docker ps --format '{{.Names}}' | grep -qx glosify-sql; then
  if ! docker info >/dev/null 2>&1; then
    echo 'Start your local Docker engine first (for example, colima start --profile glosify).' >&2
    exit 1
  elif docker container inspect glosify-sql >/dev/null 2>&1; then
    docker start glosify-sql
  elif docker compose version >/dev/null 2>&1; then
    docker compose -f docker-compose.dev.yml up -d sql
  else
    docker-compose -f docker-compose.dev.yml up -d sql
  fi
fi
for ((i=0; i<90; i++)); do
  [[ "$(docker inspect --format '{{.State.Health.Status}}' glosify-sql)" == healthy ]] && break
  sleep 2
done
if [[ "$(docker inspect --format '{{.State.Health.Status}}' glosify-sql)" != healthy ]]; then
  echo "Local SQL Server did not become ready." >&2
  exit 1
fi
export ConnectionStrings__DefaultConnection='Server=localhost,1433;Database=GlosifyNextLocal;User Id=sa;Password=Local_Dev_Only_1;Encrypt=True;TrustServerCertificate=True;'
dotnet tool restore
dotnet build Glosify.Api
dotnet ef database update --project Glosify.Api --no-build
# The macOS TLS stack can fail to send an HTTP/2 GOAWAY after a client
# disconnects. Use HTTP/1.1 for this local listener, including WebSocket upgrades.
if [[ "$OSTYPE" == darwin* ]]; then
  export Kestrel__EndpointDefaults__Protocols="${Kestrel__EndpointDefaults__Protocols:-Http1}"
fi
Demo__Enabled=false APPLICATIONINSIGHTS_CONNECTION_STRING='' dotnet run --project Glosify.Api --no-build --launch-profile https &
api=$!
cleanup() {
  kill "$api" 2>/dev/null || true
  wait "$api" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 130' INT TERM
unset ConnectionStrings__DefaultConnection Kestrel__EndpointDefaults__Protocols
for ((i=0; i<60; i++)); do
  kill -0 "$api" 2>/dev/null || { echo "API startup failed." >&2; exit 1; }
  if curl -fsS https://localhost:7032/readyz >/dev/null 2>&1; then
    npm run dev --prefix Glosify.Web
    exit $?
  fi
  sleep 1
done
echo "Check API logs and the trusted development certificate." >&2
exit 1
