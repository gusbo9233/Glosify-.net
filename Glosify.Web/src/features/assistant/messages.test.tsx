// @vitest-environment jsdom
import { useSyncExternalStore } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { request } from '@/api/request'
import { Conversation } from './conversation'
import { Messages } from './messages'

vi.mock('@/api/request', () => ({ request: vi.fn() }))
vi.mock('@/hooks/use-app', () => ({ useApp: () => ({ t: (key: string) => key }) }))
vi.mock('@/components/link', () => ({ default: 'a' }))

const client = new QueryClient()
afterEach(() => {
  cleanup()
  client.clear()
  vi.resetAllMocks()
})

it('keeps saved and cleared feedback when the coach remounts or an older history arrives', async () => {
  const chat = new Conversation({ owner: 'user', t: (key) => key, onChanges: vi.fn(), onComplete: vi.fn() })
  const reply = { id: 'reply', role: 'model', text: 'Hello', turnId: 'turn', canRate: true }
  const history = { messages: [reply] }
  const delayed = Promise.withResolvers<typeof history>()
  const call = vi.mocked(request).mockImplementation(async (url, init) => {
    if (url.endsWith('/Chats')) return { chats: [{ id: 'chat' }] }
    if (url.endsWith('/History')) return history
    if (url.endsWith('/Turns/turn/Feedback') && init?.method === 'PUT') return JSON.parse(String(init.body))
  })
  await chat.open({})
  function Transcript() {
    const state = useSyncExternalStore(chat.subscribe, chat.read)
    return <Messages chat={chat} messages={state.messages} />
  }
  function show() {
    return render(
      <QueryClientProvider client={client}>
        <Transcript />
      </QueryClientProvider>,
    )
  }
  const first = show()
  call.mockReturnValueOnce(delayed.promise)
  const refreshing = chat.refreshHistory()
  fireEvent.click(screen.getByRole('button', { name: 'Assistant.Reason.helpful' }))
  fireEvent.click(await screen.findByLabelText('Assistant.Reason.clear'))
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Good example' } })
  fireEvent.click(screen.getByText('Common.Save'))
  await screen.findByText('Assistant.Thanks')
  first.unmount()
  await chat.open({})
  const second = show()
  const comment = () => screen.getByRole<HTMLTextAreaElement>('textbox').value
  expect(comment()).toBe('Good example')
  expect(screen.getByLabelText<HTMLInputElement>('Assistant.Reason.clear').checked).toBe(true)
  await act(async () => {
    delayed.resolve(history)
    await refreshing
  })
  expect(comment()).toBe('Good example')
  fireEvent.click(screen.getByText('Assistant.Clear'))
  await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull())
  second.unmount()
  await chat.open({})
  show()
  expect(screen.getByRole('button', { name: 'Assistant.Reason.helpful' }).getAttribute('aria-pressed')).toBe(
    'false',
  )
})
