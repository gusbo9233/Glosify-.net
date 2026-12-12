'use client'
import { LanguagePair } from '@/components/language-pair'
import { LockKeyhole, ArrowRight, Plus, type LucideIcon } from 'lucide-react'
import Link from '@/components/link'
import { useApp, useSample } from '@/hooks/use-app'
import { guestLibrary } from '@/lib/paths'
import { PageTitle, Pending } from './ui'

export function GuestNotice({ section }: { section: string }) {
  const { session, login, t } = useApp()
  return (
    <div className="notice sample-notice">
      <LockKeyhole size={17} />
      <span>{t('Guest.Sample')}</span>
      {session.userId ? (
        <Link href={guestLibrary[section]} className="text-link">
          {t('Guest.Library')} <ArrowRight size={16} />
        </Link>
      ) : (
        <button className="text-link" onClick={() => login(guestLibrary[section])}>
          {t('Guest.Create')} <ArrowRight size={16} />
        </button>
      )}
    </div>
  )
}

export function GuestLibrary({
  section,
  icon: Icon,
  action,
  title,
  children,
}: {
  section: string
  icon: LucideIcon
  action: string
  title: string
  children?: React.ReactNode
}) {
  const { login, t } = useApp()
  const sample = useSample()
  const data = sample.data
  const item =
    data &&
    (section === 'books'
      ? data.title
      : section === 'transcripts'
        ? data.conversationTitle
        : section === 'translations'
          ? data.originalText
          : data.quizName)
  return (
    <section className="stack spacious">
      <PageTitle title={title}>
        <button className="btn primary" onClick={() => login(guestLibrary[section])}>
          <Plus />
          {action}
        </button>
      </PageTitle>
      <GuestNotice section={section} />
      {data ? (
        <Link href={'/preview/' + section + '/sample'} className="panel link-panel row">
          <span className="tile-icon">
            <Icon />
          </span>
          <div className="grow">
            <h3 dir="auto">{item}</h3>
            <p className="muted">
              {data.contentCode === 'free' ? (
                'Freestyle'
              ) : (
                <LanguagePair source={data.sourceLanguage} target={data.language} />
              )}
            </p>
          </div>
          <span className="tag">{t('Common.Preview')}</span>
          <ArrowRight size={18} />
        </Link>
      ) : (
        <Pending error={sample.error} retry={sample.refetch} />
      )}
      {children}
    </section>
  )
}
