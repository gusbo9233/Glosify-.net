'use client'
import { useApp } from '@/hooks/use-app'

export function LanguagePair({ source, target }: { source: string; target: string }) {
  const { languageName, culture } = useApp()
  return (
    <span>
      <bdi>{languageName(source)}</bdi>
      {culture === 'ar' ? ' ← ' : ' → '}
      <bdi>{languageName(target)}</bdi>
    </span>
  )
}
