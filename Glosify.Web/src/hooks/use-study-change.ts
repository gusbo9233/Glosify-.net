import { useEffect, useState } from 'react'
import { affectsStudy, type StudyContext } from '@engines/shared/learning-changes'

export function useStudyChange(
  { studyQuizId, studyAnkiCollectionId, studyCardId }: StudyContext,
  enabled = true,
) {
  const [changed, setChanged] = useState(false)
  useEffect(() => {
    if (!enabled) return
    const onChange = ({ detail }: WindowEventMap['study:changes']) => {
      if (affectsStudy(detail, { studyQuizId, studyAnkiCollectionId, studyCardId })) setChanged(true)
    }
    window.addEventListener('study:changes', onChange)
    return () => window.removeEventListener('study:changes', onChange)
  }, [studyQuizId, studyAnkiCollectionId, studyCardId, enabled])
  return { changed, reset: () => setChanged(false) }
}
