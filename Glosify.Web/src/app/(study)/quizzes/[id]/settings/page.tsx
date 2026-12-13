import { notFound } from 'next/navigation'
import { isId } from '@/lib/paths'
import { protect } from '@/lib/server'
import { QuizSettings } from '@/features/quiz/settings'

export default async function Page({ params }: PageProps<'/quizzes/[id]/settings'>) {
  const { id } = await params
  if (!isId(id)) notFound()
  await protect('/quizzes/' + id + '/settings', { language: true })
  return <QuizSettings id={id} key={id} />
}
