'use client'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, LoaderCircle, X } from 'lucide-react'
import Link from '@/components/link'
import { useRef, type ReactNode } from 'react'
import { useApp } from '@/hooks/use-app'
import { ApiError } from '@/api/request'

export function Modal({
  open,
  close,
  title,
  children,
  wide = false,
  description,
}: {
  open: boolean
  close: () => void
  title: string
  children: ReactNode
  wide?: boolean
  description?: string
}) {
  const { t } = useApp()
  const opener = useRef<HTMLElement | null>(null)
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content
          onOpenAutoFocus={(event) => {
            opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
            const first = (event.target as HTMLElement).querySelector<HTMLElement>(
              'input:not([type=hidden]), textarea, select',
            )
            if (first) {
              event.preventDefault()
              first.focus()
            }
          }}
          onCloseAutoFocus={(event) => {
            // These controlled dialogs can be opened by several different buttons.
            if (opener.current?.isConnected) {
              event.preventDefault()
              opener.current.focus()
            }
          }}
          className={'modal' + (wide ? ' wide' : '')}
          aria-describedby={undefined}
        >
          <div className="row spread">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label={t('Common.Close')}>
              <X />
            </Dialog.Close>
          </div>
          {description && <Dialog.Description className="muted">{description}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Problem({ error, retry }: { error: unknown; retry?: () => void }) {
  const { t } = useApp()
  if (!error) return null
  return (
    <div role="alert" className="problem">
      <AlertCircle size={18} />
      <span>{error instanceof Error ? error.message : String(error)}</span>
      {error instanceof ApiError && error.problem.code === 'language_required' ? (
        <Link className="btn" href="/languages">
          {t('Languages.Pick')}
        </Link>
      ) : retry ? (
        <button onClick={retry} className="btn">
          {t('Client.TryAgain')}
        </button>
      ) : null}
    </div>
  )
}
export function Pending({ error, retry }: { error?: unknown; retry?: () => void }) {
  const { t } = useApp()
  return error ? (
    <Problem error={error} retry={retry} />
  ) : (
    <div role="status" className="pending">
      <LoaderCircle className="animate-spin" />
      <span className="sr-only">{t('Client.Loading')}</span>
    </div>
  )
}
export function PageTitle({
  title,
  subtitle,
  children,
  back,
}: {
  title: string
  subtitle?: ReactNode
  children?: ReactNode
  back?: [string, string]
}) {
  return (
    <>
      {back && (
        <Link className="back" href={back[0]}>
          <ArrowLeft size={16} />
          {back[1]}
        </Link>
      )}
      <header className="page-title">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children && <div className="row wrap">{children}</div>}
      </header>
    </>
  )
}
export function Pager({
  page,
  total,
  size,
  onChange,
}: {
  page: number | string
  total: number | string
  size: number | string
  onChange: (n: number) => void
}) {
  const { t } = useApp()
  const pages = Math.ceil(Number(total) / Number(size))
  const n = Number(page)
  if (pages < 2) return null
  return (
    <nav className="row center pager">
      <button
        className="icon-btn"
        disabled={n <= 1}
        onClick={() => onChange(n - 1)}
        aria-label={t('Common.Previous')}
      >
        <ChevronLeft />
      </button>
      <label>
        {t('Common.PageOf', n, pages)}{' '}
        <select
          className="compact"
          value={n}
          aria-label={t('Common.PageLabel')}
          onChange={(e) => onChange(Number(e.target.value))}
        >
          {Array.from({ length: pages }, (_, i) => (
            <option key={i}>{i + 1}</option>
          ))}
        </select>
      </label>
      <button
        className="icon-btn"
        disabled={n >= pages}
        onClick={() => onChange(n + 1)}
        aria-label={t('Common.Next')}
      >
        <ChevronRight />
      </button>
    </nav>
  )
}
export function Confirm({
  title,
  description,
  onConfirm,
  onCancel,
  pending,
  error,
}: {
  title: string
  description: string
  onConfirm: () => void
  onCancel: () => void
  pending: boolean
  error?: unknown
}) {
  const { t } = useApp()
  return (
    <Modal
      open
      close={() => {
        if (!pending) onCancel()
      }}
      title={title}
      description={description}
    >
      <Problem error={error} />
      <div className="row end">
        <button className="btn" disabled={pending} onClick={onCancel}>
          {t('Common.Cancel')}
        </button>
        <button className="btn danger" disabled={pending} onClick={onConfirm}>
          {t('Common.Delete')}
        </button>
      </div>
    </Modal>
  )
}
