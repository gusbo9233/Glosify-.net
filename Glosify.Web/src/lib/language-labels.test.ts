import { describe, it, expect } from 'vitest'
import { languageLabels } from './language-labels'
import { publicCultures } from './public'

const languages = [
  { code: 'es', name: 'Spanish', isLanguageLearning: true },
  { code: 'pt', name: 'Portuguese (Brazil)', isLanguageLearning: true },
  { code: 'zh-Hans', name: 'Chinese (Simplified)', isLanguageLearning: true },
  { code: 'free', name: 'Freestyle', isLanguageLearning: false },
]
describe('learning language labels', () => {
  it('uses the original catalog for English and preserves Freestyle as a mode', () => {
    expect(languageLabels('en-GB', languages)).toEqual({})
    expect(languageLabels('sv-SE', languages)).not.toHaveProperty(['LanguageName.Freestyle'])
  })
  it('looks up names and language codes without changing a selection', () => {
    const labels = languageLabels('sv-SE', languages)
    expect(labels['LanguageName.Spanish']).toBe('spanska')
    expect(labels['LanguageName.es']).toBe('spanska')
    expect(labels['LanguageName.pt']).toMatch(/brasili/i)
    expect(languages[0].name).toBe('Spanish')
  })
  it.each(publicCultures.slice(1))('makes every label available for %s', (culture) => {
    const labels = languageLabels(culture, languages)
    for (const { name, code } of languages.slice(0, 3)) {
      expect(labels['LanguageName.' + name]).toBeTruthy()
      expect(labels['LanguageName.' + code]).toBe(labels['LanguageName.' + name])
    }
  })
})
