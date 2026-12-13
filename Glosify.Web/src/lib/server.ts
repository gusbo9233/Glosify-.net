import 'server-only'
import { cache } from 'react'
import { languageLabels } from './language-labels'
import { headers } from 'next/headers'
import { redirect, notFound } from 'next/navigation'
import type { BrowserSession, LanguageOption } from '@/api/generated/client'

const origin = new URL(process.env.GLOSIFY_API_ORIGIN ?? 'https://localhost:7032').origin

// Forward credentials only to the configured API. Personal responses must never
// enter a shared Next.js cache or follow a redirect to an identity provider.
async function load<T>(path: string, cookie = ''): Promise<T> {
  const response = await fetch(origin + '/api/web/' + path, {
    headers: { cookie, Accept: 'application/json' },
    cache: 'no-store',
    redirect: 'error',
  })
  if (!response.ok) throw new Error(`The API could not load ${path} (${response.status}).`)
  return response.json()
}

export const getLanguages = cache(() => load<LanguageOption[]>('languages'))
export const formToken = async () => (await headers()).get('x-glosify-form-token') ?? ''

export const getSession = cache(async () =>
  load<BrowserSession>('session', (await headers()).get('cookie') ?? ''),
)
export const dictionary = cache(async (culture: string) =>
  load<Record<string, string>>('text/' + encodeURIComponent(culture)),
)

export const pageData = cache(async () => {
  const session = await getSession()
  const path = (await headers()).get('x-glosify-path') ?? '/'
  const culture =
    session.cultures.find((c) => c.name.toLowerCase() === path.split('/')[1].toLowerCase())?.name ??
    (/^\/(privacy|terms|support)\/english\/?$/i.test(path) ? 'en-GB' : session.culture)
  const [text, languages] = await Promise.all([
    dictionary(culture),
    culture === 'en-GB' ? [] : getLanguages(),
  ])
  return { session, culture, text: { ...text, ...languageLabels(culture, languages) } }
})

export async function protect(path: string, options: { admin?: boolean; language?: boolean } = {}) {
  const session = await getSession()
  const request = await headers()
  const query = request.get('x-glosify-query')
  if (query && request.get('x-glosify-path') === path) path += '?' + query
  if (!session.userId) redirect('/login?returnUrl=' + encodeURIComponent(path))
  if (options.admin && !session.isAdmin) notFound()
  if (options.language && !session.language) redirect('/languages?returnUrl=' + encodeURIComponent(path))
  return session
}
