# Vercel frontend trial

Open [GlobeGlotter](https://glosify-web-trial.vercel.app/) and
[pick a language](https://glosify-web-trial.vercel.app/languages).
Try [sample practice](https://glosify-web-trial.vercel.app/preview/quiz/sample/settings)
or [the sample reader](https://glosify-web-trial.vercel.app/preview/books/sample).
Guests can use the samples without an account. [Continue with Google](https://glosify-web-trial.vercel.app/login)
creates or opens a separate trial account. Use synthetic study data.
Payments, paid speech and personal book storage are disabled.

The [Vercel project](https://vercel.com/gusbo923-2444/glosify-web-trial)
serves the React application. [Next.js rewrites](../../Glosify.Web/next.config.ts)
forward API requests, Identity pages and sample files to the
[Fly trial](../fly/README.md) under the same browser origin. On 13 December
2026 a fresh mobile browser opened the language picker with both Fly Machines
suspended. The search field responded in 2.8 seconds and the selection persisted.
A full SQL restart takes longer. If the site returns 503, wait for
[database readiness](https://glosify-web-trial.vercel.app/readyz) and reload.

## Settings

The project has no Git connection or custom domain. Its Production slot
serves only the trial. A Git push cannot publish it. The public trial domain
sends `X-Robots-Tag: noindex, nofollow`. Anyone with the URL can still visit.

| Project setting | Value |
| --- | --- |
| Framework and runtime | Next.js on Node 24 |
| Deployment root | Contents of `Glosify.Web` |
| Function region | Frankfurt (`fra1`), alongside Fly |
| `GLOSIFY_API_ORIGIN` | `https://glosify-api-trial.fly.dev` |
| `GLOSIFY_WEB_ORIGIN` | `https://glosify-web-trial.vercel.app` |

Both URLs are set for Production and Preview. Redeploy after changing them.
Next.js uses them during the build for routing and canonical URLs and at
runtime for server requests. Keep SQL and provider secrets on the API.
[vercel.json](../../Glosify.Web/vercel.json) installs the two locked dependency
trees before the production build generates the browser engines.

Use the stable trial domain for [Google sign-in](../fly/README.md#google-sign-in).
Keep `/Account/ExternalLogin`, `/signin-google` and
`/Account/ExternalLoginCallback` routed to the same API. Google returns to
the domain where the sign-in flow began and the browser holds its cookie.

## Verify the live trial

Run these checks at the repository root with Node 24.

```bash
node deploy/fly/smoke.mjs
node deploy/vercel/smoke.mjs
```

The [web check](smoke.mjs) verifies the API through Vercel, both Google
redirects, the language form, session cache policy, sitemap, legacy usage
redirect and decoder. It stops before the Google account chooser.
An optional argument to either command checks the full **API** commit SHA.
The [version endpoint](https://glosify-web-trial.vercel.app/deployment-version)
comes from Fly. Vercel records the frontend commit as `trialRevision`.

## Update just this frontend

Use a tested commit with a compatible API. Sign in with
`npx --yes vercel@69.1.0 login` if needed. From the repository root, export
only the committed web files and target this specific project. The Vercel
CLI uses [`--prod`](https://vercel.com/docs/cli/deploy) to update the
project's stable trial address.

```bash
(
  set -euo pipefail
  rev=$(git rev-parse HEAD)
  scratch=$(mktemp -d)
  trap 'rm -rf "$scratch"' EXIT
  git archive "$rev:Glosify.Web" | tar -xf - -C "$scratch"
  npx --yes vercel@69.1.0 deploy --cwd "$scratch" \
    --scope gusbo923-2444 --project glosify-web-trial \
    --prod --yes --non-interactive --meta "trialRevision=$rev"
  node deploy/vercel/smoke.mjs
)
```

To inspect the upload without deploying, add `--dry` to the deploy command.
To roll back, promote a previous healthy deployment in this trial project's
dashboard. When retiring the trial, remove the Vercel project before deleting
the [Fly apps and SQL volume](../fly/README.md#costs-and-cleanup).
