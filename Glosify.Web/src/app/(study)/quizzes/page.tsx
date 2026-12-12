import { redirect } from 'next/navigation'
import { pageData } from '@/lib/server'
import { QuizLibrary } from '@/features/quiz/library'

export async function generateMetadata() {
  return { title: (await pageData()).text['Nav.Quizzes'] }
}
export default async function Page() {
  const { session } = await pageData()
  if (session.userId && !session.language) redirect('/languages?returnUrl=/quizzes')
  return <QuizLibrary guest={!session.userId} />
}
