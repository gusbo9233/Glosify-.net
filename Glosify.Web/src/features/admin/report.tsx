'use client'
import { DocumentLink } from '@/components/document-link'
import Link from '@/components/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import * as api from '@/api/generated/client'
import { useApp } from '@/hooks/use-app'
import { PageTitle, Pending, Problem } from '@/components/ui'
import { Table } from './table'

const time = (value?: string | null) => (value ? new Date(value).toISOString().slice(0, 19) : '–')
export function Report({ service }: { service: 'game' | 'avatar' }) {
  const { session, t, culture } = useApp()
  const number = (n?: string | number | null) =>
    n != null ? Number(n).toLocaleString(culture, { maximumFractionDigits: 6 }) : t('Common.Unknown')
  const labels = {
    admin: t('AppSettings.Admin'),
    sessionId: t('Admin.SessionId'),
    provider: t('Admin.Provider'),
    model: t('Admin.Model'),
    operation: t('Admin.Operation'),
  }
  const params = useSearchParams()
  const filters: api.GetApiWebAdminAvatarParams = {}
  for (const key of ['from', 'to', 'admin', 'provider', 'model', 'operation', 'sessionId'] as const) {
    const value = params.get(key)?.trim()
    if (value) filters[key] = value
  }
  const game = service === 'game'
  const query = useQuery({
    queryKey: ['admin', service, filters],
    queryFn: async ({ signal }) =>
      game
        ? await api.getApiWebAdminGame(filters, { signal })
        : await api.getApiWebAdminAvatar(filters, { signal }),
  })
  const data = query.data
  const range = data && ('filter' in data ? data.filter : data)
  const link = (sessionId?: string) => {
    const query = new URLSearchParams(params.toString())
    if (range) {
      query.set('from', time(range.from))
      query.set('to', time(range.to))
    }
    query.set('sessionId', sessionId ?? '')
    return (
      <Link key={sessionId} className="text-link" href={'/admin/' + service + '?' + query}>
        {sessionId}
      </Link>
    )
  }
  return (
    <section className="stack spacious">
      <PageTitle
        title={game ? t('AppSettings.GameUsage') : t('AppSettings.AvatarUsage')}
        back={['/admin', t('AppSettings.Admin')]}
        subtitle={game ? t('Admin.GameHelp') : t('Admin.SpeakingHelp')}
      >
        {game && session.gameEnabled && (
          <DocumentLink className="btn" href="/sso/game">
            {t('Admin.OpenGame')}
          </DocumentLink>
        )}
        <Link className="btn" href="/admin/credits">
          {t('Payments.AiCredits')}
        </Link>
      </PageTitle>
      <form className="panel stack" method="get" key={params.toString() + !!range}>
        <div className="report-filters">
          {(['from', 'to'] as const).map((k) => (
            <label className="field" key={k}>
              {k === 'from' ? t('Admin.From') : t('Admin.To')} (UTC)
              <input
                type="datetime-local"
                step="1"
                name={k}
                defaultValue={range ? time(range[k]) : filters[k]}
              />
            </label>
          ))}
          {Object.entries(labels).map(([key, label]) => (
            <label className="field" key={key}>
              {label}
              <input
                name={key}
                defaultValue={params.get(key) ?? ''}
                maxLength={key === 'admin' ? 450 : 128}
              />
            </label>
          ))}
        </div>
        <div className="row">
          <button className="btn primary">{t('Admin.Filter')}</button>
          <Link className="btn" href={'/admin/' + service}>
            {t('Admin.Reset')}
          </Link>
        </div>
      </form>
      <Problem error={query.error} />
      {query.isLoading && <Pending />}
      {data && (
        <>
          <div className="row spread wrap panel">
            <strong>{t('Admin.SessionCount', number(data.sessions))}</strong>
            <strong>
              {'estimatedUsd' in data
                ? number(data.estimatedUsd) + ' USD'
                : number(data.estimatedSek) + ' SEK'}
            </strong>
            <span>
              {t('Admin.Unpriced')} <bdi>{number(data.unpriced)}</bdi>
            </span>
            <span>
              {t('Admin.Pending')} <bdi>{number(data.pending)}</bdi>
            </span>
            {'activeSeconds' in data ? (
              <>
                <span>
                  {t('Admin.Active')} <bdi>{number(data.activeSeconds)}</bdi>
                </span>
                <span>
                  {t('Admin.Latest')} <bdi>{time(data.latest)}</bdi>
                </span>
              </>
            ) : (
              <>
                <span>
                  {t('Admin.Calls')} <bdi>{number(data.calls)}</bdi>
                </span>
                <span>
                  {t('Admin.Credits')} <bdi>{number(data.credits)}</bdi>
                </span>
                <span>
                  {t('Admin.Audio')} <bdi>{number(data.audioSeconds)}</bdi>
                </span>
                <span>
                  {t('Admin.Characters')} <bdi>{number(data.characters)}</bdi>
                </span>
                <span>
                  {t('Admin.Tokens')} <bdi>{number(data.totalTokens)}</bdi>
                </span>
              </>
            )}
          </div>
          <section className="panel stack">
            <h2>{t('Admin.Breakdown')}</h2>
            {'estimatedUsd' in data ? (
              <Table
                columns={[
                  t('Admin.Provider'),
                  t('Admin.Model'),
                  t('Admin.Operation'),
                  t('Admin.Calls'),
                  t('Admin.Unpriced'),
                  t('Admin.EstimatedUsd'),
                ]}
                rows={data.breakdown.map((b) => [
                  b.provider,
                  b.model,
                  b.operation,
                  b.calls,
                  b.unpriced,
                  number(b.estimatedUsd),
                ])}
              />
            ) : (
              <Table
                columns={[
                  t('Admin.Provider'),
                  t('Admin.Model'),
                  t('Admin.Operation'),
                  t('Admin.Calls'),
                  t('Admin.Pending'),
                  t('Admin.Unpriced'),
                  t('Admin.TokenCalls'),
                  t('Admin.Credits'),
                  t('Admin.Audio'),
                  t('Admin.Characters'),
                  t('Admin.Input'),
                  t('Admin.Output'),
                  t('Admin.Other'),
                  t('Admin.TotalTokens'),
                  t('Admin.EstimatedSek'),
                ]}
                rows={data.breakdown.map((b) => [
                  b.provider,
                  b.model,
                  b.operation,
                  b.calls,
                  b.pending,
                  b.unpriced,
                  b.tokenCalls,
                  b.credits,
                  b.audioSeconds,
                  b.characters,
                  b.inputTokens,
                  b.outputTokens,
                  b.unclassifiedTokens,
                  b.totalTokens,
                  number(b.estimatedSek),
                ])}
              />
            )}
          </section>
          <section className="panel stack">
            <h2>{t('Admin.RecentCalls')}</h2>
            <p className="muted">{t('Admin.TotalHelp')}</p>
            {'estimatedUsd' in data ? (
              <Table
                columns={[
                  t('Admin.Time'),
                  t('Admin.User'),
                  t('Admin.Session'),
                  t('Admin.Provider'),
                  t('Admin.Model'),
                  t('Admin.Endpoint'),
                  t('Admin.Tier'),
                  t('Admin.Operation'),
                  t('Admin.Outcome'),
                  t('Admin.Input'),
                  t('Admin.Cached'),
                  t('Admin.CacheWrites'),
                  t('Admin.Output'),
                  t('Admin.Audio'),
                  t('Admin.Characters'),
                  t('Admin.Measurement'),
                  t('Admin.EstimatedUsd'),
                ]}
                rows={data.entries.map((r) => [
                  time(r.startedAt),
                  r.userId,
                  link(r.sessionId),
                  r.provider,
                  r.model,
                  r.endpoint,
                  r.serviceTier,
                  r.operation,
                  r.outcome,
                  r.inputTokens,
                  r.cachedInputTokens,
                  r.cacheWriteTokens,
                  r.outputTokens,
                  r.audioSeconds,
                  r.characters,
                  r.measurement,
                  number(r.estimatedUsd),
                ])}
              />
            ) : (
              <Table
                columns={[
                  t('Admin.Time'),
                  t('Admin.User'),
                  t('Admin.Session'),
                  t('Admin.Provider'),
                  t('Admin.Model'),
                  t('Admin.Operation'),
                  t('Admin.Status'),
                  t('Admin.Input'),
                  t('Admin.Output'),
                  t('Admin.Other'),
                  t('Admin.TotalTokens'),
                  t('Admin.Audio'),
                  t('Admin.Characters'),
                  t('Admin.Credits'),
                  t('Admin.SavedSek'),
                  t('Admin.EstimatedSek'),
                ]}
                rows={data.entries.map((r) => [
                  time(r.startedAt),
                  r.email || r.userId,
                  link(r.sessionId),
                  r.provider,
                  r.model,
                  r.operation,
                  r.status,
                  r.inputTokens,
                  r.outputTokens,
                  r.unclassifiedTokens,
                  r.totalTokens,
                  r.audioSeconds,
                  r.characters,
                  r.credits,
                  number(r.savedProviderSek),
                  number(r.estimatedSek),
                ])}
              />
            )}
          </section>
        </>
      )}
    </section>
  )
}
