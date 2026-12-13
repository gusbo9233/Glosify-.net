import { Picker } from '@/features/languages/picker'
import { localPath } from '@/lib/paths'
import { formToken, getLanguages, pageData } from '@/lib/server'
export async function generateMetadata() {
  return { title: (await pageData()).text['Languages.ModeTitle'] }
}
export default async function Languages({ searchParams }: PageProps<'/languages'>) {
  const [{ returnUrl }, languages, proof] = await Promise.all([searchParams, getLanguages(), formToken()])
  return (
    <Picker
      languages={languages}
      proof={proof}
      returnUrl={localPath(typeof returnUrl === 'string' ? returnUrl : null)}
    />
  )
}
