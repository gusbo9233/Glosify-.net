import { notFound } from 'next/navigation'
import { protect } from '@/lib/server'
import { isId } from '@/lib/paths'
import { Book } from '@/features/books/reader'

export default async function Page({ params, searchParams }: PageProps<'/books/[id]'>) {
  const { id } = await params
  if (!isId(id)) notFound()
  const query = await searchParams
  const quizId = typeof query.quizId === 'string' && isId(query.quizId) ? query.quizId : undefined
  await protect('/books/' + id + (quizId ? '?quizId=' + quizId : ''))
  return <Book key={id} id={id} quizId={quizId} />
}
