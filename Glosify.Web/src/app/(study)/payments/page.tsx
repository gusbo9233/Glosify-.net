import { pageData, protect } from '@/lib/server'
import { Payments } from '@/features/account/payments'
export async function generateMetadata() {
  return { title: (await pageData()).text['Payments.GetCredits'] }
}
export default async function Page() {
  await protect('/payments')
  return <Payments />
}
