import { redirect } from 'next/navigation'
import { getSession } from '@/lib/server'
import { isId } from '@/lib/paths'
import { Anki } from '@/features/anki/workspace'
export const metadata = { title: 'Anki' }

export default async function Page({ searchParams }: PageProps<'/anki'>) {
  const session = await getSession()
  const { quizId, search } = await searchParams
  if (session.userId && !session.language) redirect('/languages?returnUrl=/anki')
  return (
    <Anki
      guest={!session.userId}
      initialQuiz={typeof quizId === 'string' && isId(quizId) ? quizId : undefined}
      initialSearch={typeof search === 'string' ? search.slice(0, 200) : ''}
    />
  )
}
