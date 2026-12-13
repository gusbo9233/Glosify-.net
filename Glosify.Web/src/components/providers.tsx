'use client'
import { useEffect, useState, useCallback, useRef, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { usePathname } from 'next/navigation'
import { Check, LogIn } from 'lucide-react'
import { AppContext } from '@/hooks/use-app'
import { AnkiDraftProvider } from '@/features/anki/draft'
import type { BrowserSession } from '@/api/generated/client'
import { getApiWebSession } from '@/api/generated/client'
import { localPath, personalPath } from '@/lib/paths'
import { Modal } from './ui'
import { Shell } from './shell'
import { SpeechHost } from './speech'

type Props = {
  children: ReactNode
  session: BrowserSession
  culture: string
  text: Record<string, string>
  initialDark: boolean
}

export function Providers({ children, session, culture, text, initialDark }: Props) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 15000, refetchOnWindowFocus: false } },
      }),
  )
  const [dark, setDark] = useState(initialDark)
  const [loginPath, setLoginPath] = useState('')
  const [toast, setToast] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pathname = usePathname()
  useEffect(() => () => clearTimeout(timer.current), [])
  const t = useCallback(
    (key: string, ...args: (string | number)[]) => {
      const value = text[key] ?? key
      return value.replace(/\{(\d+)\}/g, (_, i) => String(args[i] ?? ''))
    },
    [text],
  )
  const languageName = useCallback(
    (value?: string | null) => (value ? (text['LanguageName.' + value] ?? value) : ''),
    [text],
  )
  const notify = useCallback((message: string) => {
    clearTimeout(timer.current)
    setToast(message)
    timer.current = setTimeout(() => setToast(''), 3600)
  }, [])
  const login = useCallback(
    (path?: string) => setLoginPath(localPath(path ?? personalPath(pathname))),
    [pathname],
  )
  function switchTheme() {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    document.cookie = `gg-theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
    setDark(!dark)
  }
  useEffect(() => {
    const expire = () => {
      client.clear()
      if (session.userId)
        window.location.replace('/login?returnUrl=' + encodeURIComponent(personalPath(location.pathname)))
      else login()
    }
    const check = async () => {
      if (document.hidden) return
      const current = await getApiWebSession().catch(() => null)
      if (
        current &&
        (current.userId !== session.userId ||
          current.language?.code !== session.language?.code ||
          (current.culture !== session.culture && current.culture !== culture))
      ) {
        client.clear()
        window.location.reload()
      }
    }
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) void check()
    }
    document.addEventListener('glosify:login-required', expire)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('session-expired', expire)
    window.addEventListener('pageshow', restored)
    return () => {
      window.removeEventListener('session-expired', expire)
      window.removeEventListener('pageshow', restored)
      document.removeEventListener('glosify:login-required', expire)
      document.removeEventListener('visibilitychange', check)
    }
  }, [client, culture, login, session])
  return (
    <QueryClientProvider client={client}>
      <AppContext.Provider
        value={{ session, culture, text, t, languageName, dark, switchTheme, login, notify }}
      >
        <SpeechHost>
          <Shell>
            <AnkiDraftProvider>{children}</AnkiDraftProvider>
          </Shell>
        </SpeechHost>
        <Modal
          open={!!loginPath}
          close={() => setLoginPath('')}
          title={t('Auth.WelcomeBack')}
          description={t('Auth.LoginIntro')}
        >
          <a className="btn primary" href={'/login?returnUrl=' + encodeURIComponent(loginPath)}>
            <LogIn />
            {t('Common.LogIn')}
          </a>
          <a className="btn" href={'/Account/Register?returnUrl=' + encodeURIComponent(loginPath)}>
            {t('Auth.CreateAccount')}
          </a>
        </Modal>
        {toast && (
          <div className="toast" role="status">
            <Check size={18} />
            {toast}
          </div>
        )}
      </AppContext.Provider>
    </QueryClientProvider>
  )
}
