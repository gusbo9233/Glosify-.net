# GlobeGlotter (Glosify) architecture

GlobeGlotter is the product name. `Glosify.Api` contains the ASP.NET Core 10
host, services, Identity and EF Core model. It retains the `Glosify` root
namespace and the existing user-secrets ID. `Glosify.Web` contains the Next.js
App Router and React workspace. Feature services in the API own the rules for
storage, authorization, practice, metering and all external providers.

## Runtime overview

```text
Browser --> https://localhost:3000 --> Next.js on 127.0.0.1:3001 (development)
                  |                       |
                  | voice socket          | rewrites and server rendering
                  v                       v
Chrome extensions / mobile --> Glosify.Api on https://localhost:7032
          |
          +--> EF Core --> local SQL Server or Azure SQL
          +--> OpenAI Responses API (gpt-6-luna)
          +--> OpenAI Realtime Translation (gpt-realtime-translate)
          +--> ElevenLabs v3 text-to-speech
          +--> ElevenLabs Scribe v2
          +--> Azure Translator (language catalog / legacy subtitle translation)
          +--> Cloudflare subtitle translation
          +--> Azure Blob Storage
          +--> Stripe
```

The browser uses a single HTTPS origin. A local Kestrel listener uses the
trusted development certificate, sends the voice WebSocket directly to the
API, and forwards other requests to Next.js. The Node process receives no
private key. Next.js rewrites protocol, authentication and API routes. Hosted
routing has not been configured.

The browser API under `/api/web` uses the Identity cookie and the global
antiforgery policy. A browser obtains a matched token and cookie from
`GET /api/web/session/antiforgery` and sends the token in
`RequestVerificationToken` on writes. Server-rendered forms can also send
`__RequestVerificationToken`. The app uses full document navigation for
authentication and display-language changes. Login, signup, external login,
recovery information and two-factor challenges remain in ASP.NET. Mobile and
extension clients keep their existing authentication schemes and routes.

React server components request session data from the configured API origin
and disable shared caching for personalized responses. The web client reads
generated types and functions from the browser OpenAPI contract. The ASP.NET
authorization policy and owner-scoped queries remain authoritative even when
Next.js performs a page-level access check. Errors use the shared Problem
Details contract. See [the web app](../Glosify.Web/README.md) and
[local verification](local-migration.md).

## Presentation and learning context

The server-rendered home page gets its session from `/api/web/session`.
The controller derives the learning language from `ILanguageContext` and
`QuizLanguageCatalog`. A recognized learning language selects a sourced entry in
`HomeLanguageQuoteCatalog`, its locale and flag, and a representative flag region.
Anonymous, Freestyle, and unknown selections render neutral copy instead of
inventing a quotation or geographic focus. The quote catalog must cover every
language-learning entry; its regression test fails when the two catalogs drift.

`Glosify.Web/engines/home/home-globe.ts` maps flag regions to representative coordinates and projects the
checked-in land-point data into one SVG land path and one grid path. It uses a
static SVG fallback before JavaScript runs, hides the location marker for neutral
contexts, pauses animation when the page is hidden or the globe is offscreen, and
renders a stationary globe when reduced motion is requested. The coordinates
orient an illustration; they do not claim to map every place a language is spoken.

Localized journey copy advertises only active practice modes: flashcards and typed
answers, in either direction. Multiple-choice, checkbox, cloze, and custom quiz
surfaces remain retired. Source and editorial notes for the 69-language quotation
catalog live in [home-language-quotes.md](home-language-quotes.md).

## Direct OpenAI generation

All generative text and image-input work is implemented by
`OpenAiGenerativeAiClient` on the official OpenAI C# SDK and Responses API. The
model is the code constant `OpenAiModels.Luna` (`gpt-6-luna`). There is no
provider selector, alternate model, model catalog, client-side model preference,
or deployment-configured fallback.

Every request:

- sets `store: false`;
- uses medium reasoning;
- sends a SHA-256 hash of the learner ID as the safety identifier;
- uses a 180-second timeout;
- reserves credits before transport and settles confirmed token usage afterward;
- maps throttling, upstream failures, timeouts, cancellation, and invalid output
  into the existing service exceptions and Problem Details behavior.

The application retains saved assistant conversation history and replays it manually;
OpenAI-hosted conversation state is not used. Structured generation supplies
strict JSON schemas. Image extraction sends
image input to the same fixed model.

## Assistant

The assistant is application-owned end to end and runs as durable **runs**
advanced by a background worker in the web app; see
[assistant-runtime.md](assistant-runtime.md).

- `AssistantRunStore` starts runs, serves their views, and applies Stop,
  steering, approval, answers, and Resume. `AssistantRunExecutor` advances a run
  one checkpointed step at a time; `AssistantRunWorker` claims runs under leases.
- Messages are split into parts (text, tool calls, app context, notes).
  `AssistantConversation` rebuilds the provider history from them for every model
  call and bounds it by pruning old tool output, then summarizing.
- The system prompt (`Prompts/*.md`) and each mode's tool list are static, so
  requests share a cacheable prefix; per-message facts travel with the message and
  per-step state is sent last.
- `AssistantToolbox` holds the typed tools. Write tools propose changes;
  `ChangeApplier` saves them and journals them for Undo. Deletions and moves wait
  for approval.
- `AssistantSyncAdapter` serves the request-reply endpoints from the same runtime.

## Realtime subtitles

Enhanced subtitles use a server-side WebSocket relay to the fixed URL:

```text
wss://api.openai.com/v1/realtime/translations?model=gpt-realtime-translate
```

The relay authenticates with `OPENAI_SECRET_KEY`, sends the hashed safety
identifier, uses the existing single-use relay-token authorization and duration
billing, and sends `session.close` during graceful shutdown. The extension never
receives the OpenAI key. Its existing message protocol and reconnect behavior are
preserved.

Scribe mode remains the user-selectable alternative: ElevenLabs Scribe v2
produces evolving source text and Cloudflare M2M100 translates it. Enhanced mode
can also send audio to Scribe when the user separately enables saved source
transcripts. GlobeGlotter does not store tab audio.

## Data and accounting

SQL Server stores Identity data, quizzes, books, chats, transcripts, credit
reservations, usage debits, and provider usage. New text and vision usage rows
use provider `openai` and model `gpt-6-luna`; enhanced subtitle rows
use provider `openai` and model `gpt-realtime-translate`. Historical provider
values, including rows from retired features, remain valid database history.

The checked-in budget prices include the reviewed SEK conversion and 15% safety
markup:

| Meter | Price |
|---|---:|
| Luna input | 1.1187 SEK / million tokens |
| Luna output | 6.7117 SEK / million tokens |
| Realtime translation | 0.3804 SEK / audio minute |
| Realtime translation + saved Scribe transcript | 0.4531 SEK / minute |
| Scribe + Cloudflare estimate | 0.35 SEK / minute |

## Security and privacy boundaries

- `OPENAI_SECRET_KEY`, Speech, Cloudflare, Scribe, Stripe, and storage
  credentials are server-only.
- Controllers enforce ownership before loading or changing learner data.
- Assistant tool results and learner content are treated as untrusted data, not
  instructions.
- Antiforgery, authorization policies, input limits, rate limits, and the shared
  Problem Details mapping stay at the HTTP boundary.
- Telemetry records identifiers, classifications, timings, and usage according
  to feature policy; provider safety identifiers are one-way hashes.

## Repository map

```text
Glosify.Api/                     ASP.NET API, Identity, feature services and EF migrations
Glosify.Web/                     Next.js routes, React, browser modules and generated client
Glosify.Tests/                   .NET behavior and contract tests
Glosify.BrowserTests/            Chromium end-to-end tests
Glosify.ClientTests/             browser JavaScript tests
Glosify.LiveSubtitles.Extension/ Live subtitles extension and tests
Glosify.Translator.Extension/    Translator extension and tests
docs/                            ADRs, operations, analytics, screenshots
scripts/                         local development and operations helpers
```

ADRs in `docs/adr/` record decisions at the time they were made. Current code,
tests, migrations, CI, and this document are authoritative for the active
runtime.

### Fractional credit accounting

Credit accounts and transaction amounts use SQL `decimal(19,6)` and .NET decimal
arithmetic. Token charges use actual token counts; TTS uses an explicit character
price and SEK-to-credit conversion. Calculated charges round upward only to a
microcredit. Reservations, eligibility, settlement, refunds and releases operate
on exact balances; integer UI/API balances are presentation-only projections.
The credit account version is read before reservation terminal state so concurrent
settlements cannot debit the same reservation against a newer account version.
Financial history is retained, and integer-only applications are incompatible
with the fractional ledger. See DEPLOYMENT.md for the coordinated maintenance
and financial fingerprint checks.

Token settlement cannot debit more user credits than its reservation, even when
prompt estimates are low; actual provider usage and cost are still recorded in
full. Integer presentation saturates at the signed 32-bit bounds for unusually
large balances, while the ledger and spending checks retain the exact decimal
amount.
