const dictionaryCodes = new Map([
  ['english', 'en'],
  ['estonian', 'et'],
  ['german', 'de'],
  ['polish', 'pl'],
  ['ukrainian', 'uk'],
])

export function dictionaryUrl(language: string, text: string) {
  const code = dictionaryCodes.get(language.trim().toLowerCase())
  const entry = text.trim().replaceAll(' ', '_')
  if (!code || !entry) return
  return 'https://' + code + '.wiktionary.org/wiki/' + encodeURIComponent(entry)
}

export const maxPracticeItems = 1000

export function lengthOptions(available: number) {
  if (available <= 0) return []
  const options = [
    { size: 10, label: 'Settings.Quick' },
    { size: 20, label: 'Settings.Standard' },
  ].filter(({ size }) => size < available)
  options.push({
    size: Math.min(maxPracticeItems, available),
    label: available > maxPracticeItems ? 'Settings.Maximum' : 'Common.All',
  })
  return options
}

export function rangeCount(length: number, start: number, end: number) {
  return Math.max(0, Math.ceil((length * end) / 100) - Math.floor((length * start) / 100))
}
