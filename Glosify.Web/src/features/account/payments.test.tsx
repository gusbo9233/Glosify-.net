// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { fireEvent, cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Payments, Confirmation, checkoutUrl } from './payments'
import * as api from '@/api/generated/client'

const app = vi.hoisted(() => ({
  session: { paymentsEnabled: true },
  culture: 'en-GB',
  t: (key: string, ...args: unknown[]) => [key, ...args].join(' '),
}))
vi.mock('@/hooks/use-app', () => ({ useApp: () => app }))
vi.mock('@/components/link', () => ({
  default: ({ children, href }: { children: ReactNode; href: string }) => <a href={href}>{children}</a>,
}))
vi.mock('@/api/generated/client', () => ({
  getApiWebPayments: vi.fn(),
  postApiWebPaymentsCheckout: vi.fn(),
  getApiWebPaymentsSuccess: vi.fn(),
}))

const pack = { key: 'basic', credits: 12000, displayName: 'Basic', displayPrice: '99 SEK' }
const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
function show(content: ReactNode) {
  return render(<QueryClientProvider client={client}>{content}</QueryClientProvider>)
}

afterEach(() => {
  cleanup()
  client.clear()
  vi.clearAllMocks()
  app.session.paymentsEnabled = true
})

describe('credit checkout', () => {
  it('does not present a purchase button for a disabled catalogue', async () => {
    vi.mocked(api.getApiWebPayments).mockResolvedValueOnce({ isEnabled: false, packages: [pack] })
    show(<Payments />)
    await screen.findByText('Payments.NotAvailable')
    expect(screen.queryByRole('button')).toBeNull()
    expect(api.postApiWebPaymentsCheckout).not.toHaveBeenCalled()
  })
  it('keeps the packages visible and permits a retry when a link is invalid', async () => {
    vi.mocked(api.getApiWebPayments).mockResolvedValueOnce({ isEnabled: true, packages: [pack] })
    let finish!: (result: api.CheckoutLink) => void
    vi.mocked(api.postApiWebPaymentsCheckout).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve
        }),
    )
    show(<Payments />)
    await screen.findByText('Payments.CreditCount 12,000')
    screen.getByText('99 SEK')
    const checkout = screen.getByRole<HTMLButtonElement>('button', { name: 'Payments.ContinueCheckout' })
    fireEvent.click(checkout)
    await waitFor(() => expect(checkout.disabled).toBe(true))
    expect(api.postApiWebPaymentsCheckout).toHaveBeenCalledWith({ packageKey: 'basic' })
    finish({ url: 'https://example.invalid/' })
    expect((await screen.findByRole('alert')).textContent).toContain('Payments.InvalidLink')
    expect(checkout.disabled).toBe(false)
    expect(api.postApiWebPaymentsCheckout).toHaveBeenCalledTimes(1)
  })
  it('accepts hosted checkout links', () => {
    const link = 'https://checkout.stripe.com/c/pay/cs_test_example#example'
    expect(checkoutUrl(link)).toBe(link)
  })
  it.each([
    'https://checkout.stripe.com.example.invalid',
    'https://checkout.stripe.com:9000',
    'http://checkout.stripe.com',
    'https://name@checkout.stripe.com',
    'blob:https://checkout.stripe.com/abc',
    '/relative',
    '',
  ])('declines other destinations (%s)', (url) => {
    expect(checkoutUrl(url)).toBeNull()
  })
  it.each([
    [true, ''],
    [false, 'cs_example'],
  ] as const)('does not reconcile without an enabled session', async (enabled, id) => {
    app.session.paymentsEnabled = enabled
    show(<Confirmation id={id} />)
    await screen.findByText('Payments.AwaitingOrFailed')
    expect(api.getApiWebPaymentsSuccess).not.toHaveBeenCalled()
    expect(screen.queryByRole('button')).toBeNull()
  })
  it.each([true, false])(
    'refreshes balances after confirmation, including a repeat confirmation (new grant: %s)',
    async (wasFulfilled) => {
      client.setQueryData(['balance'], { availableCredits: 12 })
      client.setQueryData(['usage'], {})
      const status = vi
        .mocked(api.getApiWebPaymentsSuccess)
        .mockResolvedValueOnce({ isPaid: false, wasFulfilled: false })
        .mockResolvedValueOnce({ isPaid: true, wasFulfilled })
      show(<Confirmation id="cs_example" />)
      await screen.findByText('Payments.Processing')
      expect(client.getQueryState(['balance'])?.isInvalidated).toBe(false)
      expect(status).toHaveBeenCalledWith({ session_id: 'cs_example' }, { signal: expect.anything() })
      fireEvent.click(screen.getByRole('button', { name: 'Client.TryAgain' }))
      await screen.findByText('Payments.CreditsReady')
      expect(status).toHaveBeenCalledTimes(2)
      expect(screen.queryByRole('button')).toBeNull()
      expect(client.getQueryState(['balance'])?.isInvalidated).toBe(true)
      expect(client.getQueryState(['usage'])?.isInvalidated).toBe(true)
      expect(api.postApiWebPaymentsCheckout).not.toHaveBeenCalled()
    },
  )
})
