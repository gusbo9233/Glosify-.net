'use client'
import { useEffect, useRef } from 'react'
import { mountGlobe } from '@engines/home/home-globe'
import { useApp } from '@/hooks/use-app'

export function Globe() {
  const ref = useRef<HTMLElement>(null)
  const {
    session: { language },
    t,
    languageName,
  } = useApp()
  useEffect(() => {
    if (ref.current) return mountGlobe(ref.current)
  }, [language])
  return (
    <figure
      className="globe"
      ref={ref}
      data-region={language?.region}
      role="img"
      aria-label={
        language?.isLanguageLearning ? t('Home.GlobeFocus', languageName(language.name)) : t('Home.GlobeAria')
      }
    >
      <svg viewBox="0 0 440 440" aria-hidden="true">
        <defs>
          <radialGradient id="ocean" cx="30%" cy="20%" r="94%">
            <stop stopColor="#278c82" />
            <stop offset="63%" stopColor="#126b67" />
            <stop offset="100%" stopColor="#123f43" />
          </radialGradient>
          <clipPath id="disc">
            <circle cx="220" cy="220" r="184" />
          </clipPath>
          <path id="star" d="M0 -14Q1 -1 13 0Q1 1 0 14Q-1 1 -13 0Q-1 -1 0 -14Z" fill="#db9f43" />
        </defs>
        <g fill="none" stroke="#799e95" strokeWidth="1.25">
          <circle cx="220" cy="220" r="211" opacity=".3" strokeDasharray="2 6" />
          <ellipse cx="220" cy="220" rx="259" ry="81" transform="rotate(-25 220 220)" />
        </g>
        <g clipPath="url(#disc)">
          <circle cx="220" cy="220" r="184" fill="url(#ocean)" />
          <image data-globe-fallback="" href="/images/globe-neutral.svg" width="440" height="440" />
          <path data-globe-grid="" fill="none" stroke="#bce2cc" strokeOpacity=".25" />
          <path data-globe-land="" fill="none" stroke="#f3e8b6" strokeWidth="3.7" strokeLinecap="round" />
          <g data-globe-marker="" transform="translate(-100 -100)">
            <circle r="19" fill="#fbad4c" opacity=".42" />
            <circle r="10" stroke="#fff9e0" strokeWidth="4" fill="#ee833c" />
          </g>
        </g>
        <path
          d="M-39 220A259 81 0 0 0 479 220"
          transform="rotate(-25 220 220)"
          fill="none"
          stroke="#a3c4b8"
          strokeWidth="1.4"
        />
        <circle cx="398" cy="202" r="6" fill="#fac675" stroke="#fff6de" strokeWidth="2" />
        <use href="#star" transform="translate(48 75)" />
        <use href="#star" transform="translate(383 372) scale(.8)" />
        <use href="#star" transform="translate(413 354) scale(.45)" />
      </svg>
    </figure>
  )
}
