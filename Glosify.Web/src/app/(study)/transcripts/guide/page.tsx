import Link from '@/components/link'
import { ExternalLink } from 'lucide-react'
import { pageData } from '@/lib/server'
import { extension } from '@/features/library/extension'

export async function generateMetadata() {
  const { text } = await pageData()
  return { title: text['Transcripts.Guide.Title'], description: text['Transcripts.Guide.Intro'] }
}

export default async function Guide() {
  const { text } = await pageData()
  const t = (key: string) => text['Transcripts.Guide.' + key]
  return (
    <article className="legal panel">
      <div className="legal-document">
        <header>
          <h1>{t('Title')}</h1>
          <p>{t('Intro')}</p>
        </header>
        <div className="row wrap">
          <a className="text-link" href={extension}>
            {t('Install')}
            <ExternalLink size={16} />
          </a>
          <Link href="/transcripts">{t('Back')}</Link>
        </div>
        {['Setup', 'Choose', 'Save', 'Start', 'Library', 'Credits', 'Privacy', 'Trouble'].map((key) => (
          <section key={key}>
            <h2>{t(key + 'Title')}</h2>
            <p>{t(key)}</p>
            {key === 'Choose' && (
              <ul>
                {['Original', 'Scribe', 'Enhanced'].map((mode) => (
                  <li key={mode}>{t(mode)}</li>
                ))}
              </ul>
            )}
            {key === 'Trouble' && (
              <>
                <p>{t('Missing')}</p>
                <p>{t('Accuracy')}</p>
              </>
            )}
          </section>
        ))}
      </div>
    </article>
  )
}
