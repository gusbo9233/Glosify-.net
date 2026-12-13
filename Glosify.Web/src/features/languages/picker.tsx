'use client'
import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Check, Search, Shapes } from 'lucide-react'
import { putApiWebLanguages, deleteApiWebLanguages, type LanguageOption } from '@/api/generated/client'
import { PageTitle, Problem } from '@/components/ui'
import { useApp } from '@/hooks/use-app'

const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim()

export function Picker({
  returnUrl,
  languages,
  proof,
}: {
  returnUrl: string
  languages: LanguageOption[]
  proof: string
}) {
  const { t, session, languageName } = useApp()
  const [filter, setFilter] = useState('')
  const grid = useRef<HTMLFormElement>(null)
  const select = useMutation({
    mutationFn: async (language: string) => {
      if (language) await putApiWebLanguages({ language })
      else await deleteApiWebLanguages()
    },
    onSuccess: (_, code) => window.location.assign(code ? returnUrl : '/'),
  })
  const list = languages.filter((item) =>
    [languageName(item.name), item.name, item.code, item.nativeName, item.locale, ...item.aliases].some(
      (value) => normalize(value).includes(normalize(filter)),
    ),
  )
  return (
    <section className="stack spacious">
      <PageTitle title={t('Languages.ModeTitle')} subtitle={t('Languages.ModeTagline')}>
        {session.language && (
          <button disabled={select.isPending} className="btn" onClick={() => select.mutate('')}>
            {t('Settings.ClearSelection')}
          </button>
        )}
      </PageTitle>
      <div className="row spread wrap">
        <label className="search-field">
          <Search size={18} />
          <input
            type="search"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'Enter') {
                e.preventDefault()
                const first = grid.current?.querySelector<HTMLButtonElement>('.language-card')
                if (e.key === 'Enter' && list.length === 1) first?.click()
                else first?.focus()
              }
            }}
            autoComplete="off"
            value={filter}
            aria-label={t('Languages.ModeFind')}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={t('Languages.ModeSearchPlaceholder')}
          />
        </label>
        <span className="muted" role="status">
          {list && t(list.length === 1 ? 'Languages.ModeCountOne' : 'Languages.ModeCount', list.length)}
        </span>
      </div>
      <Problem error={select.error} />
      {list.length ? (
        <form
          className="language-grid"
          ref={grid}
          action="/learning-language"
          method="post"
          onSubmit={(event) => {
            event.preventDefault()
            const button = event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null
            if (button instanceof HTMLButtonElement && !select.isPending) select.mutate(button.value)
          }}
        >
          <input type="hidden" name="__RequestVerificationToken" defaultValue={proof} />
          <input type="hidden" name="returnUrl" value={returnUrl} />
          {list.map((item) => (
            <button
              key={item.code}
              className="language-card row"
              aria-label={languageName(item.name)}
              aria-pressed={session.language?.code === item.code}
              disabled={select.isPending}
              name="language"
              value={item.code}
            >
              <span className="flag">{item.flag || <Shapes />}</span>
              <span>
                <strong>{languageName(item.name)}</strong>
                <small className="muted" lang={item.locale} dir="auto">
                  {item.nativeName}
                </small>
              </span>
              {session.language?.code === item.code && <Check size={18} />}
            </button>
          ))}
        </form>
      ) : (
        <div className="empty panel">
          <h2>{t('Languages.ModeNone')}</h2>
          <p>{t('Languages.ModeNoneHelp')}</p>
        </div>
      )}
    </section>
  )
}
