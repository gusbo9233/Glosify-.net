'use client'
import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Script from 'next/script'
import { useApp } from '@/hooks/use-app'
import { token } from '@/api/request'
import { Pending } from '@/components/ui'

export function Speaking() {
  const { t } = useApp()
  const [failed, setFailed] = useState(false)
  const verification = useQuery({ queryKey: ['avatar-token'], queryFn: token, staleTime: Infinity })
  if (!verification.data) return <Pending error={verification.error} retry={verification.refetch} />
  return (
    <section className="avatar-page" id="avatar-page">
      <input type="hidden" name="__RequestVerificationToken" value={verification.data} />
      <Script
        src="/js/avatar/avatar.js"
        type="module"
        crossOrigin="anonymous"
        onError={() => setFailed(true)}
      />
      {failed && (
        <p role="alert" className="problem">
          {t('Avatar.Failed')}
        </p>
      )}
      <header className="row spread speaking-heading">
        <h1>{t('Layout.Speaking')}</h1>
        <button
          className="btn"
          id="avatar-settings-toggle"
          type="button"
          aria-controls="avatar-settings"
          aria-expanded="true"
          aria-label={t('Avatar.CloseSettings')}
          title={t('Avatar.Close')}
        >
          <SlidersHorizontal />
          {t('AppSettings.Title')}
        </button>
      </header>
      <div className="avatar-workspace" id="avatar-workspace">
        <div className="avatar-stage" id="avatar-stage">
          <canvas id="avatar-canvas" aria-label={t('Avatar.Canvas')}></canvas>
          <div className="avatar-stage-top">
            <span className="avatar-name">
              <span id="avatar-name">Kwame</span> <small>{t('Avatar.PartnerAi')}</small>
            </span>
            <span id="avatar-status" role="status">
              {t('Avatar.Preparing')}
            </span>
          </div>
          <div className="avatar-stage-message" id="avatar-render-status">
            {t('Avatar.PreparePartner')}
          </div>
          <section
            className="avatar-dialogue is-minimized"
            id="avatar-dialogue"
            aria-label={t('Avatar.Chat')}
          >
            <header className="avatar-chat-header">
              <button
                type="button"
                id="avatar-chat-move"
                aria-label={t('Avatar.ExpandChat')}
                title={t('Avatar.ExpandChat')}
              >
                <span className="avatar-chat-title">{t('Avatar.Conversation')}</span>
              </button>
              <span id="avatar-chat-unread" className="avatar-chat-unread" role="status" hidden>
                {t('Avatar.NewMessages')}
              </span>
              <button
                type="button"
                id="avatar-chat-toggle"
                aria-controls="avatar-chat-body"
                aria-expanded="false"
                aria-label={t('Avatar.ExpandChat')}
                title={t('Avatar.ExpandChat')}
              >
                +
              </button>
              <button
                type="button"
                id="avatar-chat-clear"
                aria-label={t('Avatar.Clear')}
                title={t('Avatar.ClearHelp')}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18M9 6V4h6v2M5 6l1 14h12l1-14M10 10v6M14 10v6" />
                </svg>
              </button>
            </header>
            <div
              className="avatar-chat-body"
              id="avatar-chat-body"
              tabIndex={0}
              aria-label={t('Avatar.Messages')}
            >
              <p className="avatar-chat-empty" id="avatar-chat-empty">
                {t('Avatar.Empty')}
              </p>
              <ol
                className="avatar-chat-messages"
                id="avatar-transcript"
                aria-live="polite"
                aria-relevant="additions"
              ></ol>
              <div className="avatar-chat-current" id="avatar-chat-current" aria-live="polite" hidden>
                <span className="avatar-chat-speaker" id="avatar-chat-speaker"></span>
                <div className="avatar-caption" id="avatar-caption" hidden></div>
                <p className="avatar-translation" id="avatar-translation" lang="en" hidden></p>
                <div className="avatar-suggestion" id="avatar-suggestion" hidden>
                  <span className="avatar-suggestion-label">{t('Avatar.CouldSay')}</span>
                  <p id="avatar-suggestion-text"></p>
                  <p className="avatar-translation" id="avatar-suggestion-translation" lang="en" hidden></p>
                </div>
              </div>
            </div>
            <footer className="avatar-chat-footer">
              <button
                type="button"
                id="avatar-chat-resize"
                aria-label={t('Avatar.Resize')}
                title={t('Avatar.ResizeHelp')}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="m8 18 10-10M13 18l5-5" />
                </svg>
              </button>
            </footer>
          </section>
          <div className="avatar-controls" id="avatar-controls">
            <button
              type="button"
              id="avatar-talk"
              aria-keyshortcuts="Space Enter"
              aria-label={t('Avatar.Hold')}
              title={t('Avatar.Hold')}
              aria-pressed="false"
              disabled
            >
              <svg
                viewBox="0 0 24 24"
                width="26"
                height="26"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
              </svg>
            </button>
            <button
              type="button"
              id="avatar-hands-free"
              aria-keyshortcuts="Space"
              aria-label={t('Avatar.HandsFree')}
              aria-pressed="false"
              hidden
              disabled
            >
              {t('Avatar.StartHandsFree')}
            </button>
          </div>
        </div>
        <aside className="avatar-settings" id="avatar-settings" aria-label={t('Avatar.Settings')}>
          <div className="avatar-settings-heading">
            <span className="avatar-step">{t('Layout.Speaking')}</span>
            <h2>{t('Avatar.Settings')}</h2>
          </div>
          <label htmlFor="avatar-quality">{t('Avatar.Quality')}</label>
          <select id="avatar-quality" aria-describedby="avatar-quality-help">
            <option value="auto">{t('Avatar.Auto')}</option>
            <option value="high">{t('Avatar.High')}</option>
            <option value="low">{t('Avatar.Low')}</option>
          </select>
          <p className="avatar-help" id="avatar-quality-help">
            {t('Avatar.QualityHelp')}
          </p>
          <label htmlFor="avatar-character">{t('Avatar.Partner')}</label>
          <select id="avatar-character" aria-describedby="avatar-character-help">
            <option value="kwame">Kwame · {t('Avatar.Male')}</option>
            <option value="mei">Mei · {t('Avatar.Female')}</option>
            <option value="rowan">Rowan · {t('Avatar.Male')}</option>
            <option value="rain">Rain · {t('Avatar.Female')}</option>
          </select>
          <p className="avatar-help" id="avatar-character-help">
            {t('Avatar.ChoosePartner')}
          </p>
          <label htmlFor="avatar-level">{t('Avatar.Level')}</label>
          <select id="avatar-level" defaultValue="C" aria-describedby="avatar-level-help">
            <option value="A">{t('Avatar.LevelA')}</option>
            <option value="B">{t('Avatar.LevelB')}</option>
            <option value="C">{t('Avatar.LevelC')}</option>
          </select>
          <p className="avatar-help" id="avatar-level-help">
            {t('Avatar.LevelHelp')}
          </p>
          <label htmlFor="avatar-quiz">{t('Avatar.Purpose')}</label>
          <select id="avatar-quiz">
            <option value="">{t('Avatar.JustTalk')}</option>
          </select>
          <p className="avatar-help">{t('Avatar.QuizHelp')}</p>
          <label htmlFor="avatar-practice-context">{t('Avatar.Practice')}</label>
          <textarea
            id="avatar-practice-context"
            rows={3}
            maxLength={1000}
            aria-describedby="avatar-practice-context-help"
            placeholder={t('Avatar.PracticeSample')}
          ></textarea>
          <p className="avatar-help" id="avatar-practice-context-help">
            {t('Avatar.PracticeHelp')}
          </p>
          <p className="avatar-help" id="avatar-language">
            {t('Avatar.Language')}
          </p>
          <p className="avatar-help avatar-voice" id="avatar-voice">
            {t('Avatar.Voice')}
          </p>
          <fieldset className="avatar-mode">
            <legend>{t('Avatar.TalkMode')}</legend>
            <label>
              <input type="radio" name="avatar-mode" value="push-to-talk" defaultChecked />
              <span>
                {t('Avatar.Push')}
                <small>{t('Avatar.PushHelp')}</small>
              </span>
            </label>
            <label>
              <input type="radio" name="avatar-mode" value="hands-free" />
              <span>
                {t('Avatar.Free')}
                <small>{t('Avatar.FreeHelp')}</small>
              </span>
            </label>
          </fieldset>
          <fieldset className="avatar-mode avatar-learning-help">
            <legend>{t('Avatar.Help')}</legend>
            <label>
              <input type="checkbox" id="avatar-translate" />
              <span>
                {t('Avatar.English')}
                <small>{t('Avatar.Understand')}</small>
              </span>
            </label>
            <label>
              <input type="checkbox" id="avatar-suggest" />
              <span>
                {t('Avatar.Suggestions')}
                <small>{t('Avatar.SuggestionHelp')}</small>
              </span>
            </label>
            <p className="avatar-help">{t('Avatar.NextReply')}</p>
          </fieldset>
          <label className="avatar-autosave">
            <input type="checkbox" id="avatar-autosave" />
            {t('Avatar.AutoSave')}
          </label>
          <p className="avatar-help">{t('Avatar.AutoSaveHelp')}</p>
          <div className="avatar-chat-actions">
            <button type="button" id="avatar-ask" disabled>
              {t('Avatar.Ask')}
            </button>
            <button type="button" id="avatar-make-quiz" disabled>
              {t('Avatar.MakeQuiz')}
            </button>
            <button type="button" id="avatar-save" disabled>
              {t('Avatar.Save')}
            </button>
            <a id="avatar-saved-link" hidden>
              {t('Avatar.OpenTranscript')}
            </a>
            <span id="avatar-save-status" role="status"></span>
          </div>
          <button type="button" id="avatar-new-conversation">
            {t('Avatar.New')}
          </button>
          <p className="avatar-notice" id="avatar-notice" role="alert"></p>
        </aside>
      </div>
      <p className="avatar-save-error" id="avatar-save-error" role="alert" hidden></p>
      <dialog
        id="avatar-unsaved-dialog"
        className="avatar-unsaved-dialog"
        aria-labelledby="avatar-unsaved-title"
      >
        <form method="dialog">
          <h2 id="avatar-unsaved-title">{t('Avatar.SavePrompt')}</h2>
          <p>{t('Avatar.SavePromptHelp')}</p>
          <div className="avatar-chat-actions">
            <button value="cancel" autoFocus>
              {t('Common.Cancel')}
            </button>
            <button value="discard">{t('Avatar.Discard')}</button>
            <button value="save">{t('Avatar.Save')}</button>
          </div>
        </form>
      </dialog>
      <div className="avatar-footer">
        <p id="avatar-spending" aria-live="polite">
          {t('Avatar.UsageEmpty')}
        </p>
        <details>
          <summary>{t('Avatar.Attribution')}</summary>
          <p lang="en">
            Characters adapted from{' '}
            <a href="https://www.makehumancommunity.org/" target="_blank" rel="noopener">
              MakeHuman Community
            </a>{' '}
            CC0 anatomy, skins and suits, and Rowan’s short hair. Rain’s{' '}
            <a href="https://www.makehumancommunity.org/node/2816" target="_blank" rel="noopener">
              Hazel Hair by Elvaerwyn
            </a>{' '}
            (CC-BY), adapted for this portrait. Original GlobeGlotter styling and animation. Library rendered
            with{' '}
            <a href="https://polyhaven.com/" target="_blank" rel="noopener">
              Poly Haven
            </a>{' '}
            CC0 models and textures. Globe map from NASA Blue Marble (Reto Stöckli, NASA Goddard Space Flight
            Center). AI-generated courtyard view.
          </p>
        </details>
      </div>
    </section>
  )
}
