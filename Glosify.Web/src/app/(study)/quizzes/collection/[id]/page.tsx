import { notFound } from 'next/navigation'
import { protect } from '@/lib/server'
import { isId } from '@/lib/paths'
import { QuizLibrary } from '@/features/quiz/library'

export default async function Page({ params }: PageProps<'/quizzes/collection/[id]'>) {
  const { id } = await params
  if (!isId(id)) notFound()
  await protect('/quizzes/collection/' + id, { language: true })
  return <QuizLibrary key={id} folder={id} />
}
