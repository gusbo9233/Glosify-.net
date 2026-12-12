'use client'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as api from '@/api/generated/client'
import { useSample } from '@/hooks/use-app'

export function useLibrary(folder: string | null) {
  return useQuery({
    queryKey: ['quizzes', folder],
    queryFn: ({ signal }) => api.getApiWebQuizzes({ collectionId: folder ?? undefined }, { signal }),
  })
}

export function useQuiz(id: string, guest: boolean) {
  const sample = useSample(guest)
  const personal = useQuery({
    queryKey: ['quiz', id],
    queryFn: ({ signal }) => api.getApiWebQuizzesId(id, { signal }),
    enabled: !guest,
  })
  if (!guest) return personal
  const s = sample.data
  const data: api.QuizContents | undefined = s
    ? {
        quiz: {
          id: s.id,
          name: s.quizName,
          sourceLanguage: s.sourceLanguage,
          targetLanguage: s.language,
          language: s.language,
          collectionId: null,
          createdAt: '',
        },
        words: s.cards.map((card, i) => ({
          id: String(i),
          lemma: s.contentCode === 'free' ? card.source : card.target,
          translation: s.contentCode === 'free' ? card.target : card.source,
          createdAt: '',
        })),
        sentences: [],
      }
    : undefined
  return { ...sample, data }
}

export function useRefreshLearning() {
  const client = useQueryClient()
  return async () => {
    // Membership can add the first card or remove the last. Refresh the
    // library before deciding whether a mounted study view needs new data.
    await Promise.all(
      ['quizzes', 'quiz', 'anki', 'usage', 'balance', 'books', 'book', 'transcripts'].map((key) =>
        client.invalidateQueries({ queryKey: [key] }),
      ),
    )
    const hasCards = client
      .getQueriesData<api.AnkiLibrary>({ queryKey: ['anki'], type: 'active' })
      .some(([, data]) => data?.hasCards || data?.items.some((item) => item.inAnki))
    await client.invalidateQueries(
      { queryKey: ['anki-study'], refetchType: hasCards ? 'active' : 'none' },
      { cancelRefetch: false },
    )
  }
}

export function folderPath(id: string | null) {
  return id ? '/quizzes/collection/' + id : '/quizzes'
}

export function breadcrumb(folders: api.CollectionDto[], id: string | null) {
  const byId = new Map(folders.map((f) => [f.id, f]))
  const crumbs: api.CollectionDto[] = []
  let node = id ? byId.get(id) : undefined
  while (node && !crumbs.includes(node)) {
    crumbs.unshift(node)
    node = node.parentCollectionId ? byId.get(node.parentCollectionId) : undefined
  }
  return crumbs
}
