#!/usr/bin/env bash
# Keep the development certificate in the OS certificate store. Only the HTTPS
# listener and the Next dev server on the loopback interface are started here.
set -euo pipefail

dotnet dev-certs https --check >/dev/null || {
  echo "Trust a localhost development certificate with dotnet dev-certs https --trust." >&2
  exit 1
}
cleanup() {
  local result=$?
  trap - EXIT INT TERM
  for pid in "${tls:-}" "${web:-}"; do
    if [[ -n "$pid" ]]; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  exit "$result"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

echo "Starting the internal Next.js server on 127.0.0.1:3001. Use https://localhost:3000 in the browser."
NODE_OPTIONS="${NODE_OPTIONS:-} --use-system-ca" next dev --hostname 127.0.0.1 --port 3001 "$@" &
web=$!
# Only start the HTTPS listener after Next.js has bound the private port.
for ((i=0; i<60; i++)); do
  kill -0 "$web" 2>/dev/null || { wait "$web"; exit 1; }
  if curl -s --max-time 2 http://127.0.0.1:3001/healthz >/dev/null; then break; fi
  sleep 1
done
if ! curl -s --max-time 2 http://127.0.0.1:3001/healthz >/dev/null || ! kill -0 "$web" 2>/dev/null; then
  echo "Next.js did not start on 127.0.0.1:3001." >&2
  exit 1
fi
dotnet run --file scripts/dev-https.cs &
tls=$!
while kill -0 "$web" 2>/dev/null && kill -0 "$tls" 2>/dev/null; do
  sleep 1
done
# A failed or interrupted process must never leave the other server running.
if ! kill -0 "$web" 2>/dev/null; then wait "$web"; else wait "$tls"; fi
