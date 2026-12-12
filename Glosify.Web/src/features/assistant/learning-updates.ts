import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createLearningUpdates, type LearningChange } from '@engines/shared/learning-changes'

declare global {
  interface WindowEventMap {
    'assistant:changes': CustomEvent<LearningChange>
    'study:changes': CustomEvent<LearningChange>
  }
}

// Only resource identities cross tabs. React keeps forms, drafts and chat
// mounted while affected queries refetch. Practice decides when to switch cards.
export function useLearningUpdates(owner: string) {
  const client = useQueryClient()
  useEffect(() => {
    const channel =
      typeof BroadcastChannel === 'function'
        ? new BroadcastChannel('glosify-learning-changes.' + owner)
        : null
    const updates = createLearningUpdates({
      accept: (detail) => {
        window.dispatchEvent(new CustomEvent('study:changes', { detail }))
        return true
      },
      refresh: () => {
        void client.invalidateQueries({
          predicate: (q) =>
            [
              'quiz',
              'quizzes',
              'anki',
              'books',
              'book',
              'transcripts',
              'coach-options',
              'usage',
              'balance',
            ].includes(String(q.queryKey[0])),
        })
        void client.invalidateQueries({ queryKey: ['anki-study'], refetchType: 'none' })
      },
    })
    const changed = ({ detail }: WindowEventMap['assistant:changes']) => {
      const { id, changeRevision, resourceChanges } = detail
      updates.receive(detail)
      channel?.postMessage({ id, changeRevision, resourceChanges })
    }
    window.addEventListener('assistant:changes', changed)
    if (channel) channel.onmessage = (event) => updates.receive(event.data)
    return () => {
      window.removeEventListener('assistant:changes', changed)
      channel?.close()
      updates.dispose()
    }
  }, [client, owner])
}
