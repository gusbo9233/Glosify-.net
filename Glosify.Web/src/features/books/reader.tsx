'use client'
import { useEffect, useRef, useState } from 'react'
import Link from '@/components/link'
import { useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Languages,
  Minus,
  Plus,
  RotateCw,
  Scan,
  SlidersHorizontal,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { mountReader } from '@engines/books/book-reader'
import {
  getApiWebBooksId,
  getGetApiWebBooksIdFileUrl,
  type QuizSummaryDto,
  type ReaderDocument,
} from '@/api/generated/client'
import { request } from '@/api/request'
import { useApp, useCoach, useLanguages, useSample } from '@/hooks/use-app'
import { useStudyContext } from '@/hooks/use-study-context'
import { Pending } from '@/components/ui'

export function Book({ id, quizId }: { id: string; quizId?: string }) {
  const query = useQuery({
    queryKey: ['book', id],
    queryFn: ({ signal }) => getApiWebBooksId(id, { signal }),
  })
  if (!query.data) return <Pending error={query.error} retry={query.refetch} />
  const { book, quizzes } = query.data
  return (
    <Reader
      id={id}
      title={book.title}
      pdfUrl={getGetApiWebBooksIdFileUrl(id)}
      preferred={book.preferredTranslationLanguage || 'English'}
      quizzes={quizzes}
      initialQuiz={quizzes.find((q) => q.id === quizId)?.id}
    />
  )
}
export function SampleBook() {
  const sample = useSample()
  if (!sample.data) return <Pending error={sample.error} retry={sample.refetch} />
  const { title, language, contentCode, pdfUrl } = sample.data
  return (
    <Reader
      guest
      title={title}
      language={contentCode === 'free' ? 'English' : language}
      pdfUrl={pdfUrl}
      preferred="English"
      quizzes={[]}
    />
  )
}

type ReaderProps = {
  id?: string
  title: string
  language?: string
  pdfUrl: string
  guest?: boolean
  preferred: string
  quizzes: QuizSummaryDto[]
  initialQuiz?: string
}

function Reader({
  id,
  title,
  language,
  pdfUrl,
  guest = false,
  preferred,
  quizzes,
  initialQuiz,
}: ReaderProps) {
  const { session, t, login, languageName } = useApp()
  const languages = useLanguages()
  const show = useCoach((s) => s.show)
  const router = useRouter()
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [quizId, setQuizId] = useState(initialQuiz)
  const quiz = quizzes.find((q) => q.id === quizId)
  useStudyContext({ documentId: id, page, quizId, label: quiz ? quiz.name + ' · ' + title : title })
  const shell = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!shell.current || !languages.data) return
    const events = new AbortController()
    mountReader(shell.current, {
      signal: events.signal,
      guest,
      onPage: setPage,
      onPreference: (preferredTranslationLanguage) => {
        if (!id) return
        client.setQueryData<ReaderDocument>(
          ['book', id],
          (data) => data && { ...data, book: { ...data.book, preferredTranslationLanguage } },
        )
      },
      onLogin: () => (session.userId ? router.push('/books') : login('/books')),
      request,
    })
    return () => events.abort()
  }, [client, id, guest, pdfUrl, session.userId, login, router, languages.data])
  if (!languages.data) return <Pending error={languages.error} retry={languages.refetch} />
  return (
    <section
      className="reader"
      ref={shell}
      data-document-id={id}
      data-pdf-url={pdfUrl}
      data-reading-language={language || session.language?.name}
      data-preferred-translation-language={preferred}
    >
      <header className="row">
        <Link href="/books" className="icon-btn" aria-label={t('Reader.BackBooks')}>
          <ArrowLeft />
        </Link>
        <h1 className="grow" title={title} dir="auto">
          {title}
        </h1>
        {quizzes.length > 0 && (
          <select
            className="compact reader-quiz"
            aria-label={t('Nav.Quizzes')}
            value={quizId || ''}
            onChange={(e) => setQuizId(e.target.value || undefined)}
          >
            <option value="">{t('Nav.Quizzes')}</option>
            {quizzes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.name}
              </option>
            ))}
          </select>
        )}
        <button
          className="btn"
          aria-label={t('Reader.AssistantTitle')}
          onClick={() =>
            guest
              ? session.userId
                ? router.push('/books')
                : login('/books')
              : show({ documentId: id, page, quizId, label: title })
          }
        >
          <Sparkles />
          <span>{t('Reader.AssistantTitle')}</span>
        </button>
      </header>
      <div className="reader-bar">
        <div role="group" aria-label={t('Reader.PdfControls')}>
          <button data-zoom-out aria-label={t('Reader.ZoomOut')} title={t('Reader.ZoomOut')}>
            <Minus />
          </button>
          <button data-zoom-reset data-zoom-value title={t('Reader.ResetZoom100')}>
            100%
          </button>
          <button data-zoom-in aria-label={t('Reader.ZoomIn')} title={t('Reader.ZoomIn')}>
            <Plus />
          </button>
          <button
            data-fit-toggle
            aria-pressed="false"
            aria-label={t('Reader.FitPage')}
            title={t('Reader.FitPage')}
          >
            <Scan />
          </button>
          <button data-rotate aria-label={t('Reader.Rotate')} title={t('Reader.Rotate')}>
            <RotateCw />
          </button>
          <button data-reader-tts aria-pressed="false" disabled aria-label={t('Reader.ReadAloud')}>
            <Volume2 />
            <span data-reader-tts-label>{t('Reader.Read')}</span>
          </button>
          <button data-reader-speech-settings aria-label={t('Speech.Settings')} title={t('Speech.Settings')}>
            <SlidersHorizontal />
          </button>
        </div>
        <div role="group" aria-label={t('Reader.TranslationControls')}>
          <button
            data-translation-toggle
            data-translation-state="off"
            aria-pressed="false"
            aria-label={t('Reader.TranslateOffAria')}
            title={t('Reader.TranslateOffTitle')}
          >
            <Languages />
            <span>{t('Reader.Translation')}</span>
            <span className="tag" data-translation-toggle-status aria-live="polite">
              {t('Common.Off')}
            </span>
          </button>
          <select
            data-translation-language
            className="compact"
            defaultValue={preferred}
            aria-label={t('Reader.TranslationLanguage')}
          >
            {languages.data.map((l) => (
              <option key={l.code} value={l.name}>
                {languageName(l.name)}
              </option>
            ))}
          </select>
          <button
            data-split-view-toggle
            aria-pressed="false"
            disabled
            aria-label={t('Reader.SplitAria')}
            title={t('Reader.SplitAria')}
          >
            <Columns2 />
            <span>{t('Reader.SplitView')}</span>
          </button>
        </div>
      </div>
      <div className="reader-tabs" data-reader-mobile-tabs hidden>
        <button data-reader-mobile-view="original">{t('Reader.Original')}</button>
        <button data-reader-mobile-view="translation">{t('Reader.Translation')}</button>
      </div>
      <div className="reader-workspace" data-reader-workspace>
        <div className="original-pane" data-reader-original-pane dir="ltr">
          <div className="pdf-page" data-pdf-page-surface>
            <canvas data-pdf-canvas aria-hidden />
            <div className="reader-highlight-layer" data-reader-highlight-layer aria-hidden />
            <div className="textLayer" data-pdf-text-layer />
          </div>
        </div>
        <aside className="translated-page" data-reader-translation-pane hidden>
          <header>
            <span>{t('Reader.TranslatedPage')} </span>
            <strong data-translation-heading-language>{languageName(preferred)}</strong>
            <small className="muted" data-detected-language />
          </header>
          <div data-translation-message hidden />
          <div data-translation-content dir="auto" />
        </aside>
      </div>
      <div className="reader-popover" data-selection-popover role="tooltip" aria-live="polite" hidden>
        <strong data-hover-translation />
      </div>
      <div className="reader-status" role="status" data-reader-tts-status hidden />
      <div className="reader-status is-error" role="alert" data-reader-status hidden />
      <div className="reader-status is-error" data-reader-speech-error role="alert" hidden>
        <span data-speech-error-text />
        <button data-speech-settings>{t('Speech.Settings')}</button>
      </div>
      <footer className="row center">
        <small className="muted" data-reader-speech-info aria-live="polite">
          {t('Speech.Browser')}
        </small>
        <button
          className="icon-btn"
          data-prev-page
          disabled
          aria-label={t('Reader.PreviousPage')}
          aria-keyshortcuts="ArrowLeft"
        >
          <ChevronLeft />
        </button>
        <span data-page-indicator aria-live="polite">
          {t('Client.Loading')}
        </span>
        <button
          className="icon-btn"
          data-next-page
          disabled
          aria-label={t('Reader.NextPage')}
          aria-keyshortcuts="ArrowRight"
        >
          <ChevronRight />
        </button>
      </footer>
    </section>
  )
}
