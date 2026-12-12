import type { NextConfig } from 'next'

const api = new URL(process.env.GLOSIFY_API_ORIGIN || 'https://localhost:7032').origin
// Reserve protocol and asset paths for ASP.NET. Keep page routes in the App Router.
const backend = [
  '/api/:path*',
  '/login',
  '/demo',
  '/signin-google',
  '/signin-microsoft',
  '/Account/:action(Login|Logout|Register|ExternalLogin|ExternalLoginCallback|ForgotPassword)',
  '/Identity/:path*',
  '/Home/Error',
  '/display-language',
  '/learning-language',
  '/extension/connect',
  '/sso/game',
  '/Payments/Webhook',
  '/images/:path*',
  '/models/:path*',
  '/lib/:path*',
  '/samples/:path*',
  '/auth.css',
  '/auth.js',
  '/favicon.ico',
  '/_test/browser-handshake',
  '/healthz',
  '/readyz',
  '/deployment-version',
]

const config: NextConfig = {
  turbopack: { root: process.cwd() },
  agentRules: false,
  poweredByHeader: false,
  devIndicators: false,
  experimental: { agentUpgrade: false, proxyClientMaxBodySize: '27mb', proxyTimeout: 180000 },
  async headers() {
    // Only the isolated mesh decoder needs WebAssembly.
    return [
      {
        source: '/js/avatar/meshopt.worker.js',
        headers: [
          {
            key: 'Content-Security-Policy',
            value:
              "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'none'; worker-src 'none'; frame-ancestors 'none'; base-uri 'none'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
    ]
  },
  async rewrites() {
    return {
      beforeFiles: backend.map((source) => ({
        source,
        destination: api + source.replace(/:action\([^)]+\)/, ':action'),
      })),
    }
  },
}
export default config
