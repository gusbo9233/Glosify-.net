import { notFound } from 'next/navigation'
import { protect } from '@/lib/server'
import { isMode, isSessionId } from '@/features/quiz/session'
import { Practice } from '@/features/quiz/practice'

export default async function Page({ params }: PageProps<'/practice/[mode]/[id]'>) {
  const { mode, id } = await params
  if (!isMode(mode) || !isSessionId(id)) notFound()
  await protect('/practice/' + mode + '/' + id)
  return <Practice key={id} mode={mode} id={id} />
}
