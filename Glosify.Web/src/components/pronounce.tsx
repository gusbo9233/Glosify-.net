'use client'
import { Volume2 } from 'lucide-react'
import { useApp, useSpeechAvailability } from '@/hooks/use-app'

export function Pronounce({ text, language }: { text: string; language: string }) {
  const { t } = useApp()
  const { ready } = useSpeechAvailability()
  if (!text || !language || language === 'Freestyle') return null
  return (
    <button
      type="button"
      disabled={!ready}
      className="icon-btn"
      data-tts={text}
      data-tts-lang={language}
      aria-pressed="false"
      aria-label={t('Quiz.PlayPronunciation', text)}
      title={t('Quiz.PlayPronunciationGeneric')}
    >
      <Volume2 />
    </button>
  )
}
