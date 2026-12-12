import { DocumentLink } from '@/components/document-link'
import Link from '@/components/link'
import { ArrowRight, Coins, Download, Gamepad2, Mic } from 'lucide-react'
import { pageData } from '@/lib/server'
import { PageTitle } from '@/components/ui'

export default async function Page() {
  const { text, session } = await pageData()
  return (
    <div className="stack spacious">
      <PageTitle title={text['AppSettings.Admin']} />
      <Link href="/admin/credits" className="row link-panel panel">
        <Coins />
        <span className="grow">{text['Payments.AiCreditAdmin']}</span>
        <ArrowRight />
      </Link>
      <Link href="/admin/avatar" className="row link-panel panel">
        <Mic />
        <span className="grow">{text['AppSettings.AvatarUsage']}</span>
        <ArrowRight />
      </Link>
      <Link href="/admin/captures" className="row link-panel panel">
        <Download />
        <span className="grow">{text['Admin.Captures']}</span>
        <ArrowRight />
      </Link>
      {session.gameEnabled && (
        <>
          <DocumentLink href="/sso/game" className="row link-panel panel">
            <Gamepad2 />
            <span className="grow">{text['AppSettings.Game']}</span>
            <ArrowRight />
          </DocumentLink>
          <Link href="/admin/game" className="row link-panel panel">
            <Gamepad2 />
            <span className="grow">{text['AppSettings.GameUsage']}</span>
            <ArrowRight />
          </Link>
        </>
      )}
    </div>
  )
}
