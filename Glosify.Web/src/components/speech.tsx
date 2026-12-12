'use client'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { initializeSpeech } from '@engines/shared/speech/controller'
import { createTextFormatter } from '@engines/shared/localization'
import { SpeechAvailability, useApp, useLanguages } from '@/hooks/use-app'
import { token } from '@/api/request'

export function SpeechHost({ children }: { children: ReactNode }) {
  const { session, text, t, languageName } = useApp()
  const { data, error: languageError, refetch } = useLanguages()
  const path = usePathname()
  const error = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    window.glosifyText = createTextFormatter(JSON.stringify(text))
  }, [text])
  useLayoutEffect(() => {
    if (!data) return
    const values: Record<string, string> = {}
    for (const language of data) {
      if (language.isLanguageLearning) {
        for (const alias of [
          language.code,
          language.name,
          language.nativeName,
          language.locale,
          ...language.aliases,
        ]) {
          if (alias.trim()) values[alias.trim().toLowerCase()] ??= language.speechLocale
        }
      }
    }
    document.body.dataset.ttsLocales = JSON.stringify(values)
    const events = new AbortController()
    const speech = initializeSpeech(token, events.signal)
    window.GlosifyTts = speech
    return () => {
      events.abort()
      if (window.GlosifyTts === speech) delete window.GlosifyTts
      delete document.body.dataset.ttsLocales
    }
  }, [data, session.userId])
  useEffect(() => {
    if (error.current) error.current.hidden = true
    return () => {
      window.GlosifyTts?.stop()
    }
  }, [path])
  return (
    <>
      <div ref={error} className="notice warn speech-error" data-speech-error="" hidden role="alert">
        <span data-speech-error-text="" />
        <button
          className="icon-btn"
          onClick={() => {
            if (error.current) error.current.hidden = true
          }}
          aria-label={t('Common.Close')}
        >
          <X />
        </button>
      </div>
      <dialog
        className="speech-dialog panel"
        data-speech-dialog=""
        aria-labelledby="speech-title"
        data-rate={text['Speech.Rate']}
        data-estimate={text['Speech.Estimate']}
        data-review-rate={t('Speech.ReviewRate')}
        data-voice-unavailable={t('Speech.VoiceUnavailable')}
        data-browser-label={t('Speech.Browser')}
        data-elevenlabs-label={'ElevenLabs · ' + t('Speech.UsesCredits')}
        data-loading={t('Speech.Loading')}
        data-elevenlabs-unavailable={t('Speech.ElevenLabsUnavailable')}
        data-no-elevenlabs-voices={t('Speech.NoElevenLabsVoices')}
        data-no-browser-voices={t('Speech.NoBrowserVoices')}
      >
        <div className="stack">
          <h2 id="speech-title">{t('Speech.Settings')}</h2>
          <label className="field">
            {t('Speech.Provider')}
            <select data-speech-provider="" id="speech-provider">
              <option value="browser">{t('Speech.Browser')}</option>
              {session.userId && <option value="elevenlabs">{t('Speech.ElevenLabs')}</option>}
            </select>
          </label>
          {!session.userId && (
            <a href={'/login?returnUrl=' + encodeURIComponent(path)} className="text-link">
              {t('Speech.SignIn')}
            </a>
          )}
          <div data-speech-credits="" className="notice warn" hidden>
            <p>{t('Speech.Credits')}</p>
            <p>{t('Payments.RoundedBalance')}</p>
            <p data-speech-price="" />
          </div>
          <label className="field">
            {t('Speech.Language')}
            <select data-speech-language="" id="speech-language">
              <option value="">{t('Speech.ChooseLanguage')}</option>
              {data
                ?.filter((l) => l.isLanguageLearning)
                .map((l) => (
                  <option key={l.code} value={l.speechLocale}>
                    {languageName(l.name)}
                  </option>
                ))}
            </select>
          </label>
          <label className="field">
            {t('Speech.Voice')}
            <select data-speech-voice="" id="speech-voice" disabled />
          </label>
          <p data-speech-status="" role="status" className="muted text-sm" />
          <div className="row end">
            <button className="btn" data-speech-cancel="">
              {t('Common.Cancel')}
            </button>
            <button className="btn primary" data-speech-save="" disabled>
              {t('Common.Save')}
            </button>
          </div>
        </div>
      </dialog>
      <SpeechAvailability.Provider value={{ ready: !!data, error: languageError, retry: refetch }}>
        {children}
      </SpeechAvailability.Provider>
    </>
  )
}
