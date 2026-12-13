import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Health checks can pass even if the Linux assembly lacks its compiled UI.
const [source, publish] = process.argv.slice(2)
assert.ok(source && publish, 'Usage: node deploy/fly/verify-publish.mjs <API source> <publish directory>')
const assembly = await readFile(join(publish, 'Glosify.Api.dll'))
const views = (await readdir(join(source, 'Views'), { recursive: true })).filter((name) =>
  name.endsWith('.cshtml'),
)
const resources = (await readdir(join(source, 'Resources'))).filter((name) =>
  /^Localization\.UiText(\..+)?\.resx$/.test(name),
)
assert.ok(views.includes('Account/Login.cshtml') && views.includes('Account/Register.cshtml'))
assert.ok(resources.includes('Localization.UiText.resx'))
for (const view of views) {
  assert.ok(assembly.includes('/Views/' + view), `Missing compiled Razor view: ${view}`)
}
for (const file of resources) {
  const name = 'Glosify.Resources.' + file.replace(/\.resx$/, '.resources')
  assert.ok(assembly.includes(name), `Missing embedded localization resource: ${file}`)
}
console.log(`Verified ${views.length} Razor views and ${resources.length} dictionaries in Glosify.Api.dll`)
