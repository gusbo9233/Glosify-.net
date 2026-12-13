#!/usr/bin/env bash

set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <published-app-directory>" >&2
  exit 2
fi

script_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repository_root="$(cd "$script_directory/.." && pwd)"
publish_directory="$(cd "$1" && pwd)"
application_dll="$publish_directory/Glosify.Api.dll"

if [[ ! -f "$application_dll" ]]; then
  echo "Published application not found: $application_dll" >&2
  exit 2
fi

require_environment_variable() {
  local name="$1"
  if [[ -z "${!name:-}" ]]; then
    echo "$name must be set." >&2
    exit 2
  fi
}

require_environment_variable GLOSIFY_BROWSER_BASE_URL
require_environment_variable GLOSIFY_BROWSER_RUN_TOKEN

require_environment_variable ConnectionStrings__DefaultConnection
web_directory="$repository_root/Glosify.Web"
export GLOSIFY_WEB_ORIGIN="${GLOSIFY_BROWSER_BASE_URL%/}"
export GLOSIFY_API_ORIGIN="${GLOSIFY_BROWSER_API_URL:-http://localhost:5098}"
export GLOSIFY_API_ORIGIN="${GLOSIFY_API_ORIGIN%/}"
for origin in "$GLOSIFY_WEB_ORIGIN" "$GLOSIFY_API_ORIGIN"; do
  if [[ ! "$origin" =~ ^http://(localhost|127\.0\.0\.1|\[::1\]):[0-9]+$ ]]; then
    echo "The browser launcher requires two HTTP loopback origins with explicit ports." >&2
    exit 2
  fi
done
if [[ "${GLOSIFY_WEB_ORIGIN##*:}" == "${GLOSIFY_API_ORIGIN##*:}" ]]; then
  echo "The browser app and API need different ports." >&2
  exit 2
fi
if [[ ! -x "$web_directory/node_modules/.bin/next" || ! -x "$web_directory/engines/node_modules/.bin/esbuild" ]]; then
  echo "Install the locked dependencies in Glosify.Web and Glosify.Web/engines first." >&2
  exit 2
fi

if [[ "${REQUIRE_BROWSER_TESTS:-}" != "true" ]]; then
  echo "REQUIRE_BROWSER_TESTS must be set to true when using this launcher." >&2
  exit 2
fi

configuration="${GLOSIFY_BROWSER_CONFIGURATION:-Release}"
startup_attempts="${GLOSIFY_BROWSER_STARTUP_ATTEMPTS:-30}"
temporary_root="${TMPDIR:-/tmp}"
app_log="${GLOSIFY_BROWSER_APP_LOG:-$temporary_root/glosify-browser-$$.log}"
web_log="${GLOSIFY_BROWSER_WEB_LOG:-$temporary_root/glosify-browser-web-$$.log}"
mkdir -p "$(dirname "$app_log")" "$(dirname "$web_log")"
# Generate an operator ID solely for fixtures in this browser test process.
GLOSIFY_BROWSER_ADMIN_USER_ID="$(node -p 'crypto.randomUUID()')"
export GLOSIFY_BROWSER_ADMIN_USER_ID

app_pid=""
web_pid=""
cleanup() {
  local status=$?
  trap - EXIT INT TERM
  for pid in "$web_pid" "$app_pid"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null || true
      wait "$pid" 2>/dev/null || true
    fi
  done
  exit "$status"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

# Rewrites are compiled into the production bundle. Build and start it
# with the same API origin, and keep the SQL connection in the .NET process.
(
  cd "$web_directory"
  unset ConnectionStrings__DefaultConnection OPENAI_SECRET_KEY GLOSIFY_BROWSER_RUN_TOKEN
  npm run build
  node engines/verify-publish.mjs "$publish_directory"
)

(
  cd "$publish_directory"
  export ASPNETCORE_ENVIRONMENT=BrowserTesting DOTNET_ENVIRONMENT=BrowserTesting
  export ASPNETCORE_URLS="$GLOSIFY_API_ORIGIN"
  export BrowserTests__RunToken="$GLOSIFY_BROWSER_RUN_TOKEN"
  export Admin__UserIds__0="$GLOSIFY_BROWSER_ADMIN_USER_ID"
  # Challenges are tested through their first redirect only. These credentials
  # cannot authorize a provider request, and the journeys never follow it.
  export Authentication__Google__ClientId=browser-test-google Authentication__Google__ClientSecret=placeholder
  export Authentication__Microsoft__ClientId=browser-test-microsoft Authentication__Microsoft__ClientSecret=placeholder
  export Legal__ControllerName="Browser Test Operator" Legal__ContactEmail=browser-tests@example.invalid
  export BlobStorage__LocalFiles=true
  export Stripe__Enabled=false
  exec dotnet ./Glosify.Api.dll
) > "$app_log" 2>&1 &
app_pid=$!

(
  cd "$web_directory"
  unset ConnectionStrings__DefaultConnection OPENAI_SECRET_KEY GLOSIFY_BROWSER_RUN_TOKEN
  host="$(node -p 'new URL(process.env.GLOSIFY_WEB_ORIGIN).hostname.replace(/[\[\]]/g, "")')"
  exec node node_modules/next/dist/bin/next start --hostname "$host" --port "${GLOSIFY_WEB_ORIGIN##*:}"
) > "$web_log" 2>&1 &
web_pid=$!

handshake_url="$GLOSIFY_WEB_ORIGIN/_test/browser-handshake"
ready=false
for ((attempt = 1; attempt <= startup_attempts; attempt++)); do
  if ! kill -0 "$app_pid" 2>/dev/null || ! kill -0 "$web_pid" 2>/dev/null; then
    echo "A local server exited before the browser-test handshake succeeded." >&2
    break
  fi
  if [[ "$(curl --silent --output /dev/null --max-time 4 --write-out '%{http_code}' \
      --header "X-Glosify-Browser-Test-Token: $GLOSIFY_BROWSER_RUN_TOKEN" \
      "$handshake_url" || true)" == "204" ]]; then
    ready=true
    break
  fi
  sleep 2
done

if [[ "$ready" != "true" ]]; then
  echo "The local apps did not become ready at $handshake_url." >&2
  tail -n 100 "$app_log" "$web_log" >&2
  exit 1
fi

test_arguments=(
  "$repository_root/Glosify.BrowserTests/Glosify.BrowserTests.csproj"
  --configuration "$configuration"
  --no-build
  --no-restore
)
if [[ -n "${GLOSIFY_BROWSER_RESULTS_DIRECTORY:-}" ]]; then
  mkdir -p "$GLOSIFY_BROWSER_RESULTS_DIRECTORY"
  test_arguments+=(
    --logger "trx;LogFileName=glosify-browser.trx"
    --results-directory "$GLOSIFY_BROWSER_RESULTS_DIRECTORY"
  )
fi
if [[ -n "${GLOSIFY_BROWSER_TEST_FILTER:-}" ]]; then
  test_arguments+=(--filter "$GLOSIFY_BROWSER_TEST_FILTER")
fi

if dotnet test "${test_arguments[@]}"; then
  :
else
  test_status=$?
  echo "Browser journeys failed. Application log:" >&2
  tail -n 100 "$app_log" "$web_log" >&2
  exit "$test_status"
fi
