import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { legacyTarget } from './lib/legacy'
import { localizedPath } from './lib/public'
import { NextRequest, NextResponse } from 'next/server'

// Fly-Client-IP identifies the last proxy, so sign Vercel's own visitor
// address for the API's signup and credential limits. Never sign a list
// supplied by a caller or send the shared key in a request.
function forwardIdentity(request: NextRequest) {
  const key = process.env.GLOSIFY_VISITOR_KEY
  if (!key) return NextResponse.next()
  const address = request.headers.get('x-vercel-forwarded-for') ?? ''
  if (process.env.VERCEL !== '1' || key.length < 32 || !isIP(address)) {
    return new NextResponse(null, { status: 503, headers: { 'cache-control': 'no-store' } })
  }
  const data = Math.floor(Date.now() / 1000) + '|' + address
  const proof = createHmac('sha256', key).update(data).digest('hex')
  const headers = new Headers(request.headers)
  headers.set('x-glosify-visitor', data + '|' + proof)
  return NextResponse.next({ request: { headers } })
}

export async function proxy(request: NextRequest) {
  if (
    /^\/(?:login|demo|signin-google|signin-microsoft|Identity|api\/(?:auth|extension-auth)|Account\/(?:Login|Logout|Register|ExternalLogin(?:Callback)?|ForgotPassword))(?:\/|$)/.test(
      request.nextUrl.pathname,
    )
  )
    return forwardIdentity(request)

  if (request.method === 'GET' || request.method === 'HEAD') {
    const path = request.nextUrl.pathname.split('/').filter(Boolean)
    const target = legacyTarget(path, request.nextUrl.searchParams)
    if (target) return NextResponse.redirect(new URL(target, request.url))
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const development = process.env.NODE_ENV === 'development'
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "worker-src 'self'",
    "connect-src 'self'" + (development ? ' wss://localhost:3000' : ''),
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self' https://checkout.stripe.com",
  ].join('; ')
  const headers = new Headers(request.headers)
  headers.set('Content-Security-Policy', csp)
  headers.set('x-glosify-path', request.nextUrl.pathname)
  const query = new URLSearchParams(request.nextUrl.searchParams)
  query.delete('_rsc')
  headers.set('x-glosify-query', query.toString())
  // Server components cannot set a cookie. For the two progressively enhanced
  // form pages, obtain a matched token and cookie on a full document request.
  headers.delete('x-glosify-form-token')
  let cookies: string[] = []
  if (
    request.method === 'GET' &&
    !request.headers.has('rsc') &&
    /^\/(settings|languages)\/?$/.test(request.nextUrl.pathname)
  ) {
    const endpoint = new URL(
      '/api/web/session/antiforgery',
      process.env.GLOSIFY_API_ORIGIN ?? 'https://localhost:7032',
    )
    const verification = await fetch(endpoint, {
      cache: 'no-store',
      redirect: 'error',
      headers: { cookie: request.headers.get('cookie') ?? '' },
    })
    if (!verification.ok) throw new Error('Could not prepare the preference forms.')
    const { token } = await verification.json()
    headers.set('x-glosify-form-token', token)
    cookies = verification.headers.getSetCookie()
  }
  const response = NextResponse.next({ request: { headers } })
  for (const cookie of cookies) response.headers.append('Set-Cookie', cookie)
  response.headers.set('Content-Security-Policy', csp)
  response.headers.set('Cache-Control', 'private, no-store')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  const microphone = /^\/avatar\/?$/i.test(request.nextUrl.pathname) ? 'self' : ''
  response.headers.set(
    'Permissions-Policy',
    `microphone=(${microphone}), camera=(), geolocation=(), payment=(), usb=()`,
  )
  // The MVC localized landing routes persist a guest's display language.
  // Never write a study preference or change an account from a public link.
  const culture = localizedPath(request.nextUrl.pathname)
  if (
    culture &&
    request.method === 'GET' &&
    !request.headers.has('rsc') &&
    !request.cookies.has('.AspNetCore.Identity.Application') &&
    !request.cookies.has('.GlobeGlotter.Auth')
  ) {
    response.cookies.set('.AspNetCore.Culture', `c=${culture}|uic=${culture}`, {
      path: '/',
      maxAge: 31536000,
      httpOnly: true,
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
    })
  }
  return response
}

export const config = {
  matcher: [
    '/login',
    '/demo',
    '/signin-google',
    '/signin-microsoft',
    '/Account/:action(Login|Logout|Register|ExternalLogin|ExternalLoginCallback|ForgotPassword)',
    '/Identity/:path*',
    '/api/auth/:path*',
    '/api/extension-auth/:path*',
    '/((?!api/|_next/|_test/|Account/(?:Login|Logout|Register|ExternalLogin|ForgotPassword)|Identity/|Home/Error|login|demo|signin-|display-language|learning-language|extension/|sso/|Payments/Webhook|images/|js/|css/|models/|lib/|samples/|auth.css|auth.js|robots.txt|favicon.ico|sitemap.xml|healthz|readyz|deployment-version).*)',
  ],
}
