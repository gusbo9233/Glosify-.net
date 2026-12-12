'use client'
import Link from '@/components/link'
import { useEffect, useRef, useState } from 'react'
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ChartNoAxesColumn, CheckCircle2, Eye, RefreshCw } from 'lucide-react'
import * as api from '@/api/generated/client'
import { ApiError } from '@/api/request'
import { useApp } from '@/hooks/use-app'
import { useStudyContext } from '@/hooks/use-study-context'
import { useStudyChange } from '@/hooks/use-study-change'
import { usePracticeKeys, useSwipe } from '@/hooks/use-practice'
import { Pending, Problem } from '@/components/ui'
import { Pronounce } from '@/components/pronounce'

const ratings = ['again', 'hard', 'good', 'easy'] as const
const labels = ['Quiz.Again', 'Quiz.Hard', 'Quiz.Good', 'Quiz.Easy']
const queryKey = ['anki-study']

export function Study({ focus = false }: { focus?: boolean }) {
  const busy = useIsMutating({ mutationKey: ['anki'] }) > 0
  const { culture, t } = useApp()
  const review = useQuery({
    queryKey,
    queryFn: ({ signal }) => api.getApiWebAnkiStudy({}, { signal }),
    refetchOnMount: 'always',
  })
  const disabled = busy || review.isFetching
  const data = review.data
  const card = data?.state.card
  const { changed, reset } = useStudyChange({
    studyQuizId: card?.quizId,
    studyAnkiCollectionId: card?.collectionId,
    studyCardId: card?.cardId,
  })
  const stats = data?.statistics
  const due = data?.state.nextDueAt
  useStudyContext({ quizId: card?.quizId, ankiCollectionId: card?.collectionId, label: 'Anki' })
  return (
    <section className={'stack ' + (focus ? 'practice' : '')}>
      {focus && (
        <div className="row spread">
          <Link className="text-link" href="/anki">
            <ArrowLeft size={17} />
            Anki
          </Link>
          <button
            className="icon-btn"
            aria-label={t('Common.Refresh')}
            disabled={disabled}
            onClick={() => review.refetch()}
          >
            <RefreshCw />
          </button>
        </div>
      )}
      {changed ? (
        <div className="notice" role="status">
          {t('Anki.Changed')}{' '}
          <button
            className="btn"
            disabled={disabled}
            onClick={async () => {
              await review.refetch()
              reset()
            }}
          >
            {t('Anki.Update')}
          </button>
        </div>
      ) : review.error ? (
        <Problem error={review.error} retry={review.refetch} />
      ) : !data ? (
        <Pending />
      ) : (
        <>
          <div className="row wrap anki-today muted" aria-label={t('Anki.Today')}>
            <span>{t('Anki.Due', card?.dueRemaining ?? stats?.counts.due ?? 0)}</span>
            <span>{t('Anki.New', card?.newRemaining ?? 0)}</span>
            <span>{t('Anki.DoneToday', stats?.counts.studiedToday ?? 0)}</span>
            {stats && Number(stats.reviewsLast30Days) > 0 && (
              <span>{t('Anki.Retention', Math.round(Number(stats.retentionPercent)))}</span>
            )}
          </div>
          {card ? (
            <Card key={data.clientToken} card={card} disabled={disabled} reload={review.refetch} />
          ) : (
            <div className="panel empty">
              <CheckCircle2 className="success-text" size={40} />
              <h2>{stats && Number(stats.counts.total) === 0 ? t('Anki.NoCards') : t('Anki.Done')}</h2>
              <p>
                {due
                  ? t(
                      'Anki.NextDue',
                      new Date(due).toLocaleString(culture, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: data.state.timeZoneId,
                      }),
                    )
                  : t('Anki.NoneDue')}
              </p>
              <button className="btn" disabled={disabled} onClick={() => review.refetch()}>
                <RefreshCw />
                {t('Common.Refresh')}
              </button>
            </div>
          )}
          {stats && (
            <details className="panel stats">
              <summary>
                <ChartNoAxesColumn size={18} />
                {t('Anki.Stats')}
              </summary>
              <div className="stack">
                <div className="row wrap spread">
                  <strong>{t('Anki.Total', stats.counts.total)}</strong>
                  <span>{t('Anki.Learning', stats.counts.learning)}</span>
                  <span>{t('Anki.Month', stats.reviewsLast30Days)}</span>
                </div>
                <Chart title={t('Anki.Activity')} points={stats.reviewActivity} />
                <Chart title={t('Anki.Forecast')} points={stats.dueForecast} />
              </div>
            </details>
          )}
        </>
      )}
    </section>
  )
}

function Card({
  card,
  disabled,
  reload,
}: {
  card: api.AnkiStudyCard
  disabled: boolean
  reload: () => void
}) {
  const { t, languageName } = useApp()
  const [revealed, reveal] = useState<api.AnkiReview>()
  const start = useRef(0)
  const busy = useRef(false)
  const client = useQueryClient()
  const visible = revealed?.state.card
  const attempt = useRef<api.RateAnkiCardForm | null>(null)
  useEffect(() => {
    start.current = performance.now()
  }, [])
  const action = useMutation({
    mutationKey: ['anki', 'review'],
    mutationFn: async (grade?: number) => {
      if (grade === undefined) {
        const result = await api.getApiWebAnkiStudy({ cardId: card.cardId })
        if (
          !result.answerRevealed ||
          result.state.card?.cardId !== card.cardId ||
          result.state.card.rowVersion !== card.rowVersion
        )
          throw new Error(t('Anki.CardChanged'))
        reveal(result)
        return
      }
      if (!visible || !revealed) return
      // Keep the same payload and idempotency key if the connection drops after grading.
      attempt.current ??= {
        collectionId: card.collectionId,
        cardId: card.cardId,
        rating: ratings[grade],
        rowVersion: visible.rowVersion,
        clientToken: revealed.clientToken,
        durationMilliseconds: Math.round(performance.now() - start.current),
      }
      await api.postApiWebAnkiRate(attempt.current)
      await client.invalidateQueries({ queryKey })
      void client.invalidateQueries({ queryKey: ['usage'] })
    },
    onSettled: () => {
      busy.current = false
    },
  })
  function choose(grade?: number, retry = false) {
    if (disabled || busy.current || action.isPending || (action.isError && !retry)) return
    busy.current = true
    action.mutate(grade)
  }
  const gestures = useSwipe((right) => {
    if (visible) choose(right ? 3 : 0)
  })
  const inactive = disabled || action.isPending || !!action.error
  // Only retry a rating if it might have been accepted. A definite rejection
  // (such as a stale card) requires a fresh review and row version instead.
  const status = action.error instanceof ApiError ? action.error.status : undefined
  const retryRating =
    action.isError &&
    action.variables !== undefined &&
    (!status || status === 408 || status === 429 || status >= 500)
  const issue =
    action.error instanceof TypeError
      ? t('Client.NetworkError')
      : status === 409 && action.error instanceof ApiError && action.error.problem.code === 'conflict'
        ? t('Anki.CardChanged')
        : action.error
  usePracticeKeys((key) => {
    if (!visible && [' ', 'Enter'].includes(key)) {
      choose()
      return true
    }
    if (visible && /^[1-4]$/.test(key)) {
      choose(Number(key) - 1)
      return true
    }
    if (visible && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      choose(key === 'ArrowLeft' ? 0 : 3)
      return true
    }
    return false
  }, !inactive)
  return (
    <div className="panel stack exercise" {...gestures}>
      <div className="prompt" aria-live="polite">
        <span className="eyebrow">{languageName(card.promptLanguage)}</span>
        <div className="row center card-term">
          <h1 dir="auto">{card.prompt}</h1>
          {card.direction === 'target-to-source' && (
            <Pronounce language={card.promptLanguage} text={card.prompt} />
          )}
        </div>
      </div>
      {visible ? (
        <>
          <div className="answer" aria-live="polite">
            <span className="eyebrow">{languageName(card.answerLanguage)}</span>
            <div className="row center card-term">
              <h2 dir="auto">{visible.answer}</h2>
              {card.direction === 'source-to-target' && (
                <Pronounce language={card.answerLanguage} text={visible.answer} />
              )}
            </div>
          </div>
          <div className="grades">
            {ratings.map((name, i) => (
              <button
                className="btn"
                disabled={inactive}
                name="rating"
                value={name}
                key={name}
                onClick={() => choose(i)}
              >
                <span>
                  <kbd aria-hidden="true">{i + 1}</kbd> {t(labels[i])}
                </span>
                <small>{visible.intervals[name]}</small>
              </button>
            ))}
          </div>
          <small className="muted">{t('Quiz.AnkiSwipeHint')}</small>
        </>
      ) : (
        <button
          className="btn primary large"
          aria-label={t('Quiz.RevealAnswer', card.prompt)}
          disabled={inactive}
          onClick={() => choose()}
        >
          <Eye />
          {t('Quiz.ShowAnswer')}
          <kbd>{t('Quiz.Space')}</kbd>
        </button>
      )}
      <Problem error={issue} retry={disabled || retryRating ? undefined : reload} />
      {retryRating && (
        <button className="btn" disabled={disabled} onClick={() => choose(action.variables, true)}>
          {t('Anki.Retry')}
        </button>
      )}
    </div>
  )
}

function Chart({ points, title }: { points: api.AnkiChartPoint[]; title: string }) {
  const max = Math.max(1, ...points.map((point) => Number(point.value)))
  return (
    <figure className="stack tight">
      <figcaption>{title}</figcaption>
      <div className="chart">
        {points.map(({ label, value }, index) => (
          <div
            key={index}
            tabIndex={0}
            style={{ height: Math.max(1, (Number(value) * 100) / max) + '%' }}
            aria-label={label + ' · ' + value}
            data-label={label + ' · ' + value}
          />
        ))}
      </div>
      <div className="row spread muted">
        <small>{points[0]?.label}</small>
        <small>{points.at(-1)?.label}</small>
      </div>
    </figure>
  )
}
