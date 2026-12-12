import { notFound } from 'next/navigation'
import { protect } from '@/lib/server'
import { Speaking } from '@/features/avatar/speaking'

export const metadata = { title: 'Speaking', robots: { index: false } }
export default async function Page() {
  const session = await protect('/avatar')
  if (!session.avatarEnabled) notFound()
  return <Speaking />
}
