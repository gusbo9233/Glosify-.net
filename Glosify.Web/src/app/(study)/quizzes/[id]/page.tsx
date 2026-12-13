import { notFound } from 'next/navigation'
import { isId } from '@/lib/paths'
import { protect } from '@/lib/server'
import { QuizDetail } from '@/features/quiz/detail'

export default async function Page({ params }: PageProps<'/quizzes/[id]'>) {
  const { id } = await params
  if (!isId(id)) notFound()
  await protect('/quizzes/' + id, { language: true })
  return <QuizDetail id={id} key={id} />
}
