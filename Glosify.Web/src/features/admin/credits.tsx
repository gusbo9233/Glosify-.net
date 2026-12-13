'use client'
import Link from '@/components/link'
import { useSearchParams } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import * as api from '@/api/generated/client'
import { PageTitle, Pending, Problem } from '@/components/ui'
import { useApp } from '@/hooks/use-app'
import { Table } from './table'

export function Credits() {
  const params = useSearchParams()
  const { notify, culture, t } = useApp()
  const search = params.get('search') ?? ''
  const selectedUserId = params.get('selectedUserId') ?? undefined
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ['admin-credits', search, selectedUserId],
    queryFn: ({ signal }) => api.getApiWebAdminCredits({ search, selectedUserId }, { signal }),
  })
  const grant = useMutation({
    mutationFn: ({ value }: { value: api.AiCreditGrantInput; form: HTMLFormElement }) =>
      api.postApiWebAdminCredits(value),
    onSuccess: async (_, input) => {
      input.form.reset()
      await Promise.all(
        ['admin-credits', 'balance'].map((key) => client.invalidateQueries({ queryKey: [key] })),
      )
      notify(t('Admin.Granted'))
    },
  })
  const data = query.data
  const user = data?.selectedUser
  return (
    <section className="stack spacious">
      <PageTitle
        title={t('Payments.AiCredits')}
        subtitle={t('Admin.CreditsIntro')}
        back={['/admin', t('AppSettings.Admin')]}
      >
        <a className="btn" href="/api/web/admin/captures" download>
          {t('Admin.DownloadLatest')}
        </a>
      </PageTitle>
      <form method="get" key={search} className="row wrap">
        <label className="search-field">
          <Search size={16} />
          <input
            aria-label={t('Admin.SearchUsers')}
            type="search"
            defaultValue={search}
            name="search"
            placeholder={t('Admin.SearchUsers')}
          />
        </label>
        <button className="btn primary">{t('Common.Search')}</button>
      </form>
      {!data ? (
        <Pending error={query.error} retry={query.refetch} />
      ) : (
        <>
          <div className="config-grid">
            <div className="panel stack">
              <h2>{t('Admin.Users')}</h2>
              <Table
                columns={[
                  t('Admin.User'),
                  t('Admin.Balance'),
                  t('Usage.Reserved'),
                  t('Admin.Available'),
                  t('Admin.Trial'),
                ]}
                rows={data.users.map((row) => [
                  <Link
                    key={row.userId}
                    href={'/admin/credits?' + new URLSearchParams({ search, selectedUserId: row.userId })}
                    className="text-link"
                    aria-current={row.userId === user?.userId ? 'page' : undefined}
                  >
                    {row.email}
                  </Link>,
                  row.balanceCredits,
                  row.reservedCredits,
                  row.availableCredits,
                  row.trialGrantedAt ? new Date(row.trialGrantedAt).toLocaleDateString(culture) : '–',
                ])}
              />
            </div>
            {user && (
              <form
                key={user.userId}
                className="panel stack"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (grant.isPending) return
                  const form = event.currentTarget
                  const fields = new FormData(form)
                  grant.mutate({
                    form,
                    value: {
                      userId: user.userId,
                      credits: Number(fields.get('credits')),
                      note: String(fields.get('note')).trim(),
                    },
                  })
                }}
              >
                <h2>{user.email}</h2>
                <p>{t('Admin.CreditSummary', user.availableCredits, user.reservedCredits)}</p>
                <label className="field">
                  {t('Admin.GrantCredits')}
                  <input
                    name="credits"
                    type="number"
                    min={1}
                    max={2147483647}
                    readOnly={grant.isPending}
                    required
                  />
                </label>
                <label className="field">
                  {t('Admin.GrantReason')}
                  <input name="note" maxLength={512} readOnly={grant.isPending} required />
                </label>
                <Problem error={grant.error} />
                <button className="btn primary" disabled={grant.isPending}>
                  {t('Admin.Grant')}
                </button>
              </form>
            )}
          </div>
          {user && (
            <section className="panel stack">
              <h2>{t('Admin.Transactions')}</h2>
              <Table
                columns={[
                  t('Admin.When'),
                  t('Admin.Type'),
                  t('Admin.Feature'),
                  t('Admin.Credits'),
                  t('Admin.Tokens'),
                  t('Admin.Note'),
                ]}
                rows={data.recentTransactions.map((r) => [
                  new Date(r.createdAt).toLocaleString(culture),
                  r.kind,
                  r.feature,
                  r.creditAmount,
                  r.totalTokens,
                  r.note,
                ])}
              />
            </section>
          )}
          <details className="panel stats">
            <summary>{t('Admin.Pricing')}</summary>
            <div className="stack">
              {(
                [
                  [t('Admin.TokenFeatures'), data.pricing.tokenFeatures],
                  [t('Admin.Multipliers'), data.pricing.modelMultipliers],
                  [t('Admin.Subtitles'), data.pricing.subtitles],
                ] as const
              ).map(([title, items]) => (
                <section key={title} className="stack tight">
                  <h3>{title}</h3>
                  <Table
                    columns={[t('Admin.Service'), t('Admin.Code'), t('Admin.Rate'), t('Admin.Source')]}
                    rows={items.map((i) => [i.name, i.code, i.value + ' ' + i.unit, i.source])}
                  />
                </section>
              ))}
            </div>
          </details>
        </>
      )}
    </section>
  )
}
