'use client'
import { useEffect } from 'react'
import { useCoach, type StudyContext } from './use-app'

export function useStudyContext({
  quizId,
  documentId,
  page,
  transcriptId,
  stream,
  ankiCollectionId,
  avatarConversationId,
  label,
}: StudyContext) {
  const setContext = useCoach((s) => s.setContext)
  useEffect(() => {
    setContext({
      quizId,
      documentId,
      page,
      transcriptId,
      stream,
      ankiCollectionId,
      avatarConversationId,
      label,
    })
    return () => setContext({})
  }, [
    quizId,
    documentId,
    page,
    transcriptId,
    stream,
    ankiCollectionId,
    avatarConversationId,
    label,
    setContext,
  ])
}
