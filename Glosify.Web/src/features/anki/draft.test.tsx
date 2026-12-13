// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { AnkiAvailableItem, AnkiLibrary } from '@/api/generated/client'
import { AnkiDraftProvider, itemKey, useMembershipDraft } from './draft'

function library(id: string): AnkiLibrary {
  const item: AnkiAvailableItem = {
    quizId: id,
    quizName: 'First words',
    sourceLanguage: 'English',
    itemType: 'words',
    itemId: 'word:one',
    sourceText: 'house',
    targetText: 'dom',
    inAnki: true,
  }
  return {
    targetLanguage: 'Polish',
    collectionId: 'cards',
    direction: 'source-to-target',
    hasCards: true,
    selectedQuizId: id,
    quizzes: [{ id, name: item.quizName, sourceLanguage: 'English', linked: true, includeSentences: false }],
    items: [item],
    sourceLanguages: ['English'],
    maximumChanges: 2000,
  }
}

function workspace(data: AnkiLibrary) {
  return renderHook(useMembershipDraft, { initialProps: data, wrapper: AnkiDraftProvider })
}

afterEach(cleanup)

describe('Anki membership drafts', () => {
  it('updates immediately and keeps each quiz separate when returning to a page', () => {
    const first = library('a')
    const second = library('b')
    const { result, rerender } = workspace(first)
    const word = first.items[0]
    act(() => result.current.setItem(word, false))
    expect(result.current.changes.get('words:a:word:one')).toBe(false)
    rerender(second)
    expect(result.current.changes.size).toBe(0)
    act(() => result.current.include(true))
    rerender(first)
    expect(result.current.changes.get(itemKey(word))).toBe(false)
    expect(result.current.sentences).toBeUndefined()
    act(() => result.current.discard())
    rerender(second)
    expect(result.current.sentences).toBe(true)
    act(() => result.current.include(false))
    expect(result.current.sentences).toBeUndefined()
    rerender(first)
    expect(result.current.changes.size).toBe(0)
  })

  it('ignores removed and already synchronized items after a library refresh', () => {
    const first = library('a')
    const other = { ...first.items[0], itemId: 'word:other', inAnki: false }
    const { result, rerender } = workspace({ ...first, items: [...first.items, other] })
    act(() => result.current.setItem(first.items[0], false))
    act(() => result.current.setItem(other, true))
    expect(result.current.changes.size).toBe(2)
    rerender({ ...first, items: [{ ...other, inAnki: true }] })
    expect(result.current.changes.size).toBe(0)
  })

  it('never restores drafts into a new account session', () => {
    const first = library('a')
    const session = workspace(first)
    act(() => session.result.current.setItem(first.items[0], false))
    expect(session.result.current.changes.size).toBe(1)
    session.unmount()
    expect(workspace(first).result.current.changes.size).toBe(0)
  })
})
