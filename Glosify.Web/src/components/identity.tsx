'use client'
import { useState, type FormEvent, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { Languages, LogOut } from 'lucide-react'
import { token } from '@/api/request'
import { useApp } from '@/hooks/use-app'
import { publicPath } from '@/lib/paths'
import { Problem } from './ui'

function IdentityForm({ action, children, proof }: { action: string; children: ReactNode; proof?: string }) {
  const [error, setError] = useState<unknown>()
  const [pending, setPending] = useState(false)
  const { session } = useApp()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    const form = event.currentTarget
    try {
      const input = form.querySelector<HTMLInputElement>('[name=__RequestVerificationToken]')!
      input.value = await token()
      if (action === '/display-language') {
        const culture = new FormData(form).get('culture') as string
        const parts = location.pathname.split('/').filter(Boolean)
        if (session.cultures.some((c) => c.name === parts[0])) parts.shift()
        const isPublic = parts.length === 0 || ['privacy', 'support', 'terms'].includes(parts[0])
        form.querySelector<HTMLInputElement>('[name=returnUrl]')!.value = isPublic
          ? publicPath(culture, parts[0])
          : location.pathname + location.search
      }
      form.submit()
    } catch (error) {
      setError(error)
      setPending(false)
    }
  }
  return (
    <form action={action} method="post" onSubmit={submit} aria-busy={pending}>
      <input type="hidden" name="__RequestVerificationToken" defaultValue={proof} />
      {children}
      <Problem error={error} />
    </form>
  )
}

export function DisplayLanguage({ full = false, proof }: { full?: boolean; proof?: string }) {
  const { t, culture, session } = useApp()
  const path = usePathname()
  return (
    <IdentityForm action="/display-language" proof={proof}>
      <input type="hidden" name="returnUrl" defaultValue={path} />
      <label className={full ? 'field' : 'locale-control'} title={t('DisplayLanguage.Label')}>
        {full ? <span>{t('DisplayLanguage.Label')}</span> : <Languages size={18} />}
        <select
          aria-label={t('DisplayLanguage.Label')}
          name="culture"
          defaultValue={culture}
          onChange={(event) => event.target.form?.requestSubmit()}
        >
          {session.cultures.map((c) => (
            <option key={c.name} value={c.name} lang={c.name}>
              {c.nativeName}
            </option>
          ))}
        </select>
      </label>
      {full && (
        <noscript>
          <button className="btn primary" type="submit">
            {t('DisplayLanguage.Submit')}
          </button>
        </noscript>
      )}
    </IdentityForm>
  )
}

export function SignOut({ proof }: { proof?: string }) {
  const { t } = useApp()
  return (
    <IdentityForm action="/Account/Logout" proof={proof}>
      <button className="btn">
        <LogOut />
        {t('Common.LogOut')}
      </button>
    </IdentityForm>
  )
}
