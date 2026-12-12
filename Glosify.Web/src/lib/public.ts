export const publicCultures = [
  'en-GB',
  'sv-SE',
  'es-419',
  'pt-BR',
  'fr-FR',
  'ja-JP',
  'zh-Hans',
  'uk-UA',
  'tr-TR',
  'id-ID',
  'vi-VN',
  'ar',
] as const
export const documents = ['privacy', 'terms', 'support'] as const
export const webOrigin = process.env.GLOSIFY_WEB_ORIGIN ?? 'https://localhost:3000'
export function localizedPath(path: string) {
  const [, locale, document, ...other] = path.split('/')
  if (other.length || (document && !documents.some((d) => d === document))) return
  return publicCultures.find((c) => c === locale && c !== 'en-GB')
}
