import type { PublicContact } from '@/api/generated/client'

export type LegalProps = { contact: PublicContact; text: Record<string, string> }
export type LegalName = 'privacy' | 'terms' | 'support'
const languages = {
  ar: () => import('./ar'),
  'en-GB': () => import('./en-GB'),
  'es-419': () => import('./es-419'),
  'fr-FR': () => import('./fr-FR'),
  'id-ID': () => import('./id-ID'),
  'ja-JP': () => import('./ja-JP'),
  'pt-BR': () => import('./pt-BR'),
  'sv-SE': () => import('./sv-SE'),
  'tr-TR': () => import('./tr-TR'),
  'uk-UA': () => import('./uk-UA'),
  'vi-VN': () => import('./vi-VN'),
  'zh-Hans': () => import('./zh-Hans'),
}

export async function legalDocument(culture: string, document: LegalName) {
  const page = await languages[culture as keyof typeof languages]()
  switch (document) {
    case 'privacy':
      return { Content: page.Privacy, title: page.privacyTitle, description: page.privacyDescription }
    case 'terms':
      return {
        Content: page.Terms,
        title: page.termsTitle,
        description: 'termsDescription' in page ? page.termsDescription : page.termsTitle,
      }
    case 'support':
      return { Content: page.Support, title: page.supportTitle, description: page.supportTitle }
  }
}
