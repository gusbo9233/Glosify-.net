'use client'
import Link from '@/components/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, Delete, Eye, RefreshCw, RotateCcw, Settings2, X } from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp, useSample } from '@/hooks/use-app'
import { useStudyContext } from '@/hooks/use-study-context'
import { useStudyChange } from '@/hooks/use-study-change'
import { usePracticeKeys, useSwipe } from '@/hooks/use-practice'
import { Pending, Problem } from '@/components/ui'
import { Pronounce } from '@/components/pronounce'
import { GuestNotice } from '@/components/guest'
import { attachTypingKeyboard } from '@engines/quiz/typing-keyboard'
import {
  previewSession,
  personalSession,
  readPractice,
  settingsQuery,
  type Command,
  type Mode,
  type Send,
} from './session'

export function Practice({ mode, id }: { mode: Mode; id: string }) {
  const { t } = useApp()
  const query = useQuery({
    queryKey: ['practice', mode, id],
    queryFn: ({ signal }) => readPractice(mode, id, signal),
    refetchOnMount: 'always',
  })
  const { changed } = useStudyChange({ studyQuizId: query.data?.settings.quizId })
  if (changed)
    return (
      <div className="notice" role="status">
        {t('Quiz.ContentChanged')}{' '}
        <Link className="text-link" href="/quizzes">
          {t('Nav.Quizzes')}
        </Link>
      </div>
    )
  if (query.error)
    return (
      <div className="stack">
        <Link href="/quizzes" className="back">
          <ArrowLeft />
          {t('Nav.Quizzes')}
        </Link>
        <Problem error={query.error} retry={query.refetch} />
      </div>
    )
  if (!query.data || query.isFetching) return <Pending />
  return <Exercise mode={mode} initial={query.data} send={personalSession(mode)} />
}

export function PreviewPractice({ mode, section }: { mode: Mode; section: 'quiz' | 'anki' }) {
  const { data, error, refetch } = useSample()
  const search = useSearchParams().toString()
  if (!data) return <Pending error={error} retry={refetch} />
  return <SampleExercise key={search} mode={mode} data={data} search={search} section={section} />
}

export function SampleExercise({
  mode,
  data,
  search,
  section,
  embedded = false,
}: {
  mode: Mode
  data: api.StarterSample
  search: string
  section: string
  embedded?: boolean
}) {
  const [{ first, send }] = useState(() => previewSession(data, new URLSearchParams(search)))
  return <Exercise mode={mode} initial={first} send={send} guest={section} embedded={embedded} />
}

function Exercise({
  mode,
  initial,
  send,
  guest,
  embedded,
}: {
  mode: Mode
  initial: api.PracticeStep
  send: Send
  guest?: string
  embedded?: boolean
}) {
  const { t, languageName } = useApp()
  const [step, advance] = useState(initial)
  const [feedback, review] = useState<api.TypingFeedback>()
  const [value, setValue] = useState('')
  const client = useQueryClient()
  const router = useRouter()
  const lock = useRef(false)
  const typing = mode === 'typing'
  const complete = Number(step.index) >= Number(step.total)
  const shown = !!step.answer
  const freestyle = step.answerLanguage === 'Freestyle' || step.promptLanguage === 'Freestyle'
  const reverse = step.settings.direction === 'target-to-source'
  const promptLabel = freestyle ? (reverse ? t('Quiz.Answer') : t('Quiz.Prompt')) : step.promptLanguage
  const answerLabel = freestyle ? (reverse ? t('Quiz.Prompt') : t('Quiz.Answer')) : step.answerLanguage
  const quiz = guest ? '/preview/' + guest + '/sample' : '/quizzes/' + step.settings.quizId
  const settings = guest === 'anki' ? quiz : quiz + '/settings'
  const link = settings + (guest === 'anki' ? '' : '?' + settingsQuery(mode, step))
  useStudyContext({ quizId: guest ? undefined : step.settings.quizId, label: step.quizName })
  const mutation = useMutation({
    mutationFn: (command: Command) => send(step, command),
    onSuccess: ({ step: next, feedback }) => {
      if (!guest) {
        client.setQueryData(['practice', mode, next.sessionId], next)
        if (next.sessionId !== step.sessionId) {
          router.replace('/practice/' + mode + '/' + next.sessionId)
          return
        }
        if (!next.prompt) void client.invalidateQueries({ queryKey: ['usage'] })
      }
      if (feedback) review(feedback)
      else advance(next)
    },
    onSettled: () => {
      lock.current = false
    },
  })
  function dispatch(command: Command) {
    if (lock.current || mutation.isPending) return
    lock.current = true
    mutation.mutate(command)
  }
  function next() {
    if (!feedback) return
    advance(feedback.step)
    review(undefined)
    setValue('')
  }
  usePracticeKeys((key) => {
    if (typing && feedback && (key === 'Enter' || key === ' ')) {
      next()
      return true
    }
    if (typing) return false
    if (!shown && (key === ' ' || key === 'Enter')) {
      dispatch({ kind: 'reveal' })
      return true
    }
    if (shown && ['1', 'ArrowLeft', '2', '4', 'ArrowRight'].includes(key)) {
      dispatch({ kind: key === '1' || key === 'ArrowLeft' ? 'again' : 'good' })
      return true
    }
    return false
  }, !complete && !mutation.isPending)
  const gestures = useSwipe((right) => {
    if (!typing && shown && !complete) dispatch({ kind: right ? 'good' : 'again' })
  })
  const busy = mutation.isPending
  const example = feedback?.example ?? step.example
  const answer = feedback?.correctAnswer ?? step.answer
  return (
    <section className="practice stack spacious">
      {!embedded && (
        <nav className="row spread">
          <Link href={quiz} className="text-link">
            <ArrowLeft size={17} />
            {step.quizName}
          </Link>
          <Link
            href={link}
            className="icon-btn"
            title={t('Quiz.ChangeSettings')}
            aria-label={t('Quiz.ChangeSettings')}
          >
            <Settings2 />
          </Link>
        </nav>
      )}
      {!embedded && guest && <GuestNotice section={guest} />}
      <div className="stack tight">
        <div className="row spread">
          <strong>{t(typing ? 'Settings.Typing' : 'Settings.Flashcards')}</strong>
          <small className="muted" dir="ltr">
            {Math.min(Number(step.index) + 1, Number(step.total))} / {step.total}
          </small>
        </div>
        <progress
          max={step.total}
          value={feedback?.step.index ?? step.index}
          aria-label={t('Settings.SessionLength')}
        />
      </div>
      <Problem error={mutation.error} retry={() => window.location.reload()} />
      {complete ? (
        <section className="panel results stack">
          <div className="score">{Math.round((Number(step.correct) * 100) / Number(step.total))}%</div>
          <h1>{t(typing ? 'Quiz.TypingComplete' : 'Quiz.SessionComplete')}</h1>
          <div className="row center wrap">
            <span className="tag">
              {step.correct} {t(typing ? 'Quiz.Correct' : 'Quiz.Remembered')}
            </span>
            <span className="tag missed">
              {step.incorrect} {t(typing ? 'Quiz.Incorrect' : 'Quiz.Again')}
            </span>
            {!!Number(step.skipped) && (
              <span>
                {step.skipped} {t('Quiz.Skipped')}
              </span>
            )}
          </div>
          <div className="row wrap center">
            {!!Number(step.incorrect) && (
              <button className="btn primary" disabled={busy} onClick={() => dispatch({ kind: 'retry' })}>
                <RotateCcw />
                {t('Quiz.PracticeIncorrect')}
              </button>
            )}
            <button className="btn" disabled={busy} onClick={() => dispatch({ kind: 'restart' })}>
              <RefreshCw />
              {t('Quiz.Restart')}
            </button>
            {!embedded && (
              <Link href={link} className="btn">
                {t('Quiz.ChangeSettings')}
              </Link>
            )}
          </div>
        </section>
      ) : (
        <div className="panel exercise stack" {...gestures}>
          <div className="prompt" aria-live="polite">
            <span className="eyebrow">{languageName(promptLabel)}</span>
            <div className="row center card-term">
              <h1 dir="auto">{step.prompt}</h1>
              {!freestyle && reverse && <Pronounce language={step.promptLanguage} text={step.prompt ?? ''} />}
            </div>
          </div>
          {typing && !feedback && (
            <TypeInput
              key={step.index}
              language={answerLabel}
              busy={busy}
              submit={(answer) => {
                setValue(answer)
                dispatch({ kind: 'answer', value: answer })
              }}
            />
          )}
          {feedback && (
            <div
              className={'row center wrap ' + (feedback.isCorrect ? 'success-text' : 'destructive')}
              role="status"
            >
              {feedback.isCorrect ? <Check /> : <X />}
              <strong>{t(feedback.isCorrect ? 'Quiz.Correct' : 'Quiz.Incorrect')}</strong>
              <span dir="auto">{value}</span>
            </div>
          )}
          {answer && (
            <section aria-live="polite" className="answer">
              <span className="eyebrow">{typing ? t('Quiz.CorrectAnswer') : languageName(answerLabel)}</span>
              <div className="row center card-term">
                <h2 dir="auto">{answer}</h2>
                {!freestyle && !reverse && <Pronounce language={step.answerLanguage} text={answer} />}
              </div>
              {example && (
                <div className="example">
                  <p dir="auto">{example}</p>
                  <p className="muted" dir="auto">
                    {feedback?.exampleTranslation ?? step.exampleTranslation}
                  </p>
                </div>
              )}
            </section>
          )}
          {feedback && (
            <button className="btn primary large" onClick={next}>
              {t('Common.Next')}
              <ArrowRight />
            </button>
          )}
          {!typing &&
            (shown ? (
              <div className="stack tight">
                <div className="row center">
                  <button className="btn large" disabled={busy} onClick={() => dispatch({ kind: 'again' })}>
                    <RotateCcw />
                    {t('Quiz.Again')}
                    <kbd aria-hidden>1</kbd>
                  </button>
                  <button
                    className="btn primary large"
                    disabled={busy}
                    onClick={() => dispatch({ kind: 'good' })}
                  >
                    <Check />
                    {t('Quiz.GotIt')}
                    <kbd aria-hidden>4</kbd>
                  </button>
                </div>
                <small className="muted">{t('Quiz.TwoChoiceSwipeHint')}</small>
              </div>
            ) : (
              <button
                className="btn primary large"
                disabled={busy}
                onClick={() => dispatch({ kind: 'reveal' })}
              >
                <Eye />
                {t('Quiz.ShowAnswer')}
                <kbd>{t('Quiz.Space')}</kbd>
              </button>
            ))}
        </div>
      )}
      {!complete && (
        <div className="row spread wrap">
          <small className="muted">{t('Quiz.CorrectCount', feedback?.step.correct ?? step.correct)}</small>
          <button
            className="text-link"
            disabled={busy}
            onClick={() => {
              review(undefined)
              dispatch({ kind: 'restart' })
            }}
          >
            <RefreshCw size={15} />
            {t('Quiz.Restart')}
          </button>
        </div>
      )}
    </section>
  )
}

function TypeInput({
  language,
  submit,
  busy,
}: {
  language: string
  submit: (v: string) => void
  busy: boolean
}) {
  const { t, languageName } = useApp()
  const ref = useRef<HTMLFormElement>(null)
  const uk = language === 'Ukrainian' || language === 'uk'
  useEffect(() => {
    const form = ref.current!
    const input = form.querySelector('input')!
    input.focus({ preventScroll: true })
    if (!uk) return
    const events = new AbortController()
    attachTypingKeyboard(form, input, events.signal)
    return () => events.abort()
  }, [uk])
  return (
    <form
      className="stack"
      ref={ref}
      data-show-ukrainian-keyboard={uk}
      onSubmit={(e) => {
        e.preventDefault()
        const text = String(new FormData(e.currentTarget).get('answer') ?? '').trim()
        if (text && !busy) submit(text)
      }}
    >
      <label className="field">
        {languageName(language)}
        <input
          required
          type="text"
          name="answer"
          maxLength={8192}
          dir="auto"
          placeholder={t('Quiz.TypePlaceholder')}
          readOnly={busy}
          autoCapitalize="none"
          spellCheck={false}
          autoCorrect="off"
          autoComplete="off"
        />
      </label>
      {uk && (
        <div className="keyboard" data-ukrainian-keyboard="" aria-label={t('Quiz.UkrainianKeyboard')}>
          {['йцукенгшщзхї', 'фівапролджєґ', "ячсмитьбю'"].map((line) => (
            <div key={line}>
              {[...line].map((key) => (
                <button type="button" key={key} data-key-value={key}>
                  {key}
                </button>
              ))}
            </div>
          ))}
          <div>
            <button type="button" data-key-value=" ">
              {t('Quiz.Space')}
            </button>
            <button type="button" data-key-action="backspace" aria-label={t('Quiz.Backspace')}>
              <Delete size={18} />
            </button>
          </div>
        </div>
      )}
      <button className="btn primary large" disabled={busy}>
        {t('Quiz.CheckAnswer')}
        <ArrowRight />
      </button>
    </form>
  )
}
