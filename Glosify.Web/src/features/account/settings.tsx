'use client'
import { DocumentLink } from '@/components/document-link'
import Link from '@/components/link'
import { ArrowRight, CircleUserRound, Languages, Moon, ShieldCheck, Sun, Volume2 } from 'lucide-react'
import { DisplayLanguage, SignOut } from '@/components/identity'
import { PageTitle, Problem } from '@/components/ui'
import { useApp, useSpeechAvailability } from '@/hooks/use-app'

export function Settings({ proof }: { proof: string }) {
  const speech = useSpeechAvailability()
  const { session, t, dark, switchTheme, languageName } = useApp()
  return (
    <div className="stack spacious preferences">
      <PageTitle title={t('AppSettings.Title')} />
      <div className="grid-2">
        <section className="panel stack">
          <h2>{t('AppSettings.General')}</h2>
          <DisplayLanguage full proof={proof} />
          <Link className="row" href="/languages">
            <Languages size={18} />
            <span className="grow">{t('Nav.LanguageSelector')}</span>
            <strong>{languageName(session.language?.name)}</strong>
            <ArrowRight size={17} />
          </Link>
          <button onClick={switchTheme} role="switch" aria-checked={dark} className="row">
            {dark ? <Moon size={18} /> : <Sun size={18} />}
            {t('AppSettings.Dark')}
            <span className="switch" />
          </button>
          <button disabled={!speech.ready} className="row" data-speech-settings="">
            <Volume2 size={18} />
            {t('Speech.Settings')}
            <ArrowRight size={17} />
          </button>
          <Problem error={speech.error} retry={speech.retry} />
        </section>
        <div className="stack">
          <section className="panel stack">
            <h2>{t('AppSettings.Account')}</h2>
            {session.userId ? (
              <>
                <div className="row">
                  <CircleUserRound />
                  <p>{session.email}</p>
                </div>
                <Link href="/account/usage" className="text-link">
                  {t('Usage.Title')}
                  <ArrowRight size={16} />
                </Link>
                {session.paymentsEnabled && (
                  <Link href="/payments" className="text-link">
                    {t('Layout.GetCredits')}
                    <ArrowRight size={16} />
                  </Link>
                )}
                <SignOut proof={proof} />
              </>
            ) : (
              <div className="row wrap">
                <DocumentLink className="btn primary" href="/login?returnUrl=/settings">
                  {t('Common.LogIn')}
                </DocumentLink>
                <DocumentLink className="btn" href="/Account/Register?returnUrl=/settings">
                  {t('Auth.CreateAccount')}
                </DocumentLink>
              </div>
            )}
          </section>
          {session.isAdmin && (
            <Link className="row panel" href="/admin">
              <ShieldCheck size={18} />
              {t('AppSettings.Admin')}
              <ArrowRight size={16} />
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
