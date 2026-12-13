'use client'

import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import type { AnkiAvailableItem, AnkiLibrary } from '@/api/generated/client'

type Draft = {
  sentences?: boolean
  changes: Map<string, boolean>
}

type Drafts = Map<string, Draft>
const DraftContext = createContext<[Drafts, Dispatch<SetStateAction<Drafts>>] | null>(null)

// Back and Forward don't pass through Next Link's navigation handler. Keep
// drafts in this tab, above the page that unmounts on a route change. The
// session provider remounts on a change of account, language or culture.
export function AnkiDraftProvider({ children }: { children: ReactNode }) {
  const state = useState<Drafts>(() => new Map())
  return <DraftContext.Provider value={state}>{children}</DraftContext.Provider>
}

export function itemKey(item: AnkiAvailableItem) {
  return [item.itemType, item.quizId, item.itemId].join(':')
}

export function useMembershipDraft(library: AnkiLibrary) {
  const state = useContext(DraftContext)
  if (!state) throw new Error('Missing Anki draft provider')
  const [drafts, setDrafts] = state
  const quizId = library.selectedQuizId
  const draft = quizId ? drafts.get(quizId) : undefined

  function store(value?: Draft) {
    if (!quizId) return
    setDrafts((previous) => {
      const next = new Map(previous)
      if (value) next.set(quizId, value)
      else next.delete(quizId)
      return next
    })
  }

  // A refresh or a coach action may have removed an item or already made the
  // requested change while the learner was away from the page.
  const changes = new Map<string, boolean>()
  if (draft?.changes.size) {
    for (const item of library.items) {
      const key = itemKey(item)
      const pending = draft.changes.get(key)
      if (pending !== undefined && pending !== item.inAnki) changes.set(key, pending)
    }
  }

  function discard() {
    store()
  }
  function include(sentences: boolean) {
    const original = library.quizzes.find((quiz) => quiz.id === quizId)?.includeSentences ?? false
    store(sentences === original ? undefined : { sentences, changes })
  }
  function setItem(item: AnkiAvailableItem, checked: boolean) {
    const key = itemKey(item)
    const next = new Map(changes)
    if (checked === item.inAnki) next.delete(key)
    else next.set(key, checked)
    store(next.size ? { changes: next } : undefined)
  }

  return { changes, setItem, sentences: draft?.sentences, include, discard }
}
