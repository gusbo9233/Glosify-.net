'use client'
import { useApp } from '@/hooks/use-app'
import Link from '@/components/link'
export default function NotFound() {
  const { t } = useApp()
  return (
    <section className="panel stack">
      <h1>{t('Error.NotFound')}</h1>
      <Link className="btn" href="/">
        {t('Nav.Home')}
      </Link>
    </section>
  )
}
