import { describe, expect, it } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { NextRequest } from 'next/server'
import { config, proxy } from '@/proxy'
import sitemap from '@/app/sitemap'
import { legacyTarget } from './legacy'
import { localPath, personalPath, publicPath } from './paths'
import { documents, localizedPath, publicCultures } from './public'

const id = '216477fa-ab1b-409c-aabb-d24115c2bd43'
const session = '8f789cad766449dabc3fdd321a0ed270'
function redirect(url: string) {
  const current = new URL(url, 'https://study.invalid')
  return legacyTarget(current.pathname.split('/').filter(Boolean), current.searchParams)
}

describe('MVC bookmarks', () => {
  it('routes account usage through the proxy while leaving Identity actions to ASP.NET', async () => {
    const url = 'https://study.invalid/Account/Usage'
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(true)
    const result = await proxy(new NextRequest(url))
    expect(result.headers.get('location')).toBe('https://study.invalid/account/usage')
    for (const action of [
      'Login',
      'Logout',
      'Register',
      'ExternalLogin',
      'ExternalLoginCallback',
      'ForgotPassword',
    ]) {
      expect(unstable_doesMiddlewareMatch({ config, url: '/Account/' + action })).toBe(false)
    }
  })

  it.each([
    ['/Quizzes', '/quizzes'],
    ['/home/Privacy', '/privacy'],
    ['/Admin/AiCredits?SelectedUserId=abc', '/admin/credits?selectedUserId=abc'],
    ['/Admin/TranslationCaptures', '/admin/captures'],
    ['/Account/Usage', '/account/usage'],
    ['/Quizzes/Details/' + id, '/quizzes/' + id],
    ['/quizzes/details?id=' + id, '/quizzes/' + id + '?id=' + id],
    [
      '/Quizzes/Settings/' + id + '?PracticeDirection=target-to-source',
      '/quizzes/' + id + '/settings?practiceDirection=target-to-source',
    ],
    ['/Quizzes/Settings', '/quizzes'],
    ['/Quiz/Collection/' + id, '/quizzes/collection/' + id],
    ['/Quiz/Type/' + id + '?WordCount=7', '/quizzes/' + id + '/settings?wordCount=7&mode=typing'],
    [
      '/FlashcardQuiz/Index/' + id + '?SelectedWordIds=x%2Cy',
      '/quizzes/' + id + '/settings?selectedWordIds=x%2Cy&mode=flashcards',
    ],
    ['/TypingQuiz/Session?SessionId=' + session, '/practice/typing/' + session],
    ['/Anki/Collection/' + id, '/anki'],
    ['/Anki/Index?QuizId=' + id + '&Search=cat', '/anki?quizId=' + id + '&search=cat'],
    ['/books/read?id=' + id, '/books/' + id + '?id=' + id],
    ['/Books/File/' + id, '/api/web/books/' + id + '/file'],
    ['/Books/Page/' + id + '?PageNumber=3', '/api/web/books/' + id + '/pages/3?pageNumber=3'],
    ['/Transcripts/' + id + '?Page=2&Stream=source', '/transcripts/' + id + '?page=2&stream=source'],
    ['/Translations/' + id, '/translations/' + id],
    ['/Payments/Success?session_id=test', '/payments/success?session_id=test'],
    ['/sv-se/Privacy', '/sv-SE/privacy'],
    ['/Languages?ReturnUrl=%2Fquizzes', '/languages?returnUrl=%2Fquizzes'],
    ['/preview/quiz/spanish/settings', '/preview/quiz/sample/settings'],
    ['/Preview/Anki/Spanish/Practice/Typing', '/preview/anki/sample/practice/typing'],
    ['/preview/books/spanish', '/preview/books/sample'],
    ['/preview/transcripts/spanish?stream=source', '/preview/transcripts/sample?stream=source'],
    ['/preview/translations/spanish', '/preview/translations/sample'],
  ])('keeps %s accessible without a redirect loop', (source, destination) => {
    expect(redirect(source)).toBe(destination)
    expect(redirect(destination)).toBeUndefined()
  })
  it.each([
    '/',
    '/en-GB',
    '/xx',
    '/quizzes/details/invalid',
    '/preview/unknown/spanish',
    '/preview/quiz/spanish/delete',
    '/preview/books/spanish/settings',
    '/preview/anki/spanish/practice/invented',
    '/api/web/quizzes',
    '/Account/Logout',
    '/quizzes/delete/' + id,
    '/TypingQuiz/Session?sessionId=bad',
  ])('leaves %s to its own route', (path) => {
    expect(redirect(path)).toBeUndefined()
  })
})

describe('return addresses', () => {
  it.each([
    undefined,
    null,
    '',
    'https://outside.invalid',
    '//outside.invalid',
    '/\\outside.invalid',
    '/a/..//outside.invalid',
    '/bad\npath',
    '/tab\tpath',
  ])('rejects %s', (path) => {
    expect(localPath(path, '/settings')).toBe('/settings')
  })
  it('keeps a safe path, search and fragment', () => {
    expect(localPath('/transcripts/' + id + '?page=2#words')).toBe('/transcripts/' + id + '?page=2#words')
  })
  it('maps a sample back to its own library on login', () => {
    expect(personalPath('/preview/quiz/sample/settings')).toBe('/quizzes')
    expect(personalPath('/preview/anki/spanish')).toBe('/anki')
    expect(personalPath('/preview/books/sample')).toBe('/books')
    expect(personalPath('/account/usage')).toBe('/account/usage')
  })
})

describe('public routes', () => {
  it('exposes exactly one canonical address per page and locale', () => {
    const urls = sitemap().map((record) => new URL(record.url).pathname)
    expect(publicCultures).toHaveLength(12)
    expect(new Set(urls).size).toBe(48)
    for (const culture of publicCultures) {
      for (const doc of ['', ...documents]) {
        const path = publicPath(culture, doc)
        expect(urls).toContain(path)
        expect(redirect(path)).toBeUndefined()
        expect(localizedPath(path)).toBe(culture === 'en-GB' ? undefined : culture)
      }
    }
  })
  it.each(['/sv-SE/quizzes', '/xx/privacy', '/sv-SE/terms/extra', '/en-GB/support'])(
    'leaves preferences alone at %s',
    (path) => {
      expect(localizedPath(path)).toBeUndefined()
    },
  )
})
