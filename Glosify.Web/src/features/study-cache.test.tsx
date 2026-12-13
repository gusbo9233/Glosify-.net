// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { mountReader } from '@engines/books/book-reader'
import { getApiWebTranscriptsId, getApiWebTranslationsId } from '@/api/generated/client'
import { Book, SampleBook } from './books/reader'
import { QuizDetail } from './quiz/detail'
import { Transcript } from './library/transcript'
import { Translation } from './library/translation'

const replace = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams('page=2'),
}))
vi.mock('@/components/link', () => ({ default: 'a' }))
vi.mock('@/hooks/use-study-context', () => ({ useStudyContext: vi.fn() }))
vi.mock('@/hooks/use-app', () => ({
  useApp: () => ({
    t: (key: string) => key,
    languageName: (name: string) => name,
    session: {},
    notify: vi.fn(),
  }),
  useCoach: vi.fn(),
  useSpeechAvailability: () => ({ ready: true }),
  useLanguages: () => ({
    data: [
      { code: 'en', name: 'English' },
      { code: 'sv', name: 'Swedish' },
    ],
  }),
  useSample: () => ({
    data: { title: 'Solar system', contentCode: 'free', language: 'Freestyle', pdfUrl: '/sample.pdf' },
  }),
}))
vi.mock('@engines/books/book-reader', () => ({ mountReader: vi.fn() }))
vi.mock('@/api/generated/client', () => ({
  getGetApiWebBooksIdFileUrl: () => '/book.pdf',
  getApiWebTranscriptsId: vi.fn().mockRejectedValue(new Error('Transcript deleted')),
  getApiWebTranslationsId: vi.fn().mockRejectedValue(new Error('Translation deleted')),
  deleteApiWebTranscriptsId: vi.fn().mockResolvedValue(undefined),
  deleteApiWebTranslationsId: vi.fn().mockResolvedValue(undefined),
}))

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 15000 } } })
function show(view: ReactNode) {
  return render(<QueryClientProvider client={client}>{view}</QueryClientProvider>)
}

afterEach(() => {
  cleanup()
  client.clear()
  vi.clearAllMocks()
})

it('reopens a book with its saved translation language while the cached document is fresh', () => {
  client.setQueryData(['book', 'one'], {
    book: { title: 'Book', preferredTranslationLanguage: 'English' },
    quizzes: [],
  })
  const first = show(<Book id="one" />)
  const options = vi.mocked(mountReader).mock.calls[0][1]
  options.onPreference('Swedish')
  first.unmount()
  show(<Book id="one" />)
  expect(screen.getByLabelText<HTMLSelectElement>('Reader.TranslationLanguage').value).toBe('Swedish')
})

it('uses English for the Freestyle sample PDF', () => {
  show(<SampleBook />)
  expect(vi.mocked(mountReader).mock.calls[0][0].dataset.readingLanguage).toBe('English')
})

it('lets the learner clear a filter after the last match is deleted from six words', async () => {
  const words = ['one', 'two', 'three', 'four', 'five', 'six'].map((lemma) => ({
    id: lemma,
    lemma,
    translation: '',
  }))
  const content = {
    quiz: { name: 'Quiz', targetLanguage: 'English', sourceLanguage: 'Polish' },
    words,
    sentences: [],
  }
  client.setQueryData(['quiz', 'one'], content)
  show(<QuizDetail id="one" />)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'six' } })
  client.setQueryData(['quiz', 'one'], { ...content, words: words.slice(0, 5) })
  await screen.findByText('Common.NoMatches')
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } })
  expect(screen.getAllByRole('article')).toHaveLength(5)
})

it.each(['transcripts', 'translations'])(
  'removes all pages of a deleted document from %s',
  async (section) => {
    const transcript = section === 'transcripts'
    const list = [section, 'list', 1]
    client.setQueryData(list, {})
    client.setQueryData([section, 'another', 1], {})
    client.setQueryData([section, 'one', 1, 'source'], {})
    client.setQueryData([section, 'one', 1], {})
    client.setQueryData(transcript ? [section, 'one', 2, undefined] : [section, 'one', 2], {
      title: 'Lesson',
      page: 2,
      pageSize: 10,
      totalCount: 12,
      segments: [],
      pageSpans: [],
      translations: [],
    })
    const detail = () => (transcript ? <Transcript id="one" /> : <Translation id="one" />)
    const view = show(detail())
    fireEvent.click(screen.getByText('Common.Delete'))
    fireEvent.click(within(screen.getByRole('dialog')).getByText('Common.Delete'))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/' + section))
    // The detail can still render while the router loads the library.
    view.rerender(<QueryClientProvider client={client}>{detail()}</QueryClientProvider>)
    expect(transcript ? getApiWebTranscriptsId : getApiWebTranslationsId).not.toHaveBeenCalled()
    expect(client.getQueriesData({ queryKey: [section, 'one'] }).some(([, data]) => data !== undefined)).toBe(
      false,
    )
    expect(client.getQueryState(list)?.isInvalidated).toBe(true)
    expect(client.getQueryState([section, 'another', 1])?.isInvalidated).toBe(false)
  },
)
