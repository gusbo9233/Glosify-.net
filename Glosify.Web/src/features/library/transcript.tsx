'use client'
import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Pencil, Sparkles, Trash2 } from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp, useCoach, useSample } from '@/hooks/use-app'
import { useStudyContext } from '@/hooks/use-study-context'
import { Confirm, Modal, PageTitle, Pager, Pending, Problem } from '@/components/ui'
import { GuestNotice } from '@/components/guest'
import { useDeleteDocument, usePages } from './list'

export function Transcript({ id, guest = false }: { id: string; guest?: boolean }) {
  const { session, t, notify, login, culture, languageName } = useApp()
  const client = useQueryClient()
  const show = useCoach((s) => s.show)
  const [dialog, open] = useState<'rename' | 'delete'>()
  const url = guest ? '/preview/transcripts/sample' : '/transcripts/' + id
  const { page, stream, go } = usePages(url)
  const sample = useSample(guest)
  const remove = useDeleteDocument('transcripts', id)
  const query = useQuery({
    queryKey: ['transcripts', id, page, stream],
    enabled: !guest && !remove.isPending && !remove.isSuccess,
    queryFn: ({ signal }) => api.getApiWebTranscriptsId(id, { page, stream }, { signal }),
    refetchInterval: (state) => (state.state.data?.hasActiveSession ? 15000 : false),
  })
  const data = query.data
  const preview = sample.data
  const title = guest ? preview?.conversationTitle : data?.title
  const current = guest ? (stream ?? 'source') : data?.selectedStream
  const translated = current === 'translation'
  const segments: api.TranscriptTextSegment[] | undefined = guest
    ? (translated ? preview?.translation : preview?.transcript)?.map((text, index) => ({
        sequence: index,
        text,
        capturedAt: '',
      }))
    : data?.segments
  const avatar = data?.sourceKind === 'avatar'
  const both = guest
    ? preview?.contentCode !== 'free'
    : !!data?.translationSegmentCount && !!data?.sourceSegmentCount
  const context = { transcriptId: guest ? undefined : id, page, stream: current, label: title }
  useStudyContext(context)
  const rename = useMutation({
    mutationFn: (title: string) => api.putApiWebTranscriptsId(id, { title }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['transcripts'] })
      open(undefined)
      notify(t('Transcripts.Renamed'))
    },
  })
  function ask(action: 'rename' | 'delete' | 'assistant') {
    if (guest) {
      login('/transcripts')
      return
    }
    if (action === 'assistant') show(context)
    else open(action)
  }
  if (!title || !segments)
    return (
      <Pending error={guest ? sample.error : query.error} retry={guest ? sample.refetch : query.refetch} />
    )
  const time = (value: string) => new Date(value).toLocaleTimeString(culture)
  const total = Number(data?.totalSegments ?? segments.length)
  return (
    <div className="stack spacious">
      <PageTitle
        title={title}
        back={['/transcripts', t('Transcripts.Title')]}
        subtitle={t(
          avatar
            ? 'Transcripts.AvatarConversationFor'
            : data && !data.sourceSegmentCount
              ? 'Transcripts.LegacyFor'
              : 'Transcripts.OriginalFor',
          languageName(session.language?.name ?? preview?.language),
        )}
      >
        <button className="btn" onClick={() => ask('rename')}>
          <Pencil />
          {t('Transcripts.Rename')}
        </button>
        <button
          className="btn"
          onClick={() => ask('delete')}
          disabled={data?.hasActiveSession}
          title={data?.hasActiveSession ? t('Transcripts.StopBeforeDelete') : undefined}
        >
          <Trash2 />
          {t('Common.Delete')}
        </button>
        <button className="btn primary" onClick={() => ask('assistant')}>
          <Sparkles />
          {t('Home.AskAi')}
        </button>
      </PageTitle>
      {guest && <GuestNotice section="transcripts" />}
      {data?.hasActiveSession && <p className="notice">{t('Transcripts.StopBeforeDelete')}</p>}
      {both && (
        <div className="stack tight">
          <div className="toggle" aria-label={t('Transcripts.StreamAria')}>
            <button aria-pressed={!translated} onClick={() => go(1, 'source')}>
              {t('Transcripts.OriginalSpeech')}
            </button>
            <button aria-pressed={translated} onClick={() => go(1, 'translation')}>
              {t('Transcripts.Translation')}
            </button>
          </div>
          <small className="muted">
            {t(translated ? 'Transcripts.TranslationNote' : 'Transcripts.OriginalNote')}
          </small>
        </div>
      )}
      <div className="row wrap spread">
        <p className="muted">
          {t('Transcripts.' + (avatar ? 'SpokenTurn' : 'Caption') + (total === 1 ? 'One' : 'Many'), total)}
          {data && (
            <>
              {' '}
              · {t('Transcripts.Started')}{' '}
              <time dateTime={data.createdAt}>{new Date(data.createdAt).toLocaleString(culture)}</time>
            </>
          )}
        </p>
        {data && data.pageSpans.length > 1 && (
          <label>
            {t('Transcripts.JumpPage')}{' '}
            <select
              className="compact"
              value={data.page}
              onChange={(e) => go(Number(e.target.value), current)}
            >
              {data.pageSpans.map((span) => (
                <option key={span.page} value={span.page}>
                  {t('Common.Page', span.page)} · {time(span.startsAt)}–{time(span.endsAt)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div
        className="panel transcript-text"
        aria-label={t(translated ? 'Transcripts.SavedTranslationAria' : 'Transcripts.SavedOriginalAria')}
      >
        {segments.map((s) => (
          <div key={s.sequence}>
            {s.capturedAt ? (
              <time dateTime={s.capturedAt}>{time(s.capturedAt)}</time>
            ) : (
              <small>{Number(s.sequence) + 1}</small>
            )}
            <p dir="auto">
              {s.speaker && <strong>{s.speaker} · </strong>}
              {s.text}
            </p>
          </div>
        ))}
      </div>
      {data && <Pager page={data.page} total={total} size={data.pageSize} onChange={(n) => go(n, current)} />}
      {dialog === 'rename' && (
        <Modal
          open
          title={t('Transcripts.Rename')}
          close={() => {
            if (!rename.isPending) open(undefined)
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              rename.mutate(String(new FormData(e.currentTarget).get('title')).trim())
            }}
          >
            <label className="field">
              {t('Transcripts.NameLabel')}
              <input name="title" defaultValue={title} maxLength={160} required />
            </label>
            <Problem error={rename.error} />
            <button className="btn primary" disabled={rename.isPending}>
              {t('Common.Save')}
            </button>
          </form>
        </Modal>
      )}
      {dialog === 'delete' && (
        <Confirm
          title={t('Transcripts.DeleteConfirm')}
          description={title}
          pending={remove.isPending}
          error={remove.error}
          onCancel={() => open(undefined)}
          onConfirm={() => remove.mutate()}
        />
      )}
    </div>
  )
}
