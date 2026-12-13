'use client'

import NextLink from 'next/link'
import { useEffect, useEffectEvent, type ComponentProps } from 'react'

const navigating = 'glosify:before-navigate'

// A document navigation lets the browser ask before discarding a draft. Next
// transitions stay within the same document, so they need their own warning.
export function useConfirmLeave(message: string | undefined, discard: () => void) {
  const confirmed = useEffectEvent(discard)
  useEffect(() => {
    if (!message) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    const confirm = (event: Event) => {
      if (event.defaultPrevented) return
      if (window.confirm(message)) confirmed()
      else event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    window.addEventListener(navigating, confirm)
    return () => {
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener(navigating, confirm)
    }
  }, [message])
}

// Every route includes the visitor's session and current language. Fetch it
// on navigation so scrolling the library doesn't request every quiz.
export default function Link({ onNavigate, ...props }: ComponentProps<typeof NextLink>) {
  return (
    <NextLink
      prefetch={false}
      {...props}
      onNavigate={(event) => {
        if (!window.dispatchEvent(new Event(navigating, { cancelable: true }))) event.preventDefault()
        else onNavigate?.(event)
      }}
    />
  )
}
