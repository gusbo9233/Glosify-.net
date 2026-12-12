'use client'
import { LanguagePair } from '@/components/language-pair'
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCheck, Keyboard, Layers, LoaderCircle, Play, Search } from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp } from '@/hooks/use-app'
import { useStudyContext } from '@/hooks/use-study-context'
import Link from '@/components/link'
import { isSessionId, readPractice } from './session'
import { rangeCount, lengthOptions, maxPracticeItems as cap } from './options'
import { useQuiz } from './query'
import { GuestNotice } from '@/components/guest'
import { PageTitle, Modal, Pending, Problem } from '@/components/ui'

export function QuizSettings({ id, guest = false }: { id: string; guest?: boolean }) {
  const query = useQuiz(id, guest)
  const params = useSearchParams()
  const { t } = useApp()
  const mode = params.get('mode') === 'typing' ? 'typing' : 'flashcards'
  const from = params.get('fromSession')
  const restore = !guest && isSessionId(from)
  const previous = useQuery({
    queryKey: ['practice', mode, from],
    queryFn: ({ signal }) => readPractice(mode, from!, signal),
    enabled: restore,
  })
  if (!query.data) return <Pending error={query.error} retry={query.refetch} />
  if (restore && !previous.data)
    return (
      <div className="stack">
        <Pending error={previous.error} retry={previous.refetch} />
        {previous.error && (
          <Link className="text-link" href={'/quizzes/' + id + '/settings'}>
            {t('Settings.ClearSelection')}
          </Link>
        )}
      </div>
    )
  const selected =
    restore && previous.data?.settings.quizId === query.data.quiz.id
      ? previous.data.settings.selectedWordIds
      : params.get('selectedWordIds')
  return (
    <>
      <Problem error={query.error} retry={query.refetch} />
      <SettingsForm key={params.toString()} content={query.data} guest={guest} selectedIds={selected} />
    </>
  )
}

function SettingsForm({
  content,
  guest,
  selectedIds,
}: {
  content: api.QuizContents
  guest: boolean
  selectedIds?: string | null
}) {
  const { quiz, words, sentences } = content
  const freestyle = quiz.targetLanguage === 'Freestyle'
  const { t, languageName } = useApp()
  const router = useRouter()
  const client = useQueryClient()
  const params = useSearchParams()
  const [mode, setMode] = useState(params.get('mode') === 'typing' ? 'typing' : 'flashcards')
  const [sentence, setSentence] = useState(
    !freestyle && !guest && params.get('practiceItemType') === 'sentences',
  )
  const [reverse, setReverse] = useState(params.get('practiceDirection') === 'target-to-source')
  const [count, setCount] = useState(
    Math.min(cap, Math.max(1, Number.parseInt(params.get('wordCount') ?? '', 10) || 20)),
  )
  const [from, setFrom] = useState(
    Math.max(0, Math.min(95, Number.parseInt(params.get('wordRangeStart') ?? '', 10) || 0)),
  )
  const [to, setTo] = useState(
    Math.max(from + 1, Math.min(100, Number.parseInt(params.get('wordRangeEnd') ?? '', 10) || 100)),
  )
  const [picker, open] = useState(false)
  const [selection, choose] = useState(() => {
    if (sentence) return []
    const ids = new Set(selectedIds?.split(','))
    return words
      .filter((w) => ids.has(w.id))
      .map((w) => w.id)
      .slice(0, cap)
  })
  useStudyContext({ quizId: guest ? undefined : quiz.id, label: quiz.name })
  const total = sentence ? sentences.length : words.length
  const selected = !sentence && selection.length > 0
  const available = selected ? selection.length : rangeCount(total, from, to)
  const length = selected ? selection.length : Math.min(count, available)
  const presets = lengthOptions(available)
  const source = freestyle ? t('Quiz.Prompt') : quiz.sourceLanguage
  const target = freestyle ? t('Quiz.Answer') : quiz.targetLanguage
  const path = guest ? '/preview/quiz/sample' : '/quizzes/' + quiz.id
  const direction = reverse ? 'target-to-source' : 'source-to-target'
  const input = {
    quizId: quiz.id,
    wordCount: length,
    direction,
    itemType: sentence ? 'sentences' : 'words',
    rangeStart: from,
    rangeEnd: to,
    selectedWordIds: selected ? selection.join(',') : null,
  }
  const start = useMutation({
    mutationFn: async () => {
      if (guest) {
        const search = new URLSearchParams({
          practiceDirection: direction,
          wordCount: String(length),
          wordRangeStart: String(from),
          wordRangeEnd: String(to),
        })
        if (selected) search.set('selectedWordIds', selection.join(','))
        return path + '/practice/' + mode + '?' + search
      }
      const step =
        mode === 'typing'
          ? await api.postApiWebPracticeTyping(input)
          : await api.postApiWebPracticeFlashcards(input)
      client.setQueryData(['practice', mode, step.sessionId], step)
      return '/practice/' + mode + '/' + step.sessionId
    },
    onSuccess: (url) => router.push(url),
  })
  function range(a: number, b: number) {
    setFrom(a)
    setTo(b)
  }
  return (
    <div className="stack spacious">
      <PageTitle title={quiz.name} subtitle={t('Settings.Intro')} back={[path, t('Quiz.BackWords')]} />
      {guest && <GuestNotice section="quiz" />}
      <div className="config-grid">
        <div className="panel stack spacious">
          {!freestyle && !guest && (
            <fieldset>
              <legend>{t('Settings.PracticeContent')}</legend>
              <div className="toggle">
                <button aria-pressed={!sentence} onClick={() => setSentence(false)}>
                  {t('Settings.Words')} · {words.length}
                </button>
                <button
                  aria-pressed={sentence}
                  onClick={() => {
                    choose([])
                    setSentence(true)
                  }}
                >
                  {t('Settings.Sentences')} · {sentences.length}
                </button>
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend>{t('Settings.QuizMode')}</legend>
            <div className="toggle">
              <button aria-pressed={mode === 'flashcards'} onClick={() => setMode('flashcards')}>
                <Layers size={19} />
                {t('Settings.Flashcards')}
              </button>
              <button aria-pressed={mode === 'typing'} onClick={() => setMode('typing')}>
                <Keyboard size={19} />
                {t('Settings.Typing')}
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>{t('Settings.PracticeDirection')}</legend>
            <div className="toggle">
              <button aria-pressed={!reverse} onClick={() => setReverse(false)}>
                {languageName(source)}
                <ArrowRight size={15} />
                {languageName(target)}
              </button>
              <button aria-pressed={reverse} onClick={() => setReverse(true)}>
                {languageName(target)}
                <ArrowRight size={15} />
                {languageName(source)}
              </button>
            </div>
          </fieldset>
          {!selected && presets.length > 1 && (
            <fieldset>
              <legend>{t('Settings.SessionLength')}</legend>
              <div className="toggle">
                {presets.map(({ size, label }) => (
                  <button
                    key={label}
                    aria-pressed={length === size}
                    onClick={() => setCount(label === 'Common.All' ? cap : size)}
                  >
                    {t(label)} · {size}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {!selected && total > 1 && (
            <fieldset className="stack">
              <legend>{t('Settings.WordRange')}</legend>
              <div className="row spread wrap">
                <small className="muted">{t('Settings.RangeHelp')}</small>
                <strong dir="ltr">
                  {from}–{to}%
                </strong>
              </div>
              <label className="row">
                <small>{t('Settings.RangeStart')}</small>
                <input
                  className="grow"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={from}
                  onChange={(event) => setFrom(Math.max(0, Math.min(to - 5, Number(event.target.value))))}
                />
              </label>
              <label className="row">
                <small>{t('Settings.RangeEnd')}</small>
                <input
                  className="grow"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={to}
                  onChange={(event) => setTo(Math.min(100, Math.max(from + 5, Number(event.target.value))))}
                />
              </label>
              <div className="row wrap">
                <button className="btn small" onClick={() => range(0, 100)}>
                  {t('Common.All')}
                </button>
                <button className="btn small" onClick={() => range(80, 100)}>
                  {t('Settings.Newest20')}
                </button>
                <button className="btn small" onClick={() => range(50, 100)}>
                  {t('Settings.Newest50')}
                </button>
                <button className="btn small" onClick={() => range(0, 20)}>
                  {t('Settings.Oldest20')}
                </button>
              </div>
            </fieldset>
          )}
          {!sentence && total > 0 && (
            <div className="row wrap">
              <button className="text-link" onClick={() => open(true)}>
                <CheckCheck size={18} />
                {selected
                  ? t('Settings.PickedWords', selection.length, total)
                  : t('Settings.ChooseIndividually')}
              </button>
              {selected && (
                <button className="btn small" onClick={() => choose([])}>
                  {t('Settings.ClearSelection')}
                </button>
              )}
            </div>
          )}
        </div>
        <aside className="panel stack">
          <h2>{t('Settings.Configuration')}</h2>
          <dl className="key-values">
            <div>
              <dt>{t('Settings.Mode')}</dt>
              <dd>{t(mode === 'typing' ? 'Settings.Typing' : 'Settings.Flashcards')}</dd>
            </div>
            <div>
              <dt>{t('Settings.Content')}</dt>
              <dd>{freestyle ? t('Quiz.Prompts') : t(sentence ? 'Settings.Sentences' : 'Settings.Words')}</dd>
            </div>
            <div>
              <dt>{t('Settings.Direction')}</dt>
              <dd>
                <LanguagePair source={reverse ? target : source} target={reverse ? source : target} />
              </dd>
            </div>
            <div>
              <dt>{t('Settings.SessionLength')}</dt>
              <dd dir="ltr">
                {length} / {total}
              </dd>
            </div>
          </dl>
          {!length && (
            <p className="notice warn">
              {t(
                'Settings.NeedItem',
                freestyle
                  ? t('Quiz.PromptLower')
                  : t(sentence ? 'Settings.SentenceLower' : 'Settings.WordLower'),
              )}
            </p>
          )}
          <Problem error={start.error} />
          <button
            className="btn primary large"
            disabled={!length || start.isPending}
            onClick={() => start.mutate()}
          >
            {start.isPending ? <LoaderCircle className="animate-spin" /> : <Play />}
            {t('Settings.StartQuiz')}
          </button>
        </aside>
      </div>
      {picker && (
        <WordPicker
          words={words}
          initial={selection}
          close={() => open(false)}
          apply={(ids) => {
            choose(ids)
            open(false)
          }}
        />
      )}
    </div>
  )
}

function WordPicker({
  words,
  initial,
  close,
  apply,
}: {
  words: api.WordDto[]
  initial: string[]
  close: () => void
  apply: (ids: string[]) => void
}) {
  const { t } = useApp()
  const [filter, setFilter] = useState('')
  const [ids, set] = useState(() => new Set(initial.length ? initial : words.slice(0, cap).map((w) => w.id)))
  const visible = words.filter((w) =>
    (w.lemma + ' ' + w.translation).toLowerCase().includes(filter.toLowerCase()),
  )
  const toggle = (checked: boolean, targets: api.WordDto[]) => {
    const update = new Set(ids)
    for (const w of targets) {
      if (!checked) update.delete(w.id)
      else if (update.size < cap) update.add(w.id)
    }
    set(update)
  }
  return (
    <Modal open wide title={t('Settings.ChooseWords')} close={close}>
      <label className="search-field">
        <Search size={16} />
        <input
          type="search"
          placeholder={t('Settings.FilterWords')}
          aria-label={t('Common.Search')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </label>
      <div className="row wrap">
        <button className="btn small" onClick={() => toggle(true, visible)}>
          {t('Settings.SelectAll')}
        </button>
        <button className="btn small" onClick={() => toggle(false, visible)}>
          {t('Settings.DeselectAll')}
        </button>
        <small aria-live="polite">
          {t('Settings.SelectedCount', ids.size, words.length)}
          {words.length > cap ? ' · ' + t('Settings.Maximum') + ' ' + cap : ''}
        </small>
      </div>
      <div className="check-list">
        {visible.map((w) => (
          <label key={w.id} className="row">
            <input
              type="checkbox"
              value={w.id}
              checked={ids.has(w.id)}
              disabled={ids.size >= cap && !ids.has(w.id)}
              onChange={(e) => toggle(e.target.checked, [w])}
            />
            <strong dir="auto">{w.lemma}</strong>
            <span className="muted" dir="auto">
              {w.translation}
            </span>
          </label>
        ))}
      </div>
      <div className="row end">
        <button className="btn" onClick={close}>
          {t('Common.Cancel')}
        </button>
        <button className="btn primary" disabled={!ids.size} onClick={() => apply([...ids])}>
          {t('Settings.ApplySelection')}
        </button>
      </div>
    </Modal>
  )
}
