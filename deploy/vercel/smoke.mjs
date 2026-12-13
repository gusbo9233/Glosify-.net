// Check the public trial from the browser origin. No account or provider keys required.
import assert from 'node:assert/strict'

const origin = 'https://glosify-web-trial.vercel.app'
async function get(path, status = 200) {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(45_000) })
  assert.equal(response.status, status, `${path} returned HTTP ${response.status}`)
  return response
}

const version = await get('/deployment-version')
const revision = (await version.text()).trim()
assert.match(revision, /^[a-f0-9]{40}$/)
if (process.argv[2]) assert.equal(revision, process.argv[2])
assert.equal(await (await get('/readyz')).text(), 'Healthy')
const session = await get('/api/web/session')
assert.match(session.headers.get('cache-control') ?? '', /no-store/i)
assert.equal((await session.json()).userId, null)
assert.equal((await (await get('/api/web/account/balance', 401)).json()).code, 'unauthorized')
console.log(`Vercel reached the healthy Fly API at ${revision}`)

// Inspect the OAuth challenge without following it to Google or signing in.
for (const path of ['/login', '/Account/Register']) {
  const page = await get(path)
  const html = await page.text()
  assert.ok(html.includes('name="provider" value="Google"'), `Missing Google button on ${path}`)
  const token = html.match(/<input[^>]*name="__RequestVerificationToken"[^>]*value="([^"]+)"/)?.[1]
  const cookie = page.headers.getSetCookie().find((value) => value.startsWith('.AspNetCore.Antiforgery.'))
  assert.ok(token && cookie, `Missing form verification on ${path}`)
  const challenge = await fetch(origin + '/Account/ExternalLogin', {
    method: 'POST',
    headers: { Cookie: cookie.split(';')[0] },
    body: new URLSearchParams({
      provider: 'Google',
      returnUrl: '/settings',
      __RequestVerificationToken: token,
    }),
    redirect: 'manual',
    signal: AbortSignal.timeout(45_000),
  })
  assert.equal(challenge.status, 302)
  const destination = new URL(challenge.headers.get('location'))
  assert.equal(destination.origin, 'https://accounts.google.com')
  assert.equal(destination.searchParams.get('redirect_uri'), origin + '/signin-google')
  assert.ok(destination.searchParams.get('state'))
  const correlation = challenge.headers
    .getSetCookie()
    .find((value) => value.startsWith('.AspNetCore.Correlation.'))
  assert.ok(correlation && /; secure/i.test(correlation) && /; httponly/i.test(correlation))
  assert.doesNotMatch(correlation, /;\s*domain=/i, 'The correlation cookie must stay on the web host')
}
console.log('Verified Google sign-in and registration redirects on the Vercel origin')

const home = await get('/')
assert.match(home.headers.get('x-robots-tag') ?? '', /noindex/i)
assert.match(home.headers.get('content-security-policy') ?? '', /nonce-/)
assert.ok((await home.text()).includes(`rel="canonical" href="${origin}"`))
const sitemap = await (await get('/sitemap.xml')).text()
const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])
assert.ok(locations.includes(origin + '/'))
assert.ok(locations.every((url) => new URL(url).origin === origin))

const picker = await get('/languages')
assert.match(picker.headers.get('cache-control') ?? '', /no-store/i)
assert.ok(
  picker.headers
    .getSetCookie()
    .some(
      (cookie) =>
        cookie.startsWith('.AspNetCore.Antiforgery.') &&
        /; secure/i.test(cookie) &&
        /; httponly/i.test(cookie),
    ),
)
assert.ok((await picker.text()).includes('name="__RequestVerificationToken"'))
const legacy = await get('/Account/Usage', 307)
assert.equal(new URL(legacy.headers.get('location'), origin).href, origin + '/account/usage')
const worker = await get('/js/avatar/meshopt.worker.js')
assert.match(worker.headers.get('content-security-policy') ?? '', /wasm-unsafe-eval/)
assert.ok((await worker.arrayBuffer()).byteLength > 0)
console.log(`Verified ${locations.length} sitemap URLs, guest form, legacy routing and decoder worker`)
