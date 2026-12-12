'use client'
import { useState } from 'react'
import Link from '@/components/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { getApiWebAccountUsage, postApiWebAccountUsageClearPracticeHistory } from '@/api/generated/client'
import { Confirm, PageTitle, Pending } from '@/components/ui'
import { useApp, useCoach } from '@/hooks/use-app'

export function Usage() {
  const { culture, t, notify } = useApp()
  const query = useQuery({ queryKey: ['usage'], queryFn: ({ signal }) => getApiWebAccountUsage({ signal }) })
  const client = useQueryClient()
  const assistant = useCoach((s) => s.show)
  const [confirm, show] = useState(false)
  const clear = useMutation({
    mutationFn: () => postApiWebAccountUsageClearPracticeHistory(),
    onSuccess: async () => {
      await Promise.all(['usage', 'anki-study'].map((key) => client.invalidateQueries({ queryKey: [key] })))
      show(false)
      notify(t('Usage.HistoryDeleted'))
    },
  })
  return (
    <section className="stack spacious">
      <PageTitle
        title={t('Usage.Title')}
        subtitle={t('Usage.Help')}
        back={['/settings', t('AppSettings.Title')]}
      />
      {query.data ? (
        <div className="panel data-wrap">
          <table className="data">
            <thead>
              <tr>
                {['Resource', 'Used', 'Reserved', 'Maximum'].map((k) => (
                  <th key={k}>{t('Usage.' + k)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {query.data.map((row) => {
                const bytes = row.resource.endsWith('_bytes')
                const format = (value: string | number) =>
                  bytes
                    ? (Number(value) / 1048576).toLocaleString(culture, { maximumFractionDigits: 2 }) + ' MiB'
                    : Number(value).toLocaleString(culture)
                return (
                  <tr key={row.resource}>
                    <th>
                      {t('Usage.Resource.' + row.resource)}
                      {Number(row.maximum) > 0 && (
                        <progress
                          value={Number(row.current) + Number(row.reserved)}
                          max={row.maximum}
                          aria-label={t('Usage.Resource.' + row.resource)}
                        />
                      )}
                    </th>
                    <td>{format(row.current)}</td>
                    <td>{format(row.reserved)}</td>
                    <td>{format(row.maximum)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Pending error={query.error} retry={query.refetch} />
      )}
      <nav className="row wrap">
        {['Books', 'Quizzes', 'Anki', 'Transcripts', 'Translations'].map((key) => (
          <Link className="text-link" key={key} href={'/' + key.toLowerCase()}>
            {key === 'Anki' ? key : t('Nav.' + key)}
          </Link>
        ))}
        <button className="text-link" onClick={() => assistant()}>
          {t('Assistant.Title')}
        </button>
      </nav>
      <div className="panel stack">
        <p>{t('Usage.HistoryHelp')}</p>
        <button className="btn" onClick={() => show(true)}>
          <Trash2 />
          {t('Usage.DeleteHistory')}
        </button>
      </div>
      {confirm && (
        <Confirm
          title={t('Usage.DeleteHistory')}
          description={t('Usage.HistoryHelp')}
          onCancel={() => show(false)}
          onConfirm={() => clear.mutate()}
          pending={clear.isPending}
          error={clear.error}
        />
      )}
    </section>
  )
}
