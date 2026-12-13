import { Download } from 'lucide-react'
import { pageData } from '@/lib/server'
import { PageTitle } from '@/components/ui'

export default async function Page({ searchParams }: PageProps<'/admin/captures'>) {
  const { text } = await pageData()
  const { sessionId } = await searchParams
  return (
    <section className="stack spacious">
      <PageTitle
        back={['/admin', text['AppSettings.Admin']]}
        title={text['Admin.Captures']}
        subtitle={text['Admin.CapturesHelp']}
      />
      <form className="stack panel" method="get" action="/api/web/admin/captures">
        <label className="field">
          {text['Admin.SessionId']}
          <input
            name="sessionId"
            defaultValue={typeof sessionId === 'string' ? sessionId : ''}
            placeholder={text['Admin.LatestCapture']}
          />
        </label>
        <button className="btn primary">
          <Download />
          {text['Admin.DownloadJson']}
        </button>
      </form>
    </section>
  )
}
