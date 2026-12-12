'use client'
import { useApp } from '@/hooks/use-app'
export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = useApp()
  return (
    <section className="panel stack">
      <h1>{t('Error.GenericTitle')}</h1>
      <p>{t('Error.GenericMessage')}</p>
      <button className="btn" onClick={reset}>
        {t('Client.TryAgain')}
      </button>
    </section>
  )
}
