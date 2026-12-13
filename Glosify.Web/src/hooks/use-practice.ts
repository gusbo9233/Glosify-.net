'use client'
import { useEffect, useEffectEvent, useRef, type TouchEvent } from 'react'
import { useCoach } from './use-app'

export function usePracticeKeys(callback: (key: string) => boolean, enabled: boolean) {
  const open = useCoach((s) => s.open)
  const press = useEffectEvent(callback)
  useEffect(() => {
    if (!enabled || open) return
    const handle = (event: KeyboardEvent) => {
      if (
        event.repeat ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      )
        return
      if (document.querySelector('[role=dialog],dialog[open],[role=menu]')) return
      if (
        event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable=true]')
      )
        return
      if (
        event.target instanceof Element &&
        event.target.closest('button,a') &&
        ['Enter', ' '].includes(event.key)
      )
        return
      if (press(event.key)) event.preventDefault()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [enabled, open])
}

export function useSwipe(callback: (right: boolean) => void) {
  const start = useRef<{ x: number; y: number } | null>(null)
  return {
    onTouchStart(event: TouchEvent) {
      const t = event.touches[0]
      start.current = event.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null
    },
    onTouchCancel() {
      start.current = null
    },
    onTouchEnd(event: TouchEvent) {
      const point = start.current
      start.current = null
      if (!point || event.touches.length || window.getSelection()?.toString()) return
      const dx = event.changedTouches[0].clientX - point.x
      const dy = event.changedTouches[0].clientY - point.y
      if (Math.abs(dx) >= 65 && Math.abs(dx) > 2 * Math.abs(dy)) callback(dx > 0)
    },
  }
}
