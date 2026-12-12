import { protect } from '@/lib/server'
import { headers } from 'next/headers'
import { localPath } from '@/lib/paths'

export const metadata = { title: 'Admin', robots: { index: false } }
export default async function Layout({ children }: { children: React.ReactNode }) {
  await protect(localPath((await headers()).get('x-glosify-path'), '/admin'), { admin: true })
  return children
}
