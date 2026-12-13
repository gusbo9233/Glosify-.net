'use client'
import { createContext, useContext } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getApiWebGuest, getApiWebLanguages, type BrowserSession } from '@/api/generated/client'
import { create } from 'zustand'

type AppData = {
  session: BrowserSession
  culture: string
  text: Record<string, string>
  t: (key: string, ...args: (string | number)[]) => string
  languageName: (value?: string | null) => string
  dark: boolean
  switchTheme: () => void
  login: (returnUrl?: string) => void
  notify: (message: string) => void
}
export const AppContext = createContext<AppData | null>(null)
export function useApp() {
  const data = useContext(AppContext)
  if (!data) throw new Error('Missing app provider')
  return data
}
export function useSample(enabled = true) {
  return useQuery({
    queryKey: ['guest'],
    queryFn: ({ signal }) => getApiWebGuest({ signal }),
    enabled,
    staleTime: Infinity,
  })
}
export const SpeechAvailability = createContext<{ ready: boolean; error: unknown; retry?: () => void }>({
  ready: false,
  error: null,
})
export function useSpeechAvailability() {
  return useContext(SpeechAvailability)
}
export function useLanguages() {
  return useQuery({
    queryKey: ['languages'],
    queryFn: ({ signal }) => getApiWebLanguages({ signal }),
    staleTime: Infinity,
  })
}
export type StudyContext = {
  quizId?: string
  focusedWordId?: string
  documentId?: string
  page?: number
  transcriptId?: string
  stream?: string
  ankiCollectionId?: string
  avatarConversationId?: string
  label?: string
  draft?: string
}
type CoachState = {
  open: boolean
  context: StudyContext
  attachment?: StudyContext
  show: (context?: StudyContext) => void
  hide: () => void
  setContext: (context: StudyContext) => void
}
export const useCoach = create<CoachState>((set) => ({
  open: false,
  context: {},
  show: (attachment) => set({ open: true, attachment }),
  hide: () => set({ open: false, attachment: undefined }),
  setContext: (context) => set({ context }),
}))
