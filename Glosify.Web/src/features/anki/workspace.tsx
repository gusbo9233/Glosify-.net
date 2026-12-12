'use client'
import { useState } from 'react'
import { useIsFetching, useIsMutating, useMutation, useQuery } from '@tanstack/react-query'
import Link, { useConfirmLeave } from '@/components/link'
import { ArrowRight, Check, Layers, Maximize2, Plus, Search, Settings2, X } from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp, useSample } from '@/hooks/use-app'
import { GuestNotice } from '@/components/guest'
import { SampleExercise } from '@/features/quiz/practice'
import { PageTitle, Pending, Problem } from '@/components/ui'
import { useRefreshLearning } from '@/features/quiz/query'
import { Study } from './study'
import { itemKey, useMembershipDraft } from './draft'

export function Anki({
  guest,
  initialQuiz,
  initialSearch,
}: {
  guest: boolean
  initialQuiz?: string
  initialSearch: string
}) {
  if (guest) return <StarterAnki />
  return <Workspace initialQuiz={initialQuiz} initialSearch={initialSearch} />
}

function Workspace({ initialQuiz, initialSearch }: { initialQuiz?: string; initialSearch: string }) {
  const { t, languageName } = useApp()
  const [selected, select] = useState(initialQuiz)
  const [filter, setFilter] = useState(initialSearch)
  const [editing, edit] = useState(() => {
    if (initialQuiz || initialSearch || typeof window === 'undefined') return true
    try {
      return localStorage.getItem('glosify.anki.settingsOpen') !== 'false'
    } catch {
      return true
    }
  })
  function toggle(open: boolean) {
    edit(open)
    if (!open) updateUrl()
    try {
      localStorage.setItem('glosify.anki.settingsOpen', String(open))
    } catch {
      /* Storage is optional. */
    }
  }
  function updateUrl(quizId?: string, search?: string) {
    const url = new URL(location.href)
    if (quizId) url.searchParams.set('quizId', quizId)
    else url.searchParams.delete('quizId')
    if (search) url.searchParams.set('search', search)
    else url.searchParams.delete('search')
    window.history.replaceState(null, '', url)
  }
  const refresh = useRefreshLearning()
  const library = useQuery({
    queryKey: ['anki', selected],
    queryFn: ({ signal }) => api.getApiWebAnki({ quizId: selected }, { signal }),
  })
  const changing = useIsMutating({ mutationKey: ['anki'] }) > 0
  const fetchingCard = useIsFetching({ queryKey: ['anki-study'] }) > 0
  const busy = changing || fetchingCard
  const change = useMutation({
    mutationKey: ['anki', 'direction'],
    mutationFn: (direction: string) => api.putApiWebAnkiDirection({ direction }),
    onSuccess: () => refresh(),
  })
  if (!library.data) return <Pending error={library.error} retry={library.refetch} />
  const data = library.data
  const source =
    data.sourceLanguages.length === 1 ? languageName(data.sourceLanguages[0]) : t('Settings.Source')
  const forward = data.direction === 'source-to-target'
  const hasCards = data.hasCards || data.items.some((item) => item.inAnki)
  const settings = editing || !hasCards
  return (
    <div className="stack spacious">
      <PageTitle title="Anki" subtitle={languageName(data.targetLanguage)}>
        {hasCards && (
          <>
            <button
              className="btn"
              aria-controls="anki-settings"
              aria-expanded={editing}
              onClick={() => toggle(!editing)}
            >
              <Settings2 />
              {editing ? t('Common.Close') : t('AppSettings.Title')}
            </button>
            <Link href="/anki/study" className="btn primary">
              <Maximize2 />
              {t('Anki.Focus')}
            </Link>
          </>
        )}
      </PageTitle>
      <Problem error={change.error || library.error} />
      {hasCards && (
        <div className="toggle" aria-label={t('Settings.PracticeDirection')}>
          <button
            aria-pressed={forward}
            disabled={busy || !data.collectionId}
            onClick={() => {
              if (!forward) change.mutate('source-to-target')
            }}
          >
            {source}
            <ArrowRight size={16} />
            {languageName(data.targetLanguage)}
          </button>
          <button
            aria-pressed={!forward}
            disabled={busy || !data.collectionId}
            onClick={() => {
              if (forward) change.mutate('target-to-source')
            }}
          >
            {languageName(data.targetLanguage)}
            <ArrowRight size={16} />
            {source}
          </button>
        </div>
      )}
      <div className={settings ? 'anki-grid' : 'stack'}>
        {hasCards ? (
          <Study />
        ) : (
          <div className="panel empty">
            <span className="tile-icon">
              <Layers />
            </span>
            <h2>{t('Anki.Empty')}</h2>
            <p>{t('Anki.EmptyHint')}</p>
            {!data.quizzes.length && (
              <Link className="btn" href="/quizzes">
                {t('Quiz.CreateQuiz')}
              </Link>
            )}
          </div>
        )}
        <Membership
          key={data.selectedQuizId ?? ''}
          data={data}
          busy={busy}
          open={settings}
          keepOpen={() => edit(true)}
          select={(id) => {
            select(id)
            updateUrl(id, filter)
          }}
          filter={filter}
          setFilter={setFilter}
          commitSearch={() => updateUrl(data.selectedQuizId ?? undefined, filter)}
        />
      </div>
    </div>
  )
}

type Update = { action: 'quiz' | 'unlink'; id: string } | { action: 'items'; add: string[]; remove: string[] }
function Membership({
  data,
  busy,
  select,
  open,
  keepOpen,
  filter,
  setFilter,
  commitSearch,
}: {
  data: api.AnkiLibrary
  busy: boolean
  select: (id: string) => void
  open: boolean
  keepOpen: () => void
  filter: string
  setFilter: (value: string) => void
  commitSearch: () => void
}) {
  const { t, notify, languageName } = useApp()
  const quiz = data.quizzes.find((q) => q.id === data.selectedQuizId)
  const { changes, setItem, sentences, include, discard } = useMembershipDraft(data)
  const includeSentences = sentences ?? quiz?.includeSentences ?? false
  const refresh = useRefreshLearning()
  const selected = data.selectedQuizId
  const linked = data.quizzes.filter((q) => q.linked)
  const update = useMutation({
    mutationKey: ['anki', 'membership'],
    mutationFn: async (value: Update) => {
      const timeZoneId = Intl.DateTimeFormat().resolvedOptions().timeZone
      if (value.action === 'items')
        return api.putApiWebAnkiItems({ add: value.add, remove: value.remove, timeZoneId })
      if (value.action === 'quiz')
        return api.postApiWebAnkiQuizzes({ quizId: value.id, includeSentences, timeZoneId })
      return api.deleteApiWebAnkiQuizzesQuizId(value.id)
    },
    onSuccess: async (_, action) => {
      keepOpen()
      await refresh()
      discard()
      if (action.action === 'items') {
        const added = action.add.length
        const removed = action.remove.length
        if (added && removed) notify(t('Anki.Updated'))
        else if (added) notify(t(added === 1 ? 'Anki.AddedOne' : 'Anki.AddedCount', added))
        else notify(t(removed === 1 ? 'Anki.RemovedOne' : 'Anki.RemovedCount', removed))
      } else notify(action.action === 'unlink' ? t('Anki.Unlinked') : t('Anki.Linked'))
    },
  })
  const dirty = changes.size > 0
  const changedSentences = includeSentences !== (quiz?.includeSentences ?? false)
  useConfirmLeave(dirty || changedSentences ? t('Anki.DiscardChanges') : undefined, discard)
  const max = Number(data.maximumChanges)
  const filtered = data.items.filter((i) =>
    [i.targetText, i.sourceText, i.quizName].some((v) =>
      v.toLowerCase().includes(filter.toLowerCase().trim()),
    ),
  )
  function save() {
    const add: string[] = [],
      remove: string[] = []
    changes.forEach((value, k) => (value ? add : remove).push(k))
    update.mutate({ action: 'items', add, remove })
  }
  return (
    <aside hidden={!open} id="anki-settings" className="stack panel membership" aria-busy={update.isPending}>
      <h2>{t('Anki.AddToAnki')}</h2>
      {selected ? (
        <>
          <label className="field">
            {t('Quiz.SelectQuiz')}
            <select
              value={selected}
              disabled={busy || dirty || changedSentences}
              onChange={(event) => select(event.target.value)}
            >
              {data.quizzes.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name} · {languageName(q.sourceLanguage)}
                </option>
              ))}
            </select>
          </label>
          {data.targetLanguage !== 'Freestyle' && (
            <label className="row">
              <input
                type="checkbox"
                checked={includeSentences}
                disabled={busy || dirty}
                onChange={(e) => include(e.target.checked)}
              />
              {t('Anki.Sentences')}
            </label>
          )}
          <button
            className="btn primary"
            disabled={busy || dirty}
            onClick={() => update.mutate({ action: 'quiz', id: selected })}
          >
            <Plus />
            {quiz?.linked ? t('Common.Save') : t('Anki.AddToAnki')}
          </button>
          <small className="muted">{t('Anki.LinkHelp')}</small>
        </>
      ) : (
        <Link href="/quizzes" className="text-link">
          {t('Quiz.CreateQuiz')}
          <ArrowRight size={16} />
        </Link>
      )}
      {update.isPending && <small role="status">{t('Anki.Saving')}</small>}
      <Problem error={update.error} />
      {data.items.length > 0 && (
        <>
          <hr />
          <form
            className="search-field"
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              commitSearch()
            }}
          >
            <Search size={16} />
            <input
              aria-label={t('Common.Search')}
              type="search"
              maxLength={200}
              placeholder={t('Common.Search')}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              onBlur={commitSearch}
            />
          </form>
          <div className="check-list">
            {['words', 'sentences'].map((type) => {
              const rows = filtered.filter((item) => item.itemType === type)
              return rows.length ? (
                <div key={type}>
                  <h3>{t(type === 'words' ? 'Settings.Words' : 'Settings.Sentences')}</h3>
                  {rows.map((item) => {
                    const key = itemKey(item)
                    const checked = changes.get(key) ?? item.inAnki
                    return (
                      <label className="row" key={key}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy || changedSentences || (!changes.has(key) && changes.size >= max)}
                          onChange={(e) => setItem(item, e.target.checked)}
                        />
                        <span>
                          <strong dir="auto">{item.targetText}</strong> · <bdi>{item.sourceText}</bdi>
                          <small className="block muted">
                            {item.quizName} · {languageName(item.sourceLanguage)}
                          </small>
                        </span>
                      </label>
                    )
                  })}
                </div>
              ) : null
            })}
            {!filtered.length && <p>{t('Common.NoMatches')}</p>}
          </div>
          {changes.size >= max && (
            <p className="notice warn" role="status">
              {t('Anki.Limit', max)}
            </p>
          )}
          <div className="row wrap">
            <button className="btn" disabled={busy || !dirty} onClick={save}>
              <Check />
              {dirty
                ? t(changes.size === 1 ? 'Anki.SaveOne' : 'Anki.SaveMany', changes.size)
                : t('Anki.Save')}
            </button>
            {dirty && (
              <button className="btn ghost" onClick={discard} disabled={busy}>
                {t('Common.Cancel')}
              </button>
            )}
          </div>
        </>
      )}
      {linked.length > 0 && (
        <div>
          <h3>{t('Anki.Quizzes')}</h3>
          {linked.map((q) => (
            <div key={q.id} className="row spread">
              <Link href={'/quizzes/' + q.id} className="text-link">
                {q.name}
              </Link>
              {q.includeSentences && <small className="muted">{t('Settings.Sentences')}</small>}
              <button
                className="icon-btn"
                disabled={busy || dirty || changedSentences}
                aria-label={t('Anki.Remove', q.name)}
                onClick={() => update.mutate({ action: 'unlink', id: q.id })}
              >
                <X />
              </button>
            </div>
          ))}
        </div>
      )}
    </aside>
  )
}

export function StarterAnki() {
  const { t, session, login, languageName } = useApp()
  const { data, error, refetch } = useSample()
  const [filter, search] = useState('')
  const [reverse, flip] = useState(false)
  if (!data) return <Pending error={error} retry={refetch} />
  const free = data.contentCode === 'free'
  const direction = 'practiceDirection=' + (reverse ? 'target-to-source' : 'source-to-target')
  return (
    <section className="stack spacious">
      <PageTitle title="Anki" subtitle={data.quizName}>
        <Link className="btn" href={'/preview/anki/sample/practice/flashcards?' + direction}>
          <Maximize2 />
          {t('Anki.Focus')}
        </Link>
        {!session.userId && (
          <button className="btn primary" onClick={() => login('/anki')}>
            <Plus />
            {t('Anki.AddToAnki')}
          </button>
        )}
      </PageTitle>
      <GuestNotice section="anki" />
      <div className="row spread wrap">
        <div className="toggle">
          <button aria-pressed={!reverse} onClick={() => flip(false)}>
            {free ? t('Quiz.Prompt') : languageName(data.sourceLanguage)}
            <ArrowRight size={16} />
            {free ? t('Quiz.Answer') : languageName(data.language)}
          </button>
          <button aria-pressed={reverse} onClick={() => flip(true)}>
            {free ? t('Quiz.Answer') : languageName(data.language)}
            <ArrowRight size={16} />
            {free ? t('Quiz.Prompt') : languageName(data.sourceLanguage)}
          </button>
        </div>
      </div>
      <SampleExercise
        key={direction}
        mode="flashcards"
        section="anki"
        data={data}
        search={direction}
        embedded
      />
      <details className="panel stack">
        <summary>
          {t('Settings.Words')} · {data.cards.length}
        </summary>
        <div className="stack">
          <label className="search-field short">
            <Search size={16} />
            <input
              type="search"
              value={filter}
              aria-label={t('Common.Search')}
              placeholder={t('Common.Search')}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="list-panel">
            {data.cards
              .filter((c) => (c.target + ' ' + c.source).toLowerCase().includes(filter.toLowerCase()))
              .map((c) => (
                <div className="row list-line" key={c.target}>
                  <strong dir="auto">{reverse ? c.target : c.source}</strong>
                  <span dir="auto" className="muted">
                    {reverse ? c.source : c.target}
                  </span>
                </div>
              ))}
          </div>
        </div>
      </details>
    </section>
  )
}
