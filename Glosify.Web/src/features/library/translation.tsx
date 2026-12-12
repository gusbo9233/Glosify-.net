'use client'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, Trash2 } from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp, useSample } from '@/hooks/use-app'
import { Confirm, PageTitle, Pager, Pending } from '@/components/ui'
import { GuestNotice } from '@/components/guest'
import { useDeleteDocument, usePages } from './list'

export function Translation({ id, guest = false }: { id: string; guest?: boolean }) {
  const { t, login, culture } = useApp()
  const [dialog, open] = useState(false)
  const { page, go } = usePages('/translations/' + id)
  const { data: sample, error, refetch } = useSample(guest)
  const remove = useDeleteDocument('translations', id)
  const query = useQuery({
    queryKey: ['translations', id, page],
    enabled: !guest && !remove.isPending && !remove.isSuccess,
    queryFn: ({ signal }) => api.getApiWebTranslationsId(id, { page }, { signal }),
  })
  const data = query.data
  const title = guest ? sample?.originalText : data?.title
  const items =
    guest && sample
      ? [
          {
            id: 'sample',
            sourceLanguage: sample.language,
            targetLanguage: sample.sourceLanguage,
            preferences: null,
            detectedSourceLanguage: null,
            sourceText: sample.originalText,
            translatedText: sample.translatedText,
            createdAt: '',
          },
        ]
      : data?.translations
  if (!title || !items)
    return <Pending error={guest ? error : query.error} retry={guest ? refetch : query.refetch} />
  return (
    <section className="stack spacious">
      <PageTitle
        title={title}
        subtitle={data && t('Translations.SavedAt') + ' ' + new Date(data.createdAt).toLocaleString(culture)}
        back={['/translations', t('Translations.Title')]}
      >
        <button className="btn" onClick={() => (guest ? login('/translations') : open(true))}>
          <Trash2 />
          {t('Common.Delete')}
        </button>
      </PageTitle>
      {guest && <GuestNotice section="translations" />}
      {items.map((item) => (
        <article key={item.id} className="panel stack">
          {item.createdAt && (
            <time className="muted text-sm" dateTime={item.createdAt}>
              {new Date(item.createdAt).toLocaleString(culture)}
            </time>
          )}
          {item.preferences && (
            <aside className="notice">
              <strong>{t('Translations.Preferences')}</strong>
              <span dir="auto">{item.preferences}</span>
            </aside>
          )}
          <div className="grid-2">
            <TextPanel
              title={t('Translations.Source')}
              lang={item.detectedSourceLanguage || item.sourceLanguage}
              value={item.sourceText}
            />
            <TextPanel
              title={t('Translations.Translation')}
              lang={item.targetLanguage}
              value={item.translatedText}
            />
          </div>
        </article>
      ))}
      {data && (
        <Pager page={data.page} size={data.pageSize} total={data.totalCount} onChange={(n) => go(n)} />
      )}
      {dialog && (
        <Confirm
          title={t('Translations.DeleteSessionConfirm')}
          description={title}
          pending={remove.isPending}
          error={remove.error}
          onCancel={() => open(false)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </section>
  )
}

function TextPanel({ title, lang, value }: { title: string; lang: string; value: string }) {
  const { t, notify, languageName } = useApp()
  const [failed, setFailed] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      notify(t('Translations.Copied'))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return (
    <div className="stack tight">
      <div className="row spread">
        <h3>
          {title} <small className="muted">{languageName(lang)}</small>
        </h3>
        <button className="icon-btn" onClick={copy} aria-label={t('Common.Copy') + ' · ' + title}>
          <Copy />
        </button>
      </div>
      <p className="whitespace-pre-wrap" dir="auto">
        {value}
      </p>
      {failed && (
        <p role="alert" className="problem">
          {t('Translations.CopyFailed')}
        </p>
      )}
    </div>
  )
}
