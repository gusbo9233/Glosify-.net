import { beforeEach, describe, it, expect, vi } from 'vitest'

describe('same-origin browser API', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.stubGlobal('window', new EventTarget())
  })

  it.each([
    [{ detail: 'Details', title: 'Title', error: 'Legacy' }, 'Details'],
    [{ title: 'Title', error: 'Legacy' }, 'Title'],
    [{ error: 'Legacy' }, 'Legacy'],
    [{}, 'Request failed (409)'],
  ] as const)('uses the Problem Details message order for %j', async (problem, expected) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(problem, { status: 409 })))
    const { request } = await import('./request')
    await expect(request('/api/web/quizzes')).rejects.toMatchObject({ message: expected })
  })

  it('shares one token across simultaneous writes and never caches the responses', async () => {
    const fetcher = vi.fn<typeof fetch>(async (url) =>
      String(url).endsWith('/antiforgery')
        ? Response.json({ token: 'proof' })
        : new Response(null, { status: 204 }),
    )
    vi.stubGlobal('fetch', fetcher)
    const { request } = await import('./request')
    const path = '/api/web/quizzes'
    await Promise.all(
      ['POST', 'PUT', 'PATCH', 'DELETE'].map((method) => request(path, { method, body: '{}' })),
    )
    expect(fetcher).toHaveBeenCalledTimes(5)
    expect(fetcher.mock.calls[0][0]).toBe('/api/web/session/antiforgery')
    for (const [url, init] of fetcher.mock.calls) {
      expect(init).toMatchObject({ credentials: 'same-origin', cache: 'no-store', redirect: 'error' })
      const headers = new Headers(init?.headers)
      expect(headers.get('RequestVerificationToken')).toBe(url === path ? 'proof' : null)
      if (url === path) expect(headers.get('Content-Type')).toBe('application/json')
    }
  })

  it('lets the browser choose the multipart boundary for an upload', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ token: 'proof' }))
      .mockResolvedValueOnce(Response.json({ id: 'abc' }))
    vi.stubGlobal('fetch', fetcher)
    const { request } = await import('./request')
    const body = new FormData()
    body.append('file', new Blob(['contents']), 'sample.pdf')
    await expect(
      request('/api/web/books', { method: 'POST', headers: { 'Content-Type': 'multipart/form-data' }, body }),
    ).resolves.toEqual({ id: 'abc' })
    const options = fetcher.mock.calls[1][1]
    expect(options?.body).toBe(body)
    expect(new Headers(options?.headers).get('Content-Type')).toBeNull()
  })

  it.each([204, 200])('finishes reading an empty %i response before returning', async (status) => {
    const response = new Response(null, { status, headers: status === 200 ? { 'Content-Length': '0' } : {} })
    const read = vi.spyOn(response, 'text')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))
    const { request } = await import('./request')
    await expect(request('/api/web/quizzes')).resolves.toBeUndefined()
    expect(read).toHaveBeenCalledOnce()
  })

  it.each([401, 400, 409, 429, 500])(
    'surfaces Problem Details and never replays a %i response',
    async (status) => {
      const problem = { status, title: 'Save failed', errors: { Name: ['Use a shorter name.'] } }
      const fetcher = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(Response.json({ token: 'proof' }))
        .mockResolvedValueOnce(Response.json(problem, { status }))
        .mockResolvedValueOnce(Response.json({ token: 'next-proof' }))
      vi.stubGlobal('fetch', fetcher)
      const { request, token } = await import('./request')
      const expire = vi.fn()
      window.addEventListener('session-expired', expire)
      await expect(request('/api/web/anki/rate', { method: 'POST' })).rejects.toMatchObject({
        status,
        problem,
        message: 'Use a shorter name.',
      })
      expect(expire).toHaveBeenCalledTimes(status === 401 ? 1 : 0)
      expect(fetcher).toHaveBeenCalledTimes(2)
      expect(await token()).toBe(status === 401 || status === 400 ? 'next-proof' : 'proof')
    },
  )

  it('never sends a mutation without a usable verification token', async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({}))
      .mockResolvedValueOnce(Response.json({ token: 'next' }))
    vi.stubGlobal('fetch', fetcher)
    const { request, token } = await import('./request')
    await expect(request('/api/web/languages', { method: 'DELETE' })).rejects.toThrow(
      'Missing verification token',
    )
    expect(fetcher).toHaveBeenCalledTimes(1)
    await expect(token()).resolves.toEqual('next')
  })

  it.each([
    'https://outside.invalid',
    '//outside.invalid',
    '/api/game',
    '/api/web/../auth',
    '/api/web/%2e%2e/session',
  ])('rejects %s before asking for a token', async (url) => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    const { request } = await import('./request')
    await expect(request(url, { method: 'POST' })).rejects.toThrow('local browser API path')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('does not interpret authentication HTML as a saved change', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('<p>Log in</p>')))
    const { request } = await import('./request')
    await expect(request('/api/web/anki')).rejects.toThrow('Expected a JSON response')
  })
})
