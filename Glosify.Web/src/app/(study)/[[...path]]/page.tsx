import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { pageData } from '@/lib/server'
import { publicPath } from '@/lib/paths'
import { documents, publicCultures } from '@/lib/public'
import { legalDocument } from '@/features/legal/document'
import { Home } from '@/features/home/home'

type Props = PageProps<'/[[...path]]'>
function lookup(path: string[]) {
  if (!path.length) return ''
  const localized = publicCultures.some((c) => c === path[0] && c !== 'en-GB')
  if (path.length === 1 && localized) return ''
  if (path.length > 2) return
  if (localized) return documents.find((key) => key === path[1])
  if (path.length === 1 || path[1] === 'english') return documents.find((key) => key === path[0])
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { culture, text } = await pageData()
  const name = lookup((await params).path ?? [])
  if (name === undefined) return { robots: { index: false } }
  const doc = name ? await legalDocument(culture, name) : undefined
  const title = doc?.title ?? text['Home.TitleAnonymous']
  const description = doc?.description ?? text['Layout.MetaDescription']
  const canonical = publicPath(culture, name)
  return {
    title,
    description,
    alternates: {
      canonical,
      languages: {
        ...Object.fromEntries(publicCultures.map((code) => [code, publicPath(code, name)])),
        'x-default': publicPath('en-GB', name),
      },
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'website',
      siteName: 'GlobeGlotter',
      locale: culture,
    },
  }
}
export default async function Landing({ params }: Props) {
  const { path = [] } = await params
  const name = lookup(path)
  if (name === undefined) notFound()
  if (!name) return <Home />
  const { session, culture, text } = await pageData()
  const { Content } = await legalDocument(culture, name)
  const { controllerName, contactEmail } = session.contact
  return (
    <section className="legal panel">
      {(!controllerName || !contactEmail) && <p className="notice">{text['Legal.LocalPreview']}</p>}
      <Content
        text={text}
        contact={{ ...session.contact, controllerName: controllerName || 'GlobeGlotter' }}
      />
    </section>
  )
}
