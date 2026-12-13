'use client'
import { LanguagePair } from '@/components/language-pair'
import { useState, type DragEvent } from 'react'
import Link from '@/components/link'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  ChevronRight,
  FileJson,
  Folder,
  FolderInput,
  FolderPlus,
  NotebookPen,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react'
import * as api from '@/api/generated/client'
import { Actions, Choice } from '@/components/menu'
import { Confirm, Modal, PageTitle, Pending, Problem } from '@/components/ui'
import { GuestLibrary } from '@/components/guest'
import { useApp, useLanguages } from '@/hooks/use-app'
import { useLibrary, useRefreshLearning, breadcrumb, folderPath } from './query'
import { ImportDialog } from './import-dialog'

type DialogState =
  | { kind: 'newQuiz' | 'newFolder' | 'import' }
  | { kind: 'move' | 'deleteQuiz'; quiz: api.QuizSummaryDto }
  | { kind: 'rename' | 'deleteFolder'; collection: api.CollectionDto }

export function QuizLibrary({ folder = null, guest = false }: { folder?: string | null; guest?: boolean }) {
  const { t } = useApp()
  return guest ? (
    <GuestLibrary title={t('Nav.Quizzes')} icon={NotebookPen} action={t('Quiz.NewQuiz')} section="quiz" />
  ) : (
    <PersonalLibrary folder={folder} />
  )
}

function PersonalLibrary({ folder }: { folder: string | null }) {
  const {
    t,
    session: { language },
    notify,
    languageName,
  } = useApp()
  const library = useLibrary(folder)
  const [dialog, open] = useState<DialogState>()
  const refresh = useRefreshLearning()
  const move = useMutation({
    mutationFn: ({ id, target }: { id: string; target: string | null }) =>
      api.putApiWebQuizzesIdCollection(id, { collectionId: target }),
    onSuccess: async () => {
      await refresh()
      open(undefined)
      notify(t('Quiz.Moved'))
    },
  })
  const remove = useMutation({
    mutationFn: async () => {
      if (dialog?.kind === 'deleteFolder') await api.deleteApiWebQuizzesCollectionsId(dialog.collection.id)
      else if (dialog?.kind === 'deleteQuiz') await api.deleteApiWebQuizzesId(dialog.quiz.id)
    },
    onSuccess: async () => {
      await refresh()
      open(undefined)
    },
  })
  if (!library.data) return <Pending error={library.error} retry={library.refetch} />
  const { collections, quizzes, wordCounts, importPrompt } = library.data
  const crumbs = breadcrumb(collections, folder)
  const current = crumbs.at(-1)
  const folders = collections
    .filter((c) => c.parentCollectionId === folder)
    .sort((a, b) => a.name.localeCompare(b.name))
  const items = quizzes
    .filter((q) => q.collectionId === folder)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  function close() {
    open(undefined)
    remove.reset()
    move.reset()
  }
  function drop(event: DragEvent, target: string | null) {
    event.preventDefault()
    const id = event.dataTransfer.getData('application/glosify-quiz')
    if (items.some((q) => q.id === id) && target !== folder && !move.isPending) move.mutate({ id, target })
  }
  return (
    <div className="stack spacious">
      {folder && (
        <nav className="row wrap crumbs" aria-label={t('Quiz.Library')}>
          <Link href="/quizzes" onDragOver={(e) => e.preventDefault()} onDrop={(e) => drop(e, null)}>
            {t('Nav.Quizzes')}
          </Link>
          {crumbs.map((c) => (
            <span className="row" key={c.id}>
              <ChevronRight size={15} />
              <Link
                href={folderPath(c.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => drop(e, c.id)}
              >
                {c.name}
              </Link>
            </span>
          ))}
        </nav>
      )}
      <PageTitle
        title={current?.name ?? t('Nav.Quizzes')}
        subtitle={t('Quiz.ShowingLanguage', languageName(language!.name))}
      >
        <button className="btn" onClick={() => open({ kind: 'import' })}>
          <FileJson />
          {t('Quiz.JsonImport')}
        </button>
        <button className="btn" onClick={() => open({ kind: 'newFolder' })}>
          <FolderPlus />
          {t('Quiz.NewCollection')}
        </button>
        <button className="btn primary" onClick={() => open({ kind: 'newQuiz' })}>
          <Plus />
          {t('Quiz.NewQuiz')}
        </button>
      </PageTitle>
      <Problem error={library.error} retry={library.refetch} />
      <Problem
        error={
          dialog ? null : move.error instanceof TypeError ? new Error(t('Client.MoveQuizFailed')) : move.error
        }
      />
      {folders.length > 0 && (
        <section className="stack">
          <h2>{t('Quiz.Collections')}</h2>
          <div className="folder-grid">
            {folders.map((c) => {
              const nested = collections.filter((child) => child.parentCollectionId === c.id).length
              const count = quizzes.filter((q) => q.collectionId === c.id).length
              return (
                <div
                  key={c.id}
                  className="panel link-panel row"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => drop(e, c.id)}
                >
                  <Link href={folderPath(c.id)} className="row grow">
                    <span className="tile-icon folder-icon">
                      <Folder />
                    </span>
                    <div>
                      <h3>{c.name}</h3>
                      <p className="muted">
                        {count} {t(count === 1 ? 'Quiz.QuizOne' : 'Quiz.QuizMany')}
                        {nested ? ' · ' + t('Quiz.NestedCount', nested) : ''}
                      </p>
                    </div>
                  </Link>
                  <Actions title={t('Quiz.ItemActions', c.name)}>
                    <Choice icon={Pencil} onSelect={() => open({ kind: 'rename', collection: c })}>
                      {t('Common.Edit')}
                    </Choice>
                    <Choice
                      danger
                      disabled={nested > 0}
                      icon={Trash2}
                      onSelect={() => open({ kind: 'deleteFolder', collection: c })}
                    >
                      {t('Common.Delete')}
                    </Choice>
                  </Actions>
                </div>
              )
            })}
          </div>
        </section>
      )}
      {items.length > 0 && (
        <section className="stack">
          <div>
            <h2>{t('Quiz.YourQuizzes')}</h2>
            {folders.length > 0 && <p className="muted">{t('Quiz.DragHelp')}</p>}
          </div>
          <div className="panel list-panel">
            {items.map((q) => (
              <article
                key={q.id}
                className="row list-line"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('application/glosify-quiz', q.id)
                }}
              >
                <Link href={'/quizzes/' + q.id} className="row grow">
                  <span className="tile-icon">
                    <NotebookPen />
                  </span>
                  <div>
                    <h3>{q.name}</h3>
                    <p className="muted">
                      {language!.isLanguageLearning ? (
                        <LanguagePair source={q.sourceLanguage} target={q.targetLanguage} />
                      ) : (
                        'Freestyle'
                      )}{' '}
                      · {wordCounts[q.id] ?? 0}{' '}
                      {language!.isLanguageLearning ? t('Settings.WordsLower') : t('Quiz.PromptsLower')}
                    </p>
                  </div>
                </Link>
                <Link
                  className="btn small study-shortcut"
                  title={t('Settings.StartQuiz')}
                  aria-label={t('Settings.StartQuiz') + ' ' + q.name}
                  href={'/quizzes/' + q.id + '/settings'}
                >
                  <Play />
                  <span>{t('Home.Start')}</span>
                </Link>
                <Actions title={t('Quiz.ItemActions', q.name)}>
                  <Choice icon={FolderInput} onSelect={() => open({ kind: 'move', quiz: q })}>
                    {t('Quiz.Move')}
                  </Choice>
                  <Choice danger icon={Trash2} onSelect={() => open({ kind: 'deleteQuiz', quiz: q })}>
                    {t('Quiz.Delete')}
                  </Choice>
                </Actions>
              </article>
            ))}
          </div>
        </section>
      )}
      {!folders.length && !items.length && (
        <div className="panel empty">
          <span className="tile-icon">
            <NotebookPen />
          </span>
          <h2>{t('Quiz.EmptyTitle')}</h2>
          <p>{t('Quiz.EmptyText')}</p>
          <button className="text-link" onClick={() => open({ kind: 'newQuiz' })}>
            {t('Quiz.CreateQuiz')} <ArrowRight size={16} />
          </button>
        </div>
      )}
      {dialog && (dialog.kind === 'newQuiz' || dialog.kind === 'newFolder' || dialog.kind === 'rename') && (
        <CreateDialog
          parent={folder}
          quiz={dialog.kind === 'newQuiz'}
          edit={dialog.kind === 'rename' ? dialog.collection : undefined}
          close={close}
        />
      )}
      {dialog?.kind === 'import' && (
        <ImportDialog
          prompt={importPrompt}
          folder={folder}
          destination={current?.name ?? t('Quiz.JsonImportTopLevel')}
          close={close}
        />
      )}
      {dialog?.kind === 'move' && (
        <Modal open title={t('Quiz.MoveNamed', dialog.quiz.name)} close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              move.mutate({
                id: dialog.quiz.id,
                target: String(new FormData(e.currentTarget).get('target')) || null,
              })
            }}
          >
            <label className="field">
              {t('Quiz.Collections')}
              <select name="target" defaultValue={folder ?? ''}>
                <option value="">{t('Quiz.Library')}</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {breadcrumb(collections, c.id)
                      .map((a) => a.name)
                      .join(' / ')}
                  </option>
                ))}
              </select>
            </label>
            <Problem error={move.error} />
            <button className="btn primary" disabled={move.isPending}>
              <FolderInput />
              {t('Quiz.Move')}
            </button>
          </form>
        </Modal>
      )}
      {(dialog?.kind === 'deleteQuiz' || dialog?.kind === 'deleteFolder') && (
        <Confirm
          title={t('Quiz.DeleteNamed', 'quiz' in dialog ? dialog.quiz.name : dialog.collection.name)}
          description={dialog.kind === 'deleteQuiz' ? t('Quiz.DeleteConfirm') : t('Quiz.CollectionRemoval')}
          onConfirm={() => remove.mutate()}
          onCancel={close}
          error={remove.error}
          pending={remove.isPending}
        />
      )}
    </div>
  )
}

const fields = z.object({
  name: z.string().trim().min(1).max(120),
  sourceLanguage: z.string().trim().min(1).max(64),
})

function CreateDialog({
  parent,
  quiz,
  edit,
  close,
}: {
  parent: string | null
  quiz: boolean
  edit?: api.CollectionDto
  close: () => void
}) {
  const { t, session, notify, languageName } = useApp()
  const router = useRouter()
  const refresh = useRefreshLearning()
  const language = session.language!
  const options = useLanguages()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof fields>>({
    resolver: zodResolver(fields),
    defaultValues: {
      name: edit?.name ?? '',
      sourceLanguage: language.isLanguageLearning
        ? language.code === 'en'
          ? 'Spanish'
          : 'English'
        : 'Freestyle',
    },
  })
  const create = useMutation({
    mutationFn: async ({ name, sourceLanguage }: z.infer<typeof fields>) => {
      if (quiz)
        return api.postApiWebQuizzes({
          name,
          sourceLanguage,
          targetLanguage: language.name,
          collectionId: parent,
        })
      if (edit) await api.putApiWebQuizzesCollectionsId(edit.id, { name })
      else await api.postApiWebQuizzesCollections({ name, parentCollectionId: parent })
      notify(edit ? name : t('Quiz.CollectionCreated', name))
    },
    onSuccess: async (data) => {
      await refresh()
      close()
      if (data) router.push('/quizzes/' + data.id)
    },
  })
  return (
    <Modal
      open
      close={() => {
        if (!create.isPending) close()
      }}
      title={
        edit
          ? t('Common.Edit') + ' · ' + edit.name
          : t(quiz ? 'Quiz.CreateNewQuiz' : 'Quiz.CreateNewCollection')
      }
    >
      <form className="stack" onSubmit={handleSubmit((value) => create.mutate(value))}>
        <label className="field">
          {t(quiz ? 'Quiz.Name' : 'Quiz.CollectionName')}
          <input
            {...register('name')}
            required
            maxLength={120}
            placeholder={t(quiz ? 'Quiz.NameExample' : 'Quiz.CollectionExample')}
          />
          {errors.name && <span role="alert">{errors.name.message}</span>}
        </label>
        {quiz && language.isLanguageLearning && (
          <div className="grid-2">
            <label className="field">
              {t('Quiz.SourceLanguage')}
              {options.data ? (
                <select {...register('sourceLanguage')} required>
                  {options.data
                    .filter((l) => l.isLanguageLearning)
                    .map((l) => (
                      <option value={l.name} key={l.code}>
                        {languageName(l.name)}
                      </option>
                    ))}
                </select>
              ) : (
                <Pending error={options.error} retry={options.refetch} />
              )}
            </label>
            <label className="field">
              {t('Quiz.TargetLanguage')}
              <input disabled value={languageName(language.name)} />
            </label>
          </div>
        )}
        <Problem error={create.error} />
        <div className="row end">
          <button className="btn" type="button" onClick={close} disabled={create.isPending}>
            {t('Common.Cancel')}
          </button>
          <button
            className="btn primary"
            disabled={create.isPending || !!(quiz && language.isLanguageLearning && !options.data)}
          >
            {t(edit ? 'Common.Save' : quiz ? 'Quiz.CreateQuiz' : 'Quiz.CreateCollection')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
