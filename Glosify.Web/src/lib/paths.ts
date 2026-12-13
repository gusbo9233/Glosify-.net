export function localPath(value: string | null | undefined, fallback = '/') {
  if (!value || !/^\/(?![\\/])/.test(value) || /[\r\n\t]/.test(value)) return fallback
  try {
    const url = new URL(value, 'https://local.invalid')
    if (url.origin !== 'https://local.invalid' || url.pathname.startsWith('//')) return fallback
    return url.pathname + url.search + url.hash
  } catch {
    return fallback
  }
}

export const guestLibrary: Record<string, string> = {
  quiz: '/quizzes',
  anki: '/anki',
  books: '/books',
  transcripts: '/transcripts',
  translations: '/translations',
}
export function personalPath(path: string) {
  const [, prefix, section] = path.split('/')
  return prefix === 'preview' ? (guestLibrary[section] ?? '/') : path
}
export function publicPath(culture: string, document = '') {
  return culture === 'en-GB'
    ? document
      ? '/' + document + '/english'
      : '/'
    : '/' + culture + (document ? '/' + document : '')
}
export const isId = (value: string) => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
