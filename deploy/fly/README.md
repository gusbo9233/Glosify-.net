# Fly.io API trial

This is the isolated, non-production backend for the React migration. Try
[the anonymous session](https://glosify-api-trial.fly.dev/api/web/session),
[the language catalog](https://glosify-api-trial.fly.dev/api/web/languages)
or [the browser API schema](https://glosify-api-trial.fly.dev/openapi/web.json).
The [React frontend](https://glosify-web-trial.vercel.app/) runs on Vercel.
See the [web trial instructions](../vercel/README.md) or run React locally
as described below. Use synthetic data and a fresh browser profile.

The API uses the existing `Testing` environment and publishes its schema.
Guests can use the samples. [Google sign-in](https://glosify-web-trial.vercel.app/login)
creates a separate account in the private trial database. Azure accounts and
study data remain separate. Payments, paid providers, Microsoft sign-in,
shared cookies and Azure book storage are disabled.

## Google sign-in

Start sign-in on the stable Vercel domain. A preview, localhost or direct
Fly URL cannot share the browser's correlation cookie with that domain.
The Google client must list the following exact authorized redirect URI.

```text
https://glosify-web-trial.vercel.app/signin-google
```

The API pins the [public origin](api.toml) for both the authorization
request and the code exchange. Fly keeps its own Host header. Leave
`Authentication__Google__PublicOrigin` unset for same-host deployments.
The API's Fly secrets contain `Authentication__Google__ClientId` and
`Authentication__Google__ClientSecret`. Keep the downloaded OAuth JSON
out of the project and never put the secret on Vercel.

This trial currently shares the Azure app's Google OAuth client ID with
a different client secret. [Google's OAuth policy](https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance)
requires separate projects for testing and production. Move the trial to
a dedicated client in a testing project to resolve that conflict. When
switching clients or retiring the trial, remove only the trial redirect
from the shared client and preserve the production redirects.

## Try it

From the repository root with Node 24, run the smoke test before opening the
local UI. It waits for readiness, checks the API contract, exercises a denied
request and makes a guest language change with an antiforgery token.

```bash
node deploy/fly/smoke.mjs
```

With the [web dependencies and HTTPS development certificate](../../Glosify.Web/README.md)
already set up, run this command and visit [the language picker](https://localhost:3000/languages).
The API origin applies only to this command. Stop the local UI with Ctrl+C.

```bash
GLOSIFY_API_ORIGIN=https://glosify-api-trial.fly.dev npm run dev --prefix Glosify.Web
```

Use the local web origin for all browser navigation. Next.js forwards cookies
to the configured API. Keep other localhost sessions out of the test profile.
The Fly URL serves API and Identity routes. It has no React home page.

## Operations

Both apps use Frankfurt and the custom `glosify-trial` network.

| App | Access | Resources |
| --- | --- | --- |
| [glosify-api-trial](https://fly.io/apps/glosify-api-trial) | Public HTTPS through Fly Proxy | One shared CPU, 1 GB RAM |
| [glosify-sql-trial](https://fly.io/apps/glosify-sql-trial) | Private Flycast on port 1433 | Two shared CPUs, 3 GB RAM, 3 GB encrypted volume |

Both Machines suspend on idle and resume on demand. On 13 December 2026,
one public request to [the readiness endpoint](https://glosify-api-trial.fly.dev/readyz)
woke both suspended Machines and returned `Healthy` in 2.1 seconds.
[Fly recommends smaller Machines for suspension](https://docs.fly.io/reference/suspend-resume).
SQL needs the extra memory. A full cold start can take about 90 seconds.
Requests may return 503 until the SQL schema and accounting checks pass.
The [smoke test](smoke.mjs) retries readiness.
An API restart can end practice sessions and invalidate earlier cookies.

```bash
fly status -a glosify-api-trial
fly status -a glosify-sql-trial
fly checks list -a glosify-api-trial
fly ips list -a glosify-sql-trial
fly billing usage --org personal --by app
```

Keep the API on a single Machine with `--ha=false` and immediate updates.
[ADR 0001](../../docs/adr/0001-single-instance-state.md) explains why two API
processes must never share the database. Keep the IPv4-only listener behind
Fly’s HTTP handler. [Fly Proxy](https://docs.fly.io/networking/request-headers)
provides the client IP. The API ignores the forwarded host and direct IPv6
peers when resolving that address.

The SQL app must have exactly one **private ingress** address. Always pass
`--no-public-ips --ha=false` for any SQL deployment. A public address would
expose the TCP service. Keep the volume mounted at `/var/opt/mssql`.
This is SQL Server Developer for non-production use.

The runtime login has data access in `GlosifyFlyTrial` and cannot create
tables or write migration history. Run schema changes separately with
`dotnet ef database update` through a temporary loopback-only Fly proxy
and a separate migration login. Verify the target before running EF and
remove that login afterwards. Never import Azure data or use production
connection strings.

The SQL administrator password is a secret on the SQL app only. Alongside
its Google settings the API has `ConnectionStrings__DefaultConnection`, `Abuse__SignupHashKey` and
`TRIAL_SQL_CERT`. The latter contains the base64-encoded public certificate
mounted at `/app/fly-sql.pem`. SqlClient uses mandatory TLS, exact certificate
matching and `TrustServerCertificate=False`. Rotate the certificate on both
sides before 11 June 2027 if the trial remains active. Its private key stays
on the encrypted SQL volume.

## Update just the API

Use a tested commit on the trial branch, with a compatible SQL schema.
Run the following from the repository root with Git, Node 24, the .NET 10 SDK,
the Docker CLI and an authenticated Fly CLI. This publishes only the
Linux API artifact. The Next.js app and Azure release workflow are separate.
Build in the workspace with a physical path. On macOS, publishing from
the system temporary path produced an API without compiled account pages.
[Check the assembly](verify-publish.mjs) before pushing an image, since
the database readiness check cannot detect missing Razor views.

For a rollback to commit `0b0310e`, use the verified image
`registry.fly.io/glosify-api-trial:0b0310e83ad9af62d6bc3220f2ff88b95519e6bc-views`.
The original tag without `-views` lacks the account pages and dictionaries.

```bash
(
  set -euo pipefail
  rev=$(git rev-parse HEAD)
  git diff --exit-code "$rev" -- deploy/fly Glosify.Web/openapi.json
  mkdir -p tmp/fly-trial
  scratch=$(mktemp -d "$(pwd -P)/tmp/fly-trial/publish.XXXXXXXX")
  trap 'rm -rf "$scratch"' EXIT
  export DOCKER_CONFIG="$scratch/docker"
  mkdir -m 700 "$DOCKER_CONFIG" "$scratch/src"
  git archive "$rev" Glosify.Api Directory.Build.props Directory.Build.targets \
    Directory.Packages.props global.json .editorconfig | tar -x -C "$scratch/src"
  project="$scratch/src/Glosify.Api/Glosify.Api.csproj"
  dotnet publish "$project" -c Release -r linux-x64 --self-contained false \
    --artifacts-path "$scratch/build" \
    -p:UseAppHost=false -p:DebugType=None -p:DebugSymbols=false \
    -p:WarningsNotAsErrors= -o "$scratch/publish"
  node deploy/fly/verify-publish.mjs "$scratch/src/Glosify.Api" "$scratch/publish"
  printf '%s\n' "$rev" > "$scratch/publish/deployment-commit.txt"
  chmod -R a+rX "$scratch/publish"
  fly auth docker
  dotnet msbuild "$project" -t:PublishContainer -p:Configuration=Release \
    -p:RuntimeIdentifier=linux-x64 -p:SelfContained=false -p:UseAppHost=false \
    -p:ArtifactsPath="$scratch/build" -p:PublishDir="$scratch/publish/" \
    -p:ContainerRegistry=registry.fly.io \
    -p:ContainerRepository=glosify-api-trial -p:ContainerImageTag="$rev" -p:ContainerUser=1654
  fly deploy -a glosify-api-trial -c deploy/fly/api.toml --ha=false \
    --image "registry.fly.io/glosify-api-trial:$rev" --wait-timeout 6m
  node deploy/fly/smoke.mjs "$rev"
  node deploy/vercel/smoke.mjs "$rev"
)
```

## Costs and cleanup

[Suspension](https://docs.fly.io/launch/autostop-autostart) stops CPU and RAM
charges. Fly still counts the root file systems and SQL volume toward usage.
The [current storage rate](https://docs.fly.io/about/pricing) puts the 3 GB
volume alone at $0.45 per month. Check the billing dashboard for total usage.
With a card on file, using up the [Free plan’s $5 monthly allowance](https://docs.fly.io/about/free-plan)
automatically switches the organization to paid billing for the entire month.

When the trial is over, remove the Vercel frontend first, then delete the
API app followed by the SQL app from their Fly dashboards. Confirm that the
SQL volume is gone and check the billing dashboard. Deletion discards trial data.
