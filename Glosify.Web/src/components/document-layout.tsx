import { cookies } from 'next/headers'
import { GeistSans } from 'geist/font/sans'
import type { Metadata } from 'next'
import { pageData } from '@/lib/server'
import { Providers } from '@/components/providers'
import '@/styles/app.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.GLOSIFY_WEB_ORIGIN ?? 'https://localhost:3000'),
  title: { default: 'GlobeGlotter', template: '%s · GlobeGlotter' },
  icons: {
    icon: [
      { url: '/images/favicon-32x32.png', sizes: '32x32' },
      { url: '/images/favicon-16x16.png', sizes: '16x16' },
    ],
    shortcut: '/favicon.ico',
  },
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  const data = await pageData()
  const dark = (await cookies()).get('gg-theme')?.value === 'dark'
  return (
    <html
      lang={data.culture}
      dir={data.culture === 'ar' ? 'rtl' : 'ltr'}
      className={GeistSans.variable}
      data-theme={dark ? 'dark' : 'light'}
    >
      <body data-speech-user={data.session.userId ?? undefined}>
        <Providers
          key={[data.session.userId, data.session.language?.code, data.culture].join(':')}
          {...data}
          initialDark={dark}
        >
          {children}
        </Providers>
      </body>
    </html>
  )
}
