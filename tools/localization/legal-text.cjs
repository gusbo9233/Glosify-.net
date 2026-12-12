/** Extract visible text only. Locale data must never be treated as TypeScript source. */
const ts = require('../../Glosify.Web/node_modules/typescript')
const fs = require('node:fs')
const { locale, translations } = JSON.parse(fs.readFileSync(0, 'utf8'))
if (!/^[a-z]{2}(?:-[a-zA-Z0-9]+)?$/.test(locale)) throw new Error('Invalid locale')
const template = fs.readFileSync('Glosify.Web/src/features/legal/en-GB.tsx', 'utf8')
  .replace(/href="\/(privacy|terms|support)\/english"/g, 'href="/' + locale + '/$1"')
  .replace(/function (Terms|Privacy)\(\{ contact \}/g, 'function $1({ contact, text }')
  .replace(/(function (Privacy|Terms)\([\s\S]*?<\/header>)/g, (header, _, name) => header + '\n' +
    '        <aside className="legal-language-notice">{text["Legal.EnglishGoverns"]} ' +
    '<DocumentLink href="/' + name.toLowerCase() + '/english">Read the governing English version</DocumentLink>.</aside>')
const doc = ts.createSourceFile('legal.tsx', template, ts.ScriptTarget.Latest, true)
if (doc.parseDiagnostics.length || (template.match(/legal-language-notice/g) || []).length !== 2)
  throw new Error('Unexpected legal document structure')
const groups = {}
const changes = []
function add(group, node, value, isText) {
  const clean = value.trim()
  if (!/\p{L}/u.test(clean)) return
  const texts = (groups[group] ??= {})
  const key = group + '_' + Object.keys(texts).length
  texts[key] = clean
  if (translations) {
    const translated = translations[group]?.[key]
    if (typeof translated !== 'string' || !translated.trim()) throw new Error('Missing translation for ' + key)
    const literal = JSON.stringify(translated.trim())
    const offset = isText ? node.pos + value.indexOf(clean) : node.getStart()
    const end = isText ? offset + clean.length : node.end
    const replacement = isText || ts.isJsxAttribute(node.parent) ? '{' + literal + '}' : literal
    changes.push({offset, end, replacement})
  }
}
function visit(node, group) {
  if (ts.isFunctionDeclaration(node)) group = node.name.text.toLowerCase()
  if (ts.isJsxText(node)) add(group, node, node.text, true)
  if (ts.isStringLiteral(node)) {
    if (ts.isJsxAttribute(node.parent) && node.parent.name.text === 'aria-label')
      add(group, node, node.text, false)
    if (ts.isVariableDeclaration(node.parent)) {
      const match = /^(terms|privacy|support)(Title|Description)$/.exec(node.parent.name.text)
      if (match) add(match[1], node, node.text, false)
    }
  }
  ts.forEachChild(node, child => visit(child, group))
}
visit(doc)
if (translations) {
  let result = template
  for (const {offset, end, replacement} of changes.reverse())
    result = result.slice(0, offset) + replacement + result.slice(end)
  if (ts.createSourceFile('legal.tsx', result, ts.ScriptTarget.Latest, true).parseDiagnostics.length)
    throw new Error('Could not generate translated document')
  process.stdout.write(result)
} else {
  process.stdout.write(JSON.stringify(groups))
}
