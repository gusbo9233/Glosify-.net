// Test the isolated trial without signing in or contacting any paid provider.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'

const origin = 'https://glosify-api-trial.fly.dev'
const request = (path, init = {}) =>
  fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(45_000), ...init })

const started = Date.now()
// A cold SQL Server can take longer than the ordinary per-request timeout.
const readiness = AbortSignal.timeout(150_000)
for (;;) {
  const ready = await request('/readyz', { signal: readiness })
  const status = await ready.text()
  if (ready.ok && status === 'Healthy') break
  if (![502, 503, 504].includes(ready.status)) {
    throw new Error(`Trial readiness failed with HTTP ${ready.status}`)
  }
  await delay(3_000, undefined, { signal: readiness })
}
console.log(`Database ready in ${Date.now() - started} ms`)

const live = await request('/healthz')
assert.equal(live.status, 200)
assert.equal(await live.text(), 'Healthy')
assert.ok(live.headers.has('strict-transport-security'))
const revision = (await (await request('/deployment-version')).text()).trim()
assert.match(revision, /^[0-9a-f]{40}$/)
if (process.argv[2]) assert.equal(revision, process.argv[2])

const expected = JSON.parse(await readFile(new URL('../../Glosify.Web/openapi.json', import.meta.url)))
const contract = await (await request('/openapi/web.json')).json()
assert.deepEqual(contract, { ...expected, servers: [{ url: origin + '/' }] })
console.log(`Verified ${revision} and ${Object.keys(contract.paths).length} OpenAPI paths`)

for (const path of ['/login', '/Account/Register']) {
  const page = await request(path)
  assert.equal(page.status, 200, path)
  assert.ok((await page.text()).includes('name="__RequestVerificationToken"'), path)
}
for (const culture of ['en-GB', 'sv-SE']) {
  const text = await request('/api/web/text/' + culture)
  assert.equal(text.status, 200, culture)
  assert.ok((await text.json())['Auth.LoginTitle'], culture)
}
console.log('Verified rendered Identity forms and localized UI text')

const balance = await request('/api/web/account/balance')
assert.equal(balance.status, 401)
assert.equal((await balance.json()).code, 'unauthorized')

const languages = '/api/web/languages'
const session = '/api/web/session'
const headers = { 'Content-Type': 'application/json' }
const update = { method: 'PUT', headers, body: JSON.stringify({ language: 'Spanish' }) }
const denied = await request(languages, update)
assert.equal(denied.status, 400)
await denied.text()

const csrf = await request(session + '/antiforgery')
assert.equal(csrf.status, 200)
const cookie = csrf.headers.getSetCookie().find((value) => value.startsWith('.AspNetCore.Antiforgery.'))
assert.ok(
  cookie && /; secure/i.test(cookie) && /; httponly/i.test(cookie),
  'Expected a secure antiforgery cookie',
)
headers.Cookie = cookie.split(';')[0]
headers.RequestVerificationToken = (await csrf.json()).token
assert.ok(headers.RequestVerificationToken)
const saved = await request(languages, update)
assert.equal(saved.status, 200)
assert.equal((await saved.json()).code, 'es')
const guest = saved.headers.getSetCookie().find((value) => value.startsWith('glosify.guest-language='))
assert.ok(guest && /; secure/i.test(guest) && /; httponly/i.test(guest), 'Expected a secure guest cookie')
headers.Cookie += '; ' + guest.split(';')[0]
const current = await (await request(session, { headers: { Cookie: headers.Cookie } })).json()
assert.equal(current.userId, null)
assert.equal(current.language.code, 'es')
assert.equal(current.paymentsEnabled, false)
assert.equal(current.avatarEnabled, false)
assert.equal((await request(languages, { method: 'DELETE', headers })).status, 204)
console.log('Verified authorization, antiforgery and the guest language cookie round trip')
