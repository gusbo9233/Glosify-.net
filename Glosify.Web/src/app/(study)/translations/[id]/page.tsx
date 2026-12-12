import { notFound, redirect } from 'next/navigation'
import { protect } from '@/lib/server'
import { isId } from '@/lib/paths'
import { Translation } from '@/features/library/translation'

export default async function Page({ params }: PageProps<'/translations/[id]'>) {
  const { id } = await params
  if (!isId(id)) notFound()
  const session = await protect('/translations/' + id, { language: true })
  if (!session.language?.isLanguageLearning) redirect('/languages?returnUrl=/translations/' + id)
  return <Translation key={id} id={id} />
}
