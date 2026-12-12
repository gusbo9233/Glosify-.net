import { redirect } from 'next/navigation'
import { pageData } from '@/lib/server'
import { SavedLibrary } from '@/features/library/list'

export async function generateMetadata() {
  return { title: (await pageData()).text['Transcripts.Title'] }
}
export default async function Page() {
  const { session } = await pageData()
  if (session.userId && !session.language?.isLanguageLearning) redirect('/languages?returnUrl=/transcripts')
  return <SavedLibrary section="transcripts" guest={!session.userId} />
}
