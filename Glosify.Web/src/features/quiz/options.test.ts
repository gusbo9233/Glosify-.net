import { describe, it, expect } from 'vitest'
import { dictionaryUrl, lengthOptions, rangeCount } from './options'

describe('practice settings', () => {
  it('offers no session length for an empty list and a single option for a short one', () => {
    expect(lengthOptions(0)).toEqual([])
    expect(lengthOptions(4)).toEqual([{ size: 4, label: 'Common.All' }])
  })
  it('caps the presets separately for words and sentences', () => {
    expect(lengthOptions(42).map((p) => p.size)).toEqual([10, 20, 42])
    expect(lengthOptions(13).map((p) => p.size)).toEqual([10, 13])
    expect(lengthOptions(20).map((p) => p.size)).toEqual([10, 20])
  })
  it('distinguishes all from the maximum session size', () => {
    expect(lengthOptions(201).at(-1)).toEqual({ size: 201, label: 'Common.All' })
    expect(lengthOptions(1000).at(-1)).toEqual({ size: 1000, label: 'Common.All' })
    expect(lengthOptions(1500)).toEqual([
      { size: 10, label: 'Settings.Quick' },
      { size: 20, label: 'Settings.Standard' },
      { size: 1000, label: 'Settings.Maximum' },
    ])
  })
  it('rounds the range boundaries in the same direction as practice loaders', () => {
    expect(rangeCount(0, 0, 100)).toBe(0)
    expect(rangeCount(3, 34, 65)).toBe(1)
    expect(rangeCount(11, 80, 100)).toBe(3)
    expect(rangeCount(42, 0, 50)).toBe(21)
  })
})
describe('Wiktionary links', () => {
  it('uses the quiz language for local dictionaries', () => {
    expect(dictionaryUrl('Polish', 'jak')).toBe('https://pl.wiktionary.org/wiki/jak')
    expect(dictionaryUrl(' uKrAiNian ', 'так')).toBe('https://uk.wiktionary.org/wiki/%D1%82%D0%B0%D0%BA')
  })
  it('escapes diacritics and joins words with underscores', () => {
    expect(dictionaryUrl('Polish', ' robić coś ')).toBe('https://pl.wiktionary.org/wiki/robi%C4%87_co%C5%9B')
    expect(dictionaryUrl('English', 'word/part')).toBe('https://en.wiktionary.org/wiki/word%2Fpart')
  })
  it.each([
    ['Klingon', 'qapla'],
    ['', 'word'],
    ['Freestyle', 'a'],
    ['German', '  '],
    ['constructor', 'a'],
  ])('hides unsupported or empty entries (%s, %s)', (language, text) => {
    expect(dictionaryUrl(language, text)).toBeUndefined()
  })
})
