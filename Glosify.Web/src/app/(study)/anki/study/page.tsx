import { protect } from '@/lib/server'
import { Study } from '@/features/anki/study'
export const metadata = { title: 'Anki' }
export default async function Page() {
  await protect('/anki/study', { language: true })
  return <Study focus />
}
