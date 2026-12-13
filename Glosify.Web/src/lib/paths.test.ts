import { createHmac } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
      const path = '/Account/' + action
      expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(true)
      const forwarded = await proxy(new NextRequest('https://study.invalid' + path))
      expect(forwarded.headers.get('x-middleware-next')).toBe('1')
      expect(forwarded.headers.has('location')).toBe(false)
      expect(forwarded.headers.has('content-security-policy')).toBe(false)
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

describe('Vercel sign-in forwarding', () => {
  const key = 'a'.repeat(64)
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it.each([
    '/Account/ExternalLogin',
    '/Account/ExternalLoginCallback',
    '/signin-google',
    '/signin-microsoft',
    '/login',
    '/demo',
    '/api/auth/login',
    '/api/extension-auth/sign-in',
    '/Identity/Account/LoginWith2fa',
  ])('authenticates the visitor on %s without exposing the signing key', async (path) => {
    vi.stubEnv('VERCEL', '1')
    vi.stubEnv('GLOSIFY_VISITOR_KEY', key)
    vi.spyOn(Date, 'now').mockReturnValue(1800000000000)
    expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(true)
    const request = new NextRequest('https://study.invalid' + path, {
      headers: {
        'x-vercel-forwarded-for': '2001:db8::7',
        'x-forwarded-for': '192.0.2.1, 192.0.2.2',
        'x-glosify-visitor': 'untrusted',
      },
    })
    const result = await proxy(request)
    const data = '1800000000|2001:db8::7'
    const proof = createHmac('sha256', key).update(data).digest('hex')
    expect(result.headers.get('x-middleware-request-x-glosify-visitor')).toBe(data + '|' + proof)
    expect(result.headers.has('x-glosify-visitor')).toBe(false)
    expect(JSON.stringify([...result.headers])).not.toContain(key)
  })

  it('refuses to sign untrusted or ambiguous client addresses', async () => {
    vi.stubEnv('GLOSIFY_VISITOR_KEY', key)
    for (const [platform, address] of [
      ['', '192.0.2.1'],
      ['1', ''],
      ['1', '192.0.2.1, 192.0.2.2'],
    ]) {
      vi.stubEnv('VERCEL', platform)
      const result = await proxy(
        new NextRequest('https://study.invalid/signin-google', {
          headers: { 'x-vercel-forwarded-for': address, 'x-real-ip': '192.0.2.1' },
        }),
      )
      expect(result.status).toBe(503)
    }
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
