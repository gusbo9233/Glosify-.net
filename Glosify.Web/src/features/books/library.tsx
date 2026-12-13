'use client'
import { useEffect, useRef, useState } from 'react'
import Link from '@/components/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpenText, FileUp, Plus, Trash2, Upload } from 'lucide-react'
import { renderPreviews } from '@engines/books/books-library'
import {
  deleteApiWebBooksId,
  getApiWebBooks,
  getGetApiWebBooksIdFileUrl,
  postApiWebBooks,
  type ReaderBook,
} from '@/api/generated/client'
import { GuestNotice } from '@/components/guest'
import { Confirm, PageTitle, Pending, Problem } from '@/components/ui'
import { useApp, useSample } from '@/hooks/use-app'

export function Books() {
  const { session } = useApp()
  return session.userId ? <Shelf /> : <SampleShelf />
}

function useCovers(books: unknown) {
  const shelf = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!shelf.current) return
    const events = new AbortController()
    void renderPreviews(Array.from(shelf.current.querySelectorAll('canvas')), events.signal)
    return () => events.abort()
  }, [books])
  return shelf
}

function Cover({ url }: { url: string }) {
  return (
    <div className="book-thumb">
      <div>
        <BookOpenText aria-hidden />
        <canvas aria-hidden data-pdf-url={url} />
      </div>
    </div>
  )
}

function SampleShelf() {
  const { t, login, languageName } = useApp()
  const sample = useSample()
  const shelf = useCovers(sample.data)
  return (
    <section className="stack spacious">
      <PageTitle title={t('Books.Title')}>
        <button className="btn primary" onClick={() => login('/books')}>
          <Plus />
          {t('Books.UploadPdf')}
        </button>
      </PageTitle>
      <GuestNotice section="books" />
      {sample.data ? (
        <div className="book-shelf" ref={shelf}>
          <article className="panel book-tile">
            <Link href="/preview/books/sample" aria-label={t('Books.Read', sample.data.title)}>
              <Cover url={sample.data.pdfUrl} />
              <h3 dir="auto">{sample.data.title}</h3>
              <small className="muted">
                {t('Common.Preview')} · {languageName(sample.data.language)}
              </small>
            </Link>
          </article>
        </div>
      ) : (
        <Pending error={sample.error} retry={sample.refetch} />
      )}
    </section>
  )
}

function Shelf() {
  const { session, t, culture, notify, languageName } = useApp()
  const language = session.language?.isLanguageLearning ? session.language.name : ''
  const query = useQuery({ queryKey: ['books'], queryFn: ({ signal }) => getApiWebBooks({ signal }) })
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [remove, setRemove] = useState<ReaderBook>()
  const upload = useMutation({
    mutationFn: async (file?: File) => {
      if (!file) throw new Error(t('Books.UploadRequired'))
      if (!file.size || file.size > 25 * 1024 * 1024 || !file.name.toLowerCase().endsWith('.pdf'))
        throw new Error(t('Books.UploadInvalid'))
      return postApiWebBooks({ file })
    },
    onSuccess: (book) => {
      if (input.current) input.current.value = ''
      notify(t('Books.Uploaded', book.title))
      void client.invalidateQueries({ queryKey: ['books'] })
    },
  })
  const deletion = useMutation({
    mutationFn: (book: ReaderBook) => deleteApiWebBooksId(book.id),
    onSuccess: (_, book) => {
      setRemove(undefined)
      notify(t('Books.Deleted', book.title))
      client.removeQueries({ queryKey: ['book', book.id] })
      void client.invalidateQueries({ queryKey: ['books'] })
    },
  })
  const shelf = useCovers(query.data)
  return (
    <div className="stack spacious">
      <PageTitle
        title={language ? t('Books.LanguageTitle', languageName(language)) : t('Books.Title')}
        subtitle={t('Books.HeroText')}
      />
      <form
        className="panel row spread wrap book-upload"
        onSubmit={(e) => {
          e.preventDefault()
          if (!upload.isPending) upload.mutate(input.current?.files?.[0])
        }}
      >
        <span className="tile-icon">
          <FileUp />
        </span>
        <div>
          <h3>{t('Books.UploadPdf')}</h3>
          <small className="muted">{t('Books.PdfLimit')}</small>
        </div>
        <input
          className="grow"
          type="file"
          aria-label={t('Books.ChoosePdf')}
          required
          ref={input}
          accept=".pdf,application/pdf"
          disabled={upload.isPending}
          onChange={() => upload.reset()}
        />
        <button className="btn primary" disabled={upload.isPending}>
          <Upload />
          {upload.isPending ? t('Client.Loading') : t('Books.AddLibrary')}
        </button>
        <Problem error={upload.error} />
      </form>
      {query.data ? (
        <section className="stack">
          <h2>{t('Books.OnShelf', query.data.length)}</h2>
          {!query.data.length ? (
            <div className="empty panel">
              <BookOpenText />
              <h3>{t('Books.ShelfReady')}</h3>
              <p>{t('Books.EmptyText')}</p>
            </div>
          ) : (
            <div className="book-shelf" ref={shelf}>
              {query.data.map((book) => (
                <article className="panel book-tile" key={book.id}>
                  <Link href={'/books/' + book.id} aria-label={t('Books.Read', book.title)}>
                    <Cover url={getGetApiWebBooksIdFileUrl(book.id)} />
                    <h3 dir="auto">{book.title}</h3>
                    <small className="muted">
                      {t(
                        Number(book.pageCount) === 1 ? 'Books.PageCountOne' : 'Books.PageCountMany',
                        book.pageCount,
                      )}{' '}
                      · {new Date(book.createdAt).toLocaleDateString(culture, { timeZone: 'UTC' })}
                    </small>
                    {book.processingMessage && <p>{book.processingMessage}</p>}
                  </Link>
                  <button
                    className="icon-btn delete-book"
                    aria-label={t('Books.Delete', book.title)}
                    onClick={() => {
                      deletion.reset()
                      setRemove(book)
                    }}
                  >
                    <Trash2 />
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : (
        <Pending error={query.error} retry={query.refetch} />
      )}
      {remove && (
        <Confirm
          title={t('Books.Delete', remove.title)}
          description={t('Books.DeleteConfirm', remove.title)}
          pending={deletion.isPending}
          onCancel={() => setRemove(undefined)}
          onConfirm={() => deletion.mutate(remove)}
          error={deletion.error}
        />
      )}
    </div>
  )
}
