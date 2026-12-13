# Local migration from MVC to Next.js

The [migration PR](https://github.com/gusbo9233/Glosify-.net/pull/161)
replaces the MVC study site with a React workspace and an ASP.NET Core API.
The branch `feature/nextjs-web-api` starts from `e07f978` on `master`, which
has the same source tree as the original release commit `b7c71e46`.

## Start the workspace

Use Docker, Bash, curl, the .NET 10 SDK and Node.js with npm. Start the Docker
engine first. On a Mac with the existing Glosify Colima profile, use
`colima start --profile glosify`. From the repository root, run the following
commands. The trust step is only needed when setting up the development
certificate.

```bash
dotnet dev-certs https --trust
./scripts/dev-local.sh
```

Open [the workspace](https://localhost:3000). Use
[registration](https://localhost:3000/Account/Register) for a new local
account or [sign in](https://localhost:3000/login) with an existing one.
Select a learning language, create a quiz and add a word. Typing, flashcards,
Anki, guest samples and local PDF uploads work without paid provider keys.
Ctrl+C stops the web processes and leaves the SQL container running.

| Local address | Owner and purpose |
| --- | --- |
| [localhost:3000](https://localhost:3000) | Browser entry point, including Identity and display-language changes. A development-only HTTPS listener uses the trusted certificate. |
| `127.0.0.1:3001` | Internal Next.js dev server. The launcher supplies Node 24, installing a project-local copy under `tmp/node24` when needed. |
| [localhost:7032](https://localhost:7032/readyz) | ASP.NET Core API. `/healthz` checks the process and `/readyz` checks dependencies. The voice socket goes directly from the HTTPS listener to this host. |
| `localhost:1433` | Local SQL Server. The launcher builds the API and runs EF migrations against `GlosifyNextLocal`. |

The launcher reads the local connection from the API's HTTPS launch profile
so the EF migration and the API use the same database. It stops before
migrating if that profile targets a different server or database.
On a clean machine the launcher creates a fresh database. It never resets
another database or imports users. This workspace was initialized from a
copy of the earlier development database. The source database was left
unchanged. Development PDFs live in the ignored `Glosify.Api/.local-books`
directory. A SQL copy does not include Azure blobs. The published test host
keeps uploads in its own temporary directory and removes it on shutdown.

## Application boundaries

- [Glosify.Api](../Glosify.Api/) is the renamed ASP.NET Core host. Existing
  services, EF mappings, migrations, provider clients, quotas and access checks
  stay here. The API builds and publishes without Node. Its remaining rendered
  screens cover authentication, Identity account management and error handling.
- [Glosify.Web](../Glosify.Web/README.md) contains the App Router, React
  workspace, server-rendered public content, browser modules and typed client.
  Only the API calls external providers or talks to SQL. The browser uses
  same-origin URLs and the existing Identity session cookie.
- [Next.js rewrites](../Glosify.Web/next.config.ts) send authentication,
  assets, protocol handoffs and API calls to ASP.NET. Sign-in and sign-out
  use full navigations. The API accepts local return paths and issues the
  session cookie. React obtains a request verification token before writes.
  Mobile bearer authentication and extension handoffs remain separate.
- [Browser controllers](../Glosify.Api/Controllers/) use `/api/web`.
  [The contract](../Glosify.Web/openapi.json) is generated from
  [the development OpenAPI endpoint](https://localhost:7032/openapi/web.json).
  Regenerate the client using the [frontend instructions](../Glosify.Web/README.md#regenerate-the-api-client).
  The .NET tests compare the committed contract to the live controller schema.
- [Compatibility routing](../Glosify.Web/src/lib/legacy.ts) preserves former
  MVC links, including case-insensitive query names, guest Spanish links,
  collections, saved files, practice settings and payment returns. An old
  start link opens settings. Creating a session requires an explicit action.
- The [Live Subtitles](../Glosify.LiveSubtitles.Extension/README.md) and
  [Translator](../Glosify.Translator.Extension/README.md) development builds
  use the API for authentication and open saved work in React. The game
  handoff, extension callback flow and Stripe webhook remain on ASP.NET.
  The web origin also forwards `/Payments/Webhook` and the non-cacheable
  `/deployment-version` check to preserve their existing public URLs.

## Local acceptance checks

The checks below cover the local replacement. External provider access and
deployment have separate requirements.

| Surface | Evidence |
| --- | --- |
| Identity and account | Development signup, cookie login and logout, protected return paths, recovery information, two-factor challenges, demo restrictions and external provider redirects. |
| Public site | All 12 display cultures, localized titles and canonical alternatives, support, terms, privacy, sitemap, RTL, theme and language forms without JavaScript. |
| Guests | Starter content, language selection, personal-library handoff, in-memory practice and reader preferences. |
| Quiz library | Nested collections, move and delete, words and sentences, file validation, image extraction and editable JSON preview, repair and import. |
| Practice | Typing feedback, flashcards, direction, length, ranges, selected items, session resume, restart and retrying missed cards. |
| Anki | Membership, failed saves, unsaved edits, reveal and rating shortcuts, idempotent retries after a lost response, FSRS scheduling, statistics and both directions. |
| Books | Local PDF upload, byte ranges, navigation, text selection, speech controls, split translation, language preferences and deletion. |
| Learning coach | Chat history, context selection, streaming, tools, confirmation, cancel, recovery, undo and refreshing a changed library without losing edits. |
| Saved work and Speaking | Transcript and translation paging, details and deletion, transcript rename, model loading and switching, microphone and audio lifecycle. |
| Billing and administration | Usage, history clearing, checkout and fulfillment logic, balance, grants, capture reports, permissions, game and extension integration tests. |
| API contracts | Ownership, language scope, authorization, antiforgery, rate limits, Problem Details, cancelled SQL reads, multipart limits and compatibility of the mobile API. |

Follow [the test commands](../README.md#tests) for .NET, React, module,
extension and published-browser checks. The browser launcher builds both
sides for loopback HTTP ports 5098 and 5099. Use a disposable migrated SQL
database because these journeys write data. The launcher verifies the test
host handshake, starts and stops both processes, and checks production
assets. Run `npm run build --prefix Glosify.Web` again with the desired
origins before serving a different production bundle.

### Verification on 12–13 December 2026

The Release solution build completed without warnings or errors. The Next.js
production build, TypeScript checks, lint, formatting and OpenAPI comparison
passed. The counts exclude repeat runs. All 67 application journeys passed
with Playwright's pinned Chromium 159 and with Chrome 158 on macOS. The
extension counts include the Linux tab-capture journey run in GitHub Actions.

| Check | Passed |
| --- | ---: |
| .NET tests including SQL Server | 1,912 |
| React and routing tests | 174 |
| Browser modules and regression fixtures | 449 |
| Chromium journeys against the published API and Next.js build | 67 |
| Extension unit tests | 151 |
| Extension browser journeys including real tab capture on Linux | 19 |
| Python and Node.js release and test scripts | 22 |
| **Total** | **2,794** |

Seven opt-in AI, translation and voice tests were skipped. The HTTPS development
check also verified cookie login, return navigation, logout, cancelled requests,
the development WebSocket and the response to an expired voice session.

## Limits of local verification

- The published browser tests use local responses for provider work. They
  stop at the provider redirect for social login and exercise payment logic
  without making a real charge. Live AI, speech, cloud storage, checkout
  and external authorization require the appropriate configuration.
- Development permits email and password registration. Production still
  restricts new accounts to configured Google and Microsoft providers.
  The existing password-recovery information page does not deliver email.
  When legal contact settings are missing, the local preview marks them
  unavailable.
- The unpacked extension tests use a local mock backend. The additional
  real tab-capture test runs on Linux with X11 and xdotool.
- The [Vercel and Fly trial](../deploy/vercel/README.md) uses its own database
  and supports guests and Google sign-in. The Azure release remains pending.
  The [deployment runbook](DEPLOYMENT.md) explains the manual release gate
  and the remaining work for a coordinated rollout. Publishing only the
  ASP.NET artifact leaves the new browser pages unavailable.
