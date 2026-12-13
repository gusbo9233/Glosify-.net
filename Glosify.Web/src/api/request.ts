import { problemMessage } from '@engines/shared/errors'

export type Problem = {
  status?: number
  title?: string
  detail?: string
  error?: string
  code?: string
  errors?: Record<string, string[]>
  canonicalJson?: string
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public problem: Problem,
  ) {
    super(
      Object.values(problem.errors ?? {})
        .flat()
        .join(' ') ||
        problemMessage(problem) ||
        `Request failed (${status})`,
    )
  }
}

let verification: Promise<string> | undefined
export function token() {
  return (verification ??= request<{ token: string }>('/api/web/session/antiforgery')
    .then(({ token }) => {
      if (!token) throw new Error('Missing verification token. Reload the page and try again.')
      return token
    })
    .catch((error) => {
      verification = undefined
      throw error
    }))
}

// Identity transitions use full navigation. Never replay a failed mutation automatically.
export async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  if (
    !url.startsWith('/api/web/') ||
    !new URL(url, 'https://local.invalid').pathname.startsWith('/api/web/')
  ) {
    throw new Error('Expected a local browser API path.')
  }
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS'].includes((init.method ?? 'GET').toUpperCase())) {
    headers.set('RequestVerificationToken', await token())
    if (init.body instanceof FormData) headers.delete('Content-Type')
    else if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(url, {
    ...init,
    headers,
    credentials: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const problem = body && typeof body === 'object' ? body : {}
    if (response.status === 401 || response.status === 400) verification = undefined
    if (response.status === 401) window.dispatchEvent(new Event('session-expired'))
    throw new ApiError(response.status, problem)
  }
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    // Chromium can expose an empty stream and cancel the request if it goes unread.
    await response.text()
    return undefined as T
  }
  if (response.headers.get('content-type')?.includes('json')) return response.json()
  throw new Error('Expected a JSON response. Reload and try again.')
}
