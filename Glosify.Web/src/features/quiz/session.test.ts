import { describe, expect, it, vi } from 'vitest'
import type { StarterSample } from '@/api/generated/client'
import { previewSession, settingsQuery } from './session'
import { breadcrumb } from './query'

const sample: StarterSample = {
  id: 'sample',
  title: 'At home',
  quizName: 'At home',
  language: 'Polish',
  sourceLanguage: 'English',
  contentCode: 'pl',
  sourceCode: 'en',
  pdfUrl: '/samples/sample.pdf',
  cards: [
    { source: 'house', target: 'dom' },
    { source: 'cat', target: 'kot' },
    { source: 'dog', target: 'pies' },
  ],
  conversationTitle: 'A conversation',
  transcript: [],
  translation: [],
  originalText: '',
  translatedText: '',
}

describe('in-memory practice', () => {
  it.each([
    ['fr', 's’il vous plaît', " S'IL VOUS PLAÎT ".normalize('NFD')],
    ['tr', 'İyiyim', 'iyiyim'],
    ['free', 'Mercury', 'MERCURY'],
  ])(
    'grades %s answers with the answer locale and normalized punctuation',
    async (contentCode, target, value) => {
      const { first, send } = previewSession(
        { ...sample, contentCode, cards: [{ source: 'prompt', target }] },
        new URLSearchParams(),
      )
      expect((await send(first, { kind: 'answer', value })).feedback?.isCorrect).toBe(true)
    },
  )

  it('accepts each translation of the same reverse prompt even in a selection or retry', async () => {
    const { first, send } = previewSession(
      {
        ...sample,
        contentCode: 'fr',
        cards: [
          { source: 'hello', target: 'bonjour' },
          { source: 'thank you', target: 'merci' },
          { source: 'good morning', target: 'bonjour' },
        ],
      },
      new URLSearchParams('practiceDirection=target-to-source&selectedWordIds=0'),
    )
    expect(first).toMatchObject({ prompt: 'bonjour', total: 1 })
    const wrong = await send(first, { kind: 'answer', value: 'thank you' })
    expect(wrong.feedback?.isCorrect).toBe(false)
    const retry = await send(wrong.step, { kind: 'retry' })
    const right = await send(retry.step, { kind: 'answer', value: 'good morning' })
    expect(right.step).toMatchObject({ correct: 1, incorrect: 0 })
    const restart = await send(right.step, { kind: 'restart' })
    expect((await send(restart.step, { kind: 'answer', value: 'hello' })).feedback?.isCorrect).toBe(true)
  })

  it('grades typing, retries mistakes and restarts the full session without an API call', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const { first, send } = previewSession(sample, new URLSearchParams())
    const a = await send(first, { kind: 'answer', value: '  DOM ' })
    expect(a.feedback).toMatchObject({ isCorrect: true, correctAnswer: 'dom' })
    const b = await send(a.step, { kind: 'answer', value: 'dog' })
    expect(b.feedback).toMatchObject({ isCorrect: false, correctAnswer: 'kot' })
    const c = await send(b.step, { kind: 'answer', value: 'pies' })
    expect(c.step).toMatchObject({ correct: 2, incorrect: 1, index: 3, prompt: null })
    const retry = await send(c.step, { kind: 'retry' })
    expect(retry.step).toMatchObject({ total: 1, prompt: 'cat', correct: 0, index: 0 })
    const done = await send(retry.step, { kind: 'good' })
    expect(done.step).toMatchObject({ correct: 1, total: 1, incorrect: 0, index: 1 })
    const restart = await send(done.step, { kind: 'restart' })
    expect(restart.step).toEqual(first)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('keeps reversed labels and a chosen subset through reveal, review and restart', async () => {
    const { first, send } = previewSession(
      sample,
      new URLSearchParams(
        'practiceDirection=target-to-source&selectedWordIds=1,2&wordRangeStart=0&wordRangeEnd=5',
      ),
    )
    expect(first).toMatchObject({
      prompt: 'kot',
      total: 2,
      promptLanguage: 'Polish',
      answerLanguage: 'English',
    })
    expect(first.answer).toBeFalsy()
    const revealed = await send(first, { kind: 'reveal' })
    expect(revealed.step.answer).toBe('cat')
    const next = await send(revealed.step, { kind: 'again' })
    expect(next.step).toMatchObject({ answer: null, prompt: 'pies', incorrect: 1 })
    const restart = await send(next.step, { kind: 'restart' })
    expect(restart.step).toEqual(first)
  })

  it('honors ranges and isolates progress between visits', async () => {
    const settings = new URLSearchParams('wordRangeStart=34&wordRangeEnd=65&wordCount=1')
    const { first, send } = previewSession(sample, settings)
    expect(first).toMatchObject({ prompt: 'cat', total: 1 })
    await send(first, { kind: 'again' })
    expect(previewSession(sample, settings).first).toEqual(first)
  })

  it('shows generic prompt and answer labels in Freestyle', () => {
    const { first } = previewSession(
      { ...sample, contentCode: 'free', sourceLanguage: 'Freestyle' },
      new URLSearchParams(),
    )
    expect(first.answerLanguage).toBe('Freestyle')
    expect(first.promptLanguage).toBe('Freestyle')
  })
})

describe('folder breadcrumbs', () => {
  const parent = { id: 'a', name: 'Travel', language: 'Polish', isPublic: false, parentCollectionId: null }
  const child = { ...parent, id: 'b', name: 'Station', parentCollectionId: 'a' }
  it('orders ancestors and stops when the selected folder is missing', () => {
    expect(breadcrumb([child, parent], 'b')).toEqual([parent, child])
    expect(breadcrumb([parent], 'b')).toEqual([])
  })
  it('stops at a repeated parent', () => {
    expect(breadcrumb([{ ...parent, parentCollectionId: 'b' }, child], 'b')).toHaveLength(2)
  })
})

describe('returning to quiz settings', () => {
  it('restores a large selection by its authorized session, keeping URLs short', () => {
    const { first } = previewSession(sample, new URLSearchParams())
    const sessionId = 'a'.repeat(32)
    const selectedWordIds = Array.from({ length: 1000 }, () => crypto.randomUUID()).join(',')
    const params = settingsQuery('typing', {
      ...first,
      sessionId,
      settings: { ...first.settings, selectedWordIds, wordCount: 1000 },
    })
    expect(params.get('fromSession')).toBe(sessionId)
    expect(params.has('selectedWordIds')).toBe(false)
    expect(params.get('wordCount')).toBe('1000')
    expect(params.toString().length).toBeLessThan(256)
  })
  it('keeps individual selections on shareable guest links', () => {
    const { first } = previewSession(sample, new URLSearchParams('selectedWordIds=1,2'))
    const params = settingsQuery('flashcards', first)
    expect(params.get('selectedWordIds')).toBe('1,2')
    expect(params.has('fromSession')).toBe(false)
  })
})
