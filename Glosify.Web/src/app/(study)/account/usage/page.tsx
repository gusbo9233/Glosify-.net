import { pageData, protect } from '@/lib/server'
import { Usage } from '@/features/account/usage'
export async function generateMetadata() {
  return { title: (await pageData()).text['Usage.Title'] }
}
export default async function Page() {
  await protect('/account/usage')
  return <Usage />
}
