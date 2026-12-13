'use client'
import { useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import Link from '@/components/link'
import { useQuery } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import {
  BookOpen,
  BookOpenText,
  Captions,
  CheckCheck,
  ChevronsUpDown,
  CircleUserRound,
  Coins,
  House,
  Languages,
  Layers,
  Menu,
  Mic,
  Moon,
  PanelLeft,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react'
import { getApiWebAccountBalance } from '@/api/generated/client'
import { useApp, useCoach } from '@/hooks/use-app'
import { personalPath, publicPath } from '@/lib/paths'
import { Coach } from '@/features/assistant/coach'
import { DisplayLanguage } from './identity'

function Brand() {
  return (
    <Link className="brand" href="/" aria-label="GlobeGlotter">
      <svg viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M31.7 16.9A14.3 14.3 0 1 1 6 8.3 14.3 14.3 0 0 1 31.7 16.9Z" fill="currentColor" />
        <g transform="rotate(25 17 17)" stroke="var(--surface)" strokeWidth="1.45">
          <ellipse cx="17.4" cy="17" rx="6.6" ry="13.8" />
          <path d="M4 13Q17 17 31 13M4 21Q17 17 31 21" />
        </g>
        <path
          d="m27.2 19.8 2.2 5.3 5.2 2.2-5.2 2.1-2.2 5.2-2.1-5.2-5.3-2.1 5.3-2.2z"
          fill="#d49c43"
          stroke="var(--surface)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span>GlobeGlotter</span>
    </Link>
  )
}

function Navigation({ close }: { close?: () => void }) {
  const { session, t, languageName } = useApp()
  const path = personalPath(usePathname())
  const lang = session.language
  function item(
    href: string,
    name: string,
    Icon: LucideIcon,
    active = path === href || (href !== '/' && path.startsWith(href + '/')),
  ) {
    const inner = (
      <>
        <Icon />
        <span>{name}</span>
      </>
    )
    const props = {
      className: 'nav-item',
      'aria-current': active ? ('page' as const) : undefined,
      title: name,
      onClick: close,
    }
    // Microphone access has to be set on the top-level document.
    return href === '/avatar' ||
      path === '/avatar' ||
      href.endsWith('/support') ||
      href === '/support/english' ? (
      <a href={href} {...props}>
        {inner}
      </a>
    ) : (
      <Link href={href} {...props}>
        {inner}
      </Link>
    )
  }
  return (
    <>
      <div className="rail-brand">
        <Brand />
        {close && (
          <Dialog.Close className="icon-btn" aria-label={t('Common.Close')}>
            <X />
          </Dialog.Close>
        )}
      </div>
      <Link className="study-choice" href="/languages" title={t('Nav.LanguageSelector')} onClick={close}>
        <span className="flag">{lang?.flag || <Languages size={20} />}</span>
        <span>{languageName(lang?.name) || t('Languages.Pick')}</span>
        <ChevronsUpDown size={16} />
      </Link>
      <nav aria-label={t('Layout.PrimaryNavigation')}>
        {item('/', t('Nav.Home'), House, path === '/' || session.cultures.some((c) => '/' + c.name === path))}
        {item(
          '/quizzes',
          t('Nav.Quizzes'),
          CheckCheck,
          path.startsWith('/quizzes') || path.startsWith('/practice'),
        )}
        {item('/anki', 'Anki', Layers)}
        {session.avatarEnabled && item('/avatar', t('Layout.Speaking'), Mic)}
        <hr />
        {item('/books', t('Nav.Books'), BookOpenText)}
        {lang?.isLanguageLearning !== false && item('/transcripts', t('Nav.Transcripts'), Captions)}
        {lang?.isLanguageLearning !== false && item('/translations', t('Nav.Translations'), Languages)}
      </nav>
      <div className="rail-end">
        {session.isAdmin && item('/admin', t('AppSettings.Admin'), ShieldCheck)}
        {item('/settings', t('AppSettings.Title'), Settings2)}
        {item(publicPath(session.culture, 'support'), t('Legal.Support'), BookOpen)}
      </div>
    </>
  )
}

function Utilities() {
  const { session, t, dark, switchTheme, culture } = useApp()
  const path = personalPath(usePathname())
  const balance = useQuery({
    queryKey: ['balance'],
    queryFn: ({ signal }) => getApiWebAccountBalance({ signal }),
    enabled: !!session.userId,
    refetchOnWindowFocus: true,
  })
  const theme = dark ? t('AppSettings.Light') : t('AppSettings.Dark')
  return (
    <div className="tools row">
      <DisplayLanguage />
      <button onClick={switchTheme} title={theme} aria-label={theme} className="icon-btn">
        {dark ? <Sun /> : <Moon />}
      </button>
      <div className="separator" />
      {session.userId ? (
        <>
          <Link
            className="row credit-link"
            href={session.paymentsEnabled ? '/payments' : '/account/usage'}
            title={t('Usage.Title')}
          >
            <Coins />
            <span data-credit-balance data-credit-label="__COUNT__">
              {balance.data ? Number(balance.data.availableCredits).toLocaleString(culture) : '–'}
            </span>
          </Link>
          <Link
            href="/settings"
            aria-label={t('AppSettings.Account')}
            title={session.email ?? ''}
            className="user-avatar"
          >
            {session.email?.slice(0, 1).toUpperCase() || <CircleUserRound />}
          </Link>
        </>
      ) : (
        <>
          <a className="text-link" href={'/login?returnUrl=' + encodeURIComponent(path)}>
            {t('Common.LogIn')}
          </a>
          <a
            className="btn primary register"
            href={'/Account/Register?returnUrl=' + encodeURIComponent(path)}
          >
            {t('Auth.CreateAccount')}
          </a>
        </>
      )}
    </div>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const { t, session, login, culture } = useApp()
  const show = useCoach((s) => s.show)
  const open = useCoach((s) => s.open)
  const path = usePathname()
  const focus =
    path.includes('/practice/') ||
    path === '/anki/study' ||
    path === '/avatar' ||
    /^\/books\/[^/]+$/.test(path) ||
    path === '/preview/books/sample'
  const [small, setSmall] = useState(false)
  const [mobile, setMobile] = useState(false)
  return (
    <div
      className={'workspace' + (small || focus ? ' compact-rail' : '') + (focus ? ' focus-workspace' : '')}
    >
      <a className="skip" href="#content">
        {t('Layout.Skip')}
      </a>
      <aside className="rail desktop">
        <Navigation />
      </aside>
      <div className="workspace-main">
        <div className="topbar">
          <button
            className="icon-btn desktop"
            aria-expanded={!small && !focus}
            aria-label={t('Layout.Menu')}
            onClick={() => setSmall(!small)}
            hidden={focus}
          >
            <PanelLeft />
          </button>
          <Dialog.Root open={mobile} onOpenChange={setMobile}>
            <Dialog.Trigger className="icon-btn mobile" aria-label={t('Layout.Menu')}>
              <Menu />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="veil" />
              <Dialog.Content className="rail mobile-rail" aria-describedby={undefined}>
                <Dialog.Title className="sr-only">{t('Layout.Menu')}</Dialog.Title>
                <Navigation close={() => setMobile(false)} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <div className="mobile">
            <Brand />
          </div>
          <Utilities />
          {path !== '/avatar' && (
            <button
              className="coach-button"
              data-assistant-toggle
              aria-expanded={open}
              aria-label={t('Home.Coach')}
              onClick={() => (session.userId ? show() : login())}
            >
              <Sparkles size={19} />
              <span>{t('Home.Coach')}</span>
            </button>
          )}
        </div>
        <noscript>
          <nav className="row wrap panel" aria-label={t('Layout.PrimaryNavigation')}>
            <Link href="/languages">{t('Nav.LanguageSelector')}</Link>
            <Link href="/quizzes">{t('Nav.Quizzes')}</Link>
            <Link href="/settings">{t('AppSettings.Title')}</Link>
          </nav>
        </noscript>
        <main id="content" className="canvas">
          {children}
        </main>
        {!focus && (
          <footer>
            <span>© GlobeGlotter</span>
            <a href={publicPath(culture, 'privacy')}>{t('Legal.PrivacyPolicy')}</a>
            <a href={publicPath(culture, 'terms')}>{t('Legal.TermsOfService')}</a>
            <a href={publicPath(culture, 'support')}>{t('Legal.Support')}</a>
          </footer>
        )}
      </div>
      {session.userId && <Coach />}
    </div>
  )
}
