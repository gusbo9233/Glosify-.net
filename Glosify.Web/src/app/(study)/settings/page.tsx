import { formToken, pageData } from '@/lib/server'
import { Settings } from '@/features/account/settings'

export async function generateMetadata() {
  return { title: (await pageData()).text['AppSettings.Title'] }
}
export default async function Page() {
  return <Settings proof={await formToken()} />
}
