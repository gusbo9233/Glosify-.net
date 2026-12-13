'use client'
import { useEffect } from 'react'
import Link from '@/components/link'
import { CheckCircle2, Coins, Hourglass, LockKeyhole } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api/generated/client'
import { useApp } from '@/hooks/use-app'
import { PageTitle, Problem, Pending } from '@/components/ui'

export function checkoutUrl(value: string) {
  try {
    const url = new URL(value)
    if (
      url.protocol === 'https:' &&
      url.origin === 'https://checkout.stripe.com' &&
      !url.username &&
      !url.password
    )
      return url.href
  } catch {
    // A malformed checkout link must not navigate away from the trusted app.
  }
  return null
}

export function Payments() {
  const { t, culture } = useApp()
  const catalog = useQuery({
    queryKey: ['payments'],
    queryFn: ({ signal }) => api.getApiWebPayments({ signal }),
  })
  const checkout = useMutation({
    mutationFn: async (packageKey: string) => {
      const link = await api.postApiWebPaymentsCheckout({ packageKey })
      const destination = checkoutUrl(link.url)
      if (!destination) throw new Error(t('Payments.InvalidLink'))
      location.assign(destination)
    },
  })
  if (!catalog.data) return <Pending error={catalog.error} retry={catalog.refetch} />
  return (
    <section className="stack spacious">
      <PageTitle
        title={t('Payments.GetCredits')}
        subtitle={t('Payments.Intro')}
        back={['/settings', t('AppSettings.Title')]}
      />
      <Problem error={checkout.error} />
      {catalog.data.isEnabled && catalog.data.packages.length ? (
        <>
          <div className="folder-grid">
            {catalog.data.packages.map((pack) => (
              <article key={pack.key} className="panel stack">
                <span className="tile-icon">
                  <Coins />
                </span>
                <h2>{pack.displayName}</h2>
                <p>{t('Payments.CreditCount', Number(pack.credits).toLocaleString(culture))}</p>
                <strong>{pack.displayPrice}</strong>
                <button
                  className="btn primary"
                  disabled={checkout.isPending || checkout.isSuccess}
                  onClick={() => checkout.mutate(pack.key)}
                >
                  <LockKeyhole />
                  {t('Payments.ContinueCheckout')}
                </button>
              </article>
            ))}
          </div>
          <small className="muted">
            {t('Payments.StripeNotice')} {t('Payments.RoundedBalance')}
          </small>
        </>
      ) : (
        <div className="panel empty">
          <h2>{t('Payments.NotAvailable')}</h2>
          <p>{t('Payments.NotConnected')}</p>
        </div>
      )}
    </section>
  )
}

export function Confirmation({ id }: { id: string }) {
  const { t, session } = useApp()
  const client = useQueryClient()
  const result = useQuery({
    queryKey: ['payment', id],
    enabled: !!id && session.paymentsEnabled,
    queryFn: ({ signal }) => api.getApiWebPaymentsSuccess({ session_id: id }, { signal }),
    staleTime: Infinity,
  })
  const paid = result.data?.isPaid
  useEffect(() => {
    if (paid) {
      void client.invalidateQueries({ queryKey: ['balance'] })
      void client.invalidateQueries({ queryKey: ['usage'] })
    }
  }, [paid, client])
  if (result.isLoading) return <Pending />
  return (
    <section className="panel empty">
      {paid ? <CheckCircle2 size={42} className="success-text" /> : <Hourglass size={38} />}
      <h1>{t(paid ? 'Payments.Confirmed' : 'Payments.Processing')}</h1>
      <p>{t(paid ? 'Payments.CreditsReady' : 'Payments.AwaitingOrFailed')}</p>
      <Problem error={result.error} />
      {id && session.paymentsEnabled && !paid && (
        <button className="btn" disabled={result.isFetching} onClick={() => result.refetch()}>
          {t('Client.TryAgain')}
        </button>
      )}
      <Link href="/" className="btn primary">
        {t('Payments.Back')}
      </Link>
    </section>
  )
}
