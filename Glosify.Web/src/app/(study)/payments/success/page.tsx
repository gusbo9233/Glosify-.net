import { pageData, protect } from '@/lib/server'
import { Confirmation } from '@/features/account/payments'
export async function generateMetadata() {
  return { title: (await pageData()).text['Payments.Status'] }
}
export default async function Page({ searchParams }: PageProps<'/payments/success'>) {
  const { session_id } = await searchParams
  const id = typeof session_id === 'string' ? session_id : ''
  await protect('/payments/success?session_id=' + encodeURIComponent(id))
  return <Confirmation id={id} />
}
