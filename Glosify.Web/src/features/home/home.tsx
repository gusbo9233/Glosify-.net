'use client'
import { useQuery } from '@tanstack/react-query'
import Link from '@/components/link'
import { ArrowRight, ArrowUpRight, BookOpen, Layers, NotebookPen } from 'lucide-react'
import { useApp } from '@/hooks/use-app'
import { getApiWebQuizzes } from '@/api/generated/client'
import { Globe } from './globe'

export function Home() {
  const {
    session: { language, quote, userId },
    t,
    languageName,
  } = useApp()
  const freestyle = language?.isLanguageLearning === false
  const library = useQuery({
    queryKey: ['quizzes', null],
    queryFn: ({ signal }) => getApiWebQuizzes({}, { signal }),
    enabled: !!userId && !!language,
  })
  const recent = library.data?.quizzes.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const start = language
    ? userId
      ? recent
        ? '/quizzes/' + recent.id + '/settings'
        : '/quizzes'
      : '/preview/quiz/sample/settings'
    : '/languages'
  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">
            {language ? t('Languages.CurrentMode', languageName(language.name)) : t('Home.Kicker')}
          </span>
          <h1>
            {freestyle
              ? t('Home.FreestyleTitle')
              : language
                ? t('Home.TitleWithLanguage', languageName(language.name))
                : t('Home.TitleAnonymous')}
          </h1>
          {quote ? (
            <figure className="quote">
              <blockquote>
                <p lang={language?.locale} dir="auto">
                  “{quote.original}”
                </p>
                <p className="muted" lang="en" dir="ltr">
                  {quote.english}
                </p>
              </blockquote>
              <figcaption>{quote.attribution}</figcaption>
            </figure>
          ) : (
            <p>{t(freestyle ? 'Home.FreestyleDescription' : 'Home.Description')}</p>
          )}
          <Link className="btn primary large" href={start}>
            {t(
              language && userId
                ? recent
                  ? 'Home.ContinueLearning'
                  : 'Home.OpenQuizzes'
                : 'Home.StartLearning',
            )}
            <ArrowRight />
          </Link>
        </div>
        <Globe />
      </section>
      <section aria-label={t('Home.WaysAria')}>
        <h2>{t('Home.QuickStart')}</h2>
        <div className="grid-3 action-grid">
          {(
            [
              [
                NotebookPen,
                '/quizzes',
                freestyle ? 'Home.CreateMaterial' : 'Home.BuildVocabulary',
                freestyle ? 'Home.CreateMaterialText' : 'Home.BuildVocabularyText',
              ],
              [
                Layers,
                recent ? start : userId ? '/anki' : '/preview/quiz/sample/settings',
                'Home.PracticeRecall',
                'Home.PracticeRecallText',
              ],
              [BookOpen, '/books', 'Home.ReadCollect', 'Home.ReadCollectText'],
            ] as const
          ).map(([Icon, href, title, description]) => (
            <Link className="panel action-card" href={href} key={title}>
              <div className="row spread">
                <span className="tile-icon">
                  <Icon />
                </span>
                <ArrowUpRight className="muted" size={18} />
              </div>
              <h3>{t(title)}</h3>
              <p className="muted">{t(description)}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
