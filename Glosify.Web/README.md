# GlobeGlotter web app

Next.js owns page routing and server rendering. React owns the study workspace
and layout. The [ASP.NET Core API](../Glosify.Api/) owns sign-in, authorization,
data access and all business logic. See [the migration guide](../docs/local-migration.md)
for compatibility and verification.

## Run locally

From the repository root, start Docker and run the following commands.

```bash
dotnet dev-certs https --trust
./scripts/dev-local.sh
```

Open [the workspace](https://localhost:3000). The script starts both apps,
checks the isolated local database, and can supply a project-local Node 24.
The login and registration pages use this same web origin. Keep the port
in the browser address bar when testing sign-in or switching accounts.

To work on the frontend separately with an already running API, run the
following commands here with Node 24 and .NET 10 installed.

```bash
npm ci
npm ci --prefix engines
npm run dev
```

- Port 3000 is the browser entry point. The development-only Kestrel helper
  uses the trusted ASP.NET development certificate directly. Node trusts the
  system CA store. No private key export is needed.
- Port 3001 is the internal Next.js development server on 127.0.0.1. Use the
  HTTPS entry point for WebSockets and cookies. Ctrl+C stops both frontend
  processes. The voice socket goes straight from Kestrel to the API.
- Port 7032 hosts ASP.NET and `/readyz`. The HTTPS launch profile in
  `Glosify.Api` selects `GlosifyNextLocal` and local PDF storage. On macOS,
  the launcher defaults the API to HTTP/1.1 to avoid errors during HTTP/2
  connection shutdown. HTTPS certificate verification stays enabled. Set
  `Kestrel__EndpointDefaults__Protocols=Http1AndHttp2` to test both protocols.
- The API and web origins have localhost defaults. To override them for a
  separate build, export `GLOSIFY_API_ORIGIN` and `GLOSIFY_WEB_ORIGIN` in the
  shell before building and starting. Keep the values consistent because
  rewrites and the sitemap are compiled at build time. The `.env.example`
  file shows the defaults. No database or provider secrets belong here.

## Where to make changes

| Area | Source |
| --- | --- |
| App Router, page metadata, public documents and compatibility routes | `src/app`, `src/lib/legacy.ts`, `src/proxy.ts` |
| Session, antiforgery, server requests and API failures | `src/lib/server.ts`, `src/api/request.ts` |
| Layout, preferences, language tools and shared controls | `src/components`, `src/hooks` |
| Practice, libraries, coach, billing and administration | `src/features` |
| Theme, responsive layouts and focus styles | `src/styles` |
| PDF, speech, WebGL, audio and workers | [engines](engines/README.md) |
| Translation dictionaries | `../Glosify.Api/Resources/Localization.UiText*.resx` |
| Localized public documents | `src/features/legal` |

TanStack Query manages server state. Study components own unsaved answers and
edits locally. The coach shares context through Zustand. Radix provides dialogs
and menus. Form inputs in React still undergo full validation in ASP.NET.

Use the typed client to call `/api/web`. Its request function obtains an
antiforgery token for writes and sends the Identity cookie to the same origin.
It never retries a failed write automatically. New account pages and sign-out
must use a full navigation so the next document reads the new session. Keep
the mobile bearer API separate from cookie-only endpoints.

## Regenerate the API client

Start the development API and run these commands inside `Glosify.Web`.

```bash
curl -fsS https://localhost:7032/openapi/web.json -o openapi.json
npm run generate
npm run typecheck
```

Save the contract and `src/api/generated/client.ts` together. The .NET contract
test compares the generated API document with the checked-in snapshot. CI also
regenerates the client from that snapshot and checks for differences.

## Verify

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run lint --prefix engines
npm run typecheck --prefix engines
npm run build
```

Use [the repository test instructions](../README.md#tests) for the module
suite, SQL integration tests, the two unpacked extensions and Chromium
journeys. The browser launcher builds a production frontend for its temporary
HTTP origins. Run `npm run build` again before starting that bundle with other
origins. Use `npm run dev` for the local HTTPS session.
