import { isId } from './paths'
import { documents, publicCultures } from './public'

const pages: Record<string, string> = {
  home: '/',
  'home/index': '/',
  'home/terms': '/terms',
  'home/support': '/support',
  'home/privacy': '/privacy',
  'admin/aicredits': '/admin/credits',
  'admin/avatarusage': '/admin/avatar',
  'admin/gameusage': '/admin/game',
  'admin/translationcaptures': '/admin/captures',
  'account/usage': '/account/usage',
  'payments/success': '/payments/success',
  'transcripts/guide': '/transcripts/guide',
  'anki/study': '/anki/study',
  'account/login': '/login',
  'account/register': '/Account/Register',
  'account/forgotpassword': '/Account/ForgotPassword',
}

const studyPages = [
  'languages',
  'books',
  'quiz',
  'quizzes',
  'anki',
  'payments',
  'transcripts',
  'translations',
  'avatar',
  'settings',
  'admin',
]
const parameterNames = new Map(
  [
    'id',
    'quizId',
    'sessionId',
    'session_id',
    'page',
    'pageNumber',
    'stream',
    'mode',
    'search',
    'selectedUserId',
    'returnUrl',
    'practiceDirection',
    'practiceItemType',
    'wordCount',
    'wordRangeStart',
    'wordRangeEnd',
    'selectedWordIds',
  ].map((name) => [name.toLowerCase(), name]),
)

// Match MVC's case-insensitive route and parameter names before a dynamic
// Next.js segment can mistake a legacy action name for a quiz or book id.
export function legacyTarget(path: string[], input: URLSearchParams): string | undefined {
  if (!path.length) return
  const segments = path.map((s) => s.toLowerCase())
  const [area, action, idSegment] = segments
  const rest = segments.join('/')
  const params = new URLSearchParams()
  for (const [name, value] of input) {
    const key = parameterNames.get(name.toLowerCase()) ?? name
    params.append(key, value)
  }

  const id = idSegment || params.get('id') || params.get('quizId') || ''
  const culture = publicCultures.find((c) => c.toLowerCase() === area && c !== 'en-GB')
  let target = Object.hasOwn(pages, rest) ? pages[rest] : undefined
  if (culture && (segments.length === 1 || (segments.length === 2 && documents.some((d) => d === action)))) {
    target = '/' + culture + (action ? '/' + action : '')
  }
  if (
    documents.some((d) => d === area) &&
    (segments.length === 1 || (segments.length === 2 && action === 'english'))
  )
    target = '/' + rest
  if (path.length <= 2 && (!action || action === 'index') && studyPages.includes(area))
    target = area === 'quiz' ? '/quizzes' : '/' + area

  if (path.length <= 3) {
    if (area === 'anki' && action === 'collection') target = '/anki'
    if (area === 'typingquiz' && action === 'session') {
      const sid = params.get('sessionId')
      if (sid && /^\w{32}$/.test(sid)) return '/practice/typing/' + sid
    }
    const quiz = area === 'quiz' || area === 'quizzes'
    const practice =
      (quiz && (action === 'type' || action === 'flashcard')) ||
      ((area === 'typingquiz' || area === 'flashcardquiz') && (!action || action === 'index'))
    if (!id && (practice || (quiz && action === 'settings'))) target = '/quizzes'
    if (isId(id)) {
      if (quiz) {
        if (action === 'details') target = '/quizzes/' + id
        if (action === 'collection') target = '/quizzes/collection/' + id
        if (action === 'settings') target = '/quizzes/' + id + '/settings'
      }
      // A bookmark brings back the settings. Only an explicit POST starts a session.
      if (practice) {
        params.set('mode', action === 'type' || area === 'typingquiz' ? 'typing' : 'flashcards')
        target = '/quizzes/' + id + '/settings'
      }
      if (area === 'books' && action === 'read') target = '/books/' + id
      if (area === 'books' && action === 'file') target = '/api/web/books/' + id + '/file'
      const page = params.get('pageNumber')
      if (area === 'books' && action === 'page' && page && /^\d+$/.test(page))
        target = '/api/web/books/' + id + '/pages/' + page
    }
    if (
      ['transcripts', 'translations', 'books', 'quizzes'].includes(area) &&
      action &&
      isId(action) &&
      !idSegment
    )
      target = '/' + area + '/' + action
    if (area === 'quizzes' && isId(action ?? '') && idSegment === 'settings')
      target = '/quizzes/' + action + '/settings'
  }
  if (
    area === 'preview' &&
    ['quiz', 'anki', 'books', 'transcripts', 'translations'].includes(action) &&
    ['spanish', 'sample'].includes(idSegment)
  ) {
    const [, section, , , mode] = segments
    if (
      path.length === 3 ||
      (section === 'quiz' && path.length === 4 && segments[3] === 'settings') ||
      ((section === 'quiz' || section === 'anki') &&
        path.length === 5 &&
        segments[3] === 'practice' &&
        ['typing', 'flashcards'].includes(mode))
    ) {
      target =
        '/preview/' +
        section +
        '/sample' +
        segments
          .slice(3)
          .map((s) => '/' + s)
          .join('')
    }
  }
  if (target && (target !== '/' + path.join('/') || input.toString() !== params.toString()))
    return target + (params.size ? '?' + params : '')
}
