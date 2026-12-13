import type { LanguageOption } from '@/api/generated/client'

type Language = Pick<LanguageOption, 'code' | 'name' | 'isLanguageLearning'>

// Resolve display names on the server once, so browsers with a different ICU
// version hydrate the exact same labels. The API still receives catalog values.
export function languageLabels(culture: string, languages: Language[]) {
  const labels: Record<string, string> = {}
  if (culture === 'en-GB') return labels
  const names = new Intl.DisplayNames(culture, { type: 'language', fallback: 'none' })
  for (const language of languages) {
    if (!language.isLanguageLearning) continue
    // The catalog's only Portuguese option specifically teaches Brazilian Portuguese.
    const tag = language.code === 'pt' ? 'pt-BR' : language.code
    const name = names.of(tag) ?? language.name
    labels['LanguageName.' + language.name] = name
    labels['LanguageName.' + language.code] = name
  }
  return labels
}
