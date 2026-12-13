import * as api from '@/api/generated/client'
import { isReversePractice, matchesSampleAnswer } from '@engines/guest/practice'

export type Mode = 'flashcards' | 'typing'
export function isMode(value: string): value is Mode {
  return value === 'flashcards' || value === 'typing'
}
export function isSessionId(value: string | null): value is string {
  return !!value && /^\w{32}$/.test(value)
}

export function readPractice(mode: Mode, id: string, signal: AbortSignal) {
  return mode === 'typing'
    ? api.getApiWebPracticeTypingSessionId(id, { signal })
    : api.getApiWebPracticeFlashcardsSessionId(id, { signal })
}

export function settingsQuery(mode: Mode, step: api.PracticeStep) {
  const { direction, itemType, wordCount, rangeStart, rangeEnd, selectedWordIds } = step.settings
  const params = new URLSearchParams({
    mode,
    practiceDirection: direction ?? 'source-to-target',
    practiceItemType: itemType ?? 'words',
    wordCount: String(wordCount ?? 20),
    wordRangeStart: String(rangeStart ?? 0),
    wordRangeEnd: String(rangeEnd ?? 100),
  })
  // A large selection can include 1,000 UUIDs. The signed-in practice session
  // already holds the exact list, so avoid sending it through a navigation URL.
  if (selectedWordIds) {
    if (isSessionId(step.sessionId) && selectedWordIds.length > 1024)
      params.set('fromSession', step.sessionId)
    else params.set('selectedWordIds', selectedWordIds)
  }
  return params
}

export type Command =
  { kind: 'answer'; value: string } | { kind: 'again' | 'good' | 'reveal' | 'retry' | 'restart' }
export type Result = { step: api.PracticeStep; feedback?: api.TypingFeedback }
export type Send = (step: api.PracticeStep, command: Command) => Promise<Result>

export function personalSession(mode: Mode): Send {
  return async (step, command) => {
    const id = step.sessionId
    const i = Number(step.index)
    switch (command.kind) {
      case 'answer': {
        const data = await api.postApiWebPracticeTypingAnswer({
          sessionId: id,
          userAnswer: command.value,
          expectedIndex: i,
        })
        return { step: data.step, feedback: data }
      }
      case 'reveal':
        return { step: await api.postApiWebPracticeFlashcardsSessionIdExpectedIndexReveal(id, i) }
      case 'again':
      case 'good':
        return {
          step: await api.postApiWebPracticeFlashcardsSessionIdExpectedIndexRate(id, i, {
            rating: command.kind,
          }),
        }
      case 'retry':
        return {
          step: await (mode === 'typing'
            ? api.postApiWebPracticeTypingSessionIdRetry(id)
            : api.postApiWebPracticeFlashcardsSessionIdRetry(id)),
        }
      case 'restart': {
        const start = mode === 'typing' ? api.postApiWebPracticeTyping : api.postApiWebPracticeFlashcards
        return { step: await start({ ...step.settings, restart: true }) }
      }
    }
  }
}

// A preview keeps only the current tab's in-memory progress. Sample IDs never
// cross into the authenticated practice endpoints.
export function previewSession(sample: api.StarterSample, query: URLSearchParams) {
  const reverse = isReversePractice(query)
  const answerLocale = reverse || sample.contentCode === 'free' ? sample.sourceCode : sample.contentCode
  const all = sample.cards.map((c) =>
    reverse ? { prompt: c.target, answer: c.source } : { prompt: c.source, answer: c.target },
  )
  const ids = new Set(query.get('selectedWordIds')?.split(',') ?? [])
  const number = (key: string, fallback: number) =>
    Math.max(0, Number.parseInt(query.get(key) ?? '', 10) || fallback)
  const start = Math.floor((all.length * number('wordRangeStart', 0)) / 100)
  const end = Math.ceil((all.length * number('wordRangeEnd', 100)) / 100)
  const pool = ids.size
    ? all.filter((_, i) => ids.has(String(i)))
    : all.slice(start, end).slice(0, number('wordCount', all.length))
  const initial = pool.length ? pool : all
  let current = initial
  let missed: typeof all = []
  const language = sample.contentCode === 'free' ? 'Freestyle' : sample.language
  function first(): api.PracticeStep {
    return {
      sessionId: 'sample',
      quizName: sample.quizName,
      settings: {
        quizId: sample.id,
        direction: reverse ? 'target-to-source' : 'source-to-target',
        itemType: 'words',
        rangeStart: number('wordRangeStart', 0),
        rangeEnd: number('wordRangeEnd', 100),
        selectedWordIds: query.get('selectedWordIds'),
        wordCount: initial.length,
      },
      total: current.length,
      index: 0,
      correct: 0,
      incorrect: 0,
      skipped: 0,
      prompt: current[0].prompt,
      promptLanguage: reverse ? language : sample.sourceLanguage,
      answerLanguage: reverse ? sample.sourceLanguage : language,
    }
  }
  const send: Send = async (step, command) => {
    const i = Number(step.index)
    const card = current[i]
    if (command.kind === 'retry' || command.kind === 'restart') {
      current = command.kind === 'retry' && missed.length ? missed : initial
      missed = []
      return { step: first() }
    }
    if (command.kind === 'reveal') return { step: { ...step, answer: card.answer } }
    const correct =
      command.kind === 'answer'
        ? matchesSampleAnswer(all, card.prompt, command.value, answerLocale)
        : command.kind === 'good'
    if (!correct) missed.push(card)
    const next = {
      ...step,
      prompt: current[i + 1]?.prompt ?? null,
      answer: null,
      index: i + 1,
      correct: Number(step.correct) + Number(correct),
      incorrect: missed.length,
    }
    return {
      step: next,
      feedback:
        command.kind === 'answer'
          ? {
              step: next,
              isCorrect: correct,
              correctAnswer: card.answer,
              example: '',
              exampleTranslation: '',
            }
          : undefined,
    }
  }
  return { first: first(), send }
}
