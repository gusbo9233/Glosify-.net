import { expect, it, vi } from 'vitest'
import { request } from '@/api/request'
import { Conversation } from './conversation'

vi.mock('@/api/request', () => ({ request: vi.fn() }))

it.each([
  [undefined, ''],
  ['pl', 'pl'],
])('sends the displayed language (%s) even when unset', async (language, expected) => {
  const chat = new Conversation({
    owner: 'user',
    language,
    t: (key) => key,
    onChanges: vi.fn(),
    onComplete: vi.fn(),
  })
  const send = vi.mocked(request).mockRejectedValueOnce(new Error('Language changed'))
  await expect(chat.runs.start('thread', { message: 'Hello' })).rejects.toThrow('Language changed')
  const body = JSON.parse(String(send.mock.lastCall?.[1]?.body))
  expect(body.request.expectedLanguageCode).toBe(expected)
})
