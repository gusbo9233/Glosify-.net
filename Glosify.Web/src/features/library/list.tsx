'use client'
import Link from '@/components/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Captions, ExternalLink, Languages, Mic } from 'lucide-react'
import {
  deleteApiWebTranscriptsId,
  deleteApiWebTranslationsId,
  getApiWebTranscripts,
  getApiWebTranslations,
} from '@/api/generated/client'
import { useApp } from '@/hooks/use-app'
import { GuestLibrary } from '@/components/guest'
import { PageTitle, Pager, Pending } from '@/components/ui'
import { extension } from './extension'

export function usePages(path: string) {
  const query = useSearchParams()
  const router = useRouter()
  const page = Math.min(1000000, Math.max(1, Number.parseInt(query.get('page') ?? '', 10) || 1))
  const stream =
    query.get('stream') === 'translation'
      ? 'translation'
      : query.get('stream') === 'source'
        ? 'source'
        : undefined
  function go(n: number, view = stream) {
    const params = new URLSearchParams({ page: String(n) })
    if (view) params.set('stream', view)
    router.push(path + '?' + params)
  }
  return { page, stream, go }
}
type Section = 'transcripts' | 'translations'

export function useDeleteDocument(section: Section, id: string) {
  const { t, notify } = useApp()
  const router = useRouter()
  const client = useQueryClient()
  const transcript = section === 'transcripts'
  return useMutation({
    mutationKey: [section, id, 'delete'],
    mutationFn: () => (transcript ? deleteApiWebTranscriptsId(id) : deleteApiWebTranslationsId(id)),
    onSuccess: () => {
      client.removeQueries({ queryKey: [section, id] })
      void client.invalidateQueries({ queryKey: [section, 'list'] })
      notify(t(transcript ? 'Transcripts.Deleted' : 'Translations.SessionDeleted'))
      router.replace('/' + section)
    },
  })
}

export function SavedLibrary({ section, guest }: { section: Section; guest: boolean }) {
  const { t, session, culture, languageName } = useApp()
  const transcripts = section === 'transcripts'
  const key = transcripts ? 'Transcripts.' : 'Translations.'
  const text = (name: string, ...args: (string | number)[]) => t(key + name, ...args)
  const { page, go } = usePages('/' + section)
  const list = useQuery({
    queryKey: [section, 'list', page],
    enabled: !guest,
    queryFn: async ({ signal }) =>
      transcripts
        ? await getApiWebTranscripts({ page }, { signal })
        : await getApiWebTranslations({ page }, { signal }),
  })
  const helper = transcripts ? (
    <div className="row wrap">
      <Link href="/transcripts/guide" className="btn">
        {t('Transcripts.Guide.GuideLink')}
      </Link>
      <a className="text-link" href={extension}>
        {t('Transcripts.Guide.Install')}
        <ExternalLink size={15} />
      </a>
    </div>
  ) : null
  if (guest)
    return (
      <GuestLibrary
        section={section}
        title={text('Title')}
        action={text('Saved')}
        icon={transcripts ? Captions : Languages}
      >
        {helper}
      </GuestLibrary>
    )
  const data = list.data
  if (!data) return <Pending error={list.error} retry={list.refetch} />
  return (
    <section className="stack spacious">
      <PageTitle title={text('Title')} subtitle={text('Intro', languageName(session.language!.name))} />
      {helper}
      {data.items.length > 0 ? (
        <div className="panel list-panel">
          {data.items.map((item) => {
            const avatar = 'sourceKind' in item && item.sourceKind === 'avatar'
            const Icon = transcripts ? (avatar ? Mic : Captions) : Languages
            const count = 'segmentCount' in item ? Number(item.segmentCount) : Number(item.translationCount)
            const label = transcripts ? (avatar ? 'SpokenTurn' : 'Caption') : 'Count'
            return (
              <Link key={item.id} className="row list-line" href={'/' + section + '/' + item.id}>
                <span className="tile-icon">
                  <Icon />
                </span>
                <div className="grow">
                  <h3 dir="auto">{item.title}</h3>
                  {'sourcePreview' in item ? (
                    <p className="muted" dir="auto">
                      {item.sourcePreview} → {item.translationPreview}
                    </p>
                  ) : (
                    <p className="muted">
                      {t(
                        avatar
                          ? 'Transcripts.AvatarConversation'
                          : item.stream === 'source'
                            ? 'Transcripts.OriginalSpeech'
                            : 'Transcripts.Translation',
                      )}
                    </p>
                  )}
                  <small className="muted">
                    {text(label + (count === 1 ? 'One' : 'Many'), count)} ·{' '}
                    <time dateTime={item.updatedAt}>{new Date(item.updatedAt).toLocaleString(culture)}</time>
                  </small>
                </div>
                <ArrowRight size={17} />
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="panel empty">
          <h2>{text('None')}</h2>
          <p>{text('NoneHelp')}</p>
        </div>
      )}
      <Pager page={data.page} size={data.pageSize} total={data.totalCount} onChange={(n) => go(n)} />
    </section>
  )
}
