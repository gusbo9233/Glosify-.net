import { notFound, redirect } from 'next/navigation'
import { protect } from '@/lib/server'
import { isId } from '@/lib/paths'
import { Transcript } from '@/features/library/transcript'

export default async function Page({ params }: PageProps<'/transcripts/[id]'>) {
  const { id } = await params
  if (!isId(id)) notFound()
  const session = await protect('/transcripts/' + id, { language: true })
  if (!session.language?.isLanguageLearning) redirect('/languages?returnUrl=/transcripts/' + id)
  return <Transcript key={id} id={id} />
}
