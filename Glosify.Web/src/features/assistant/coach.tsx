'use client'
import { imageTypes, imageIssue } from '@/lib/quiz-image'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowUp,
  Camera,
  History,
  MessageCircle,
  MessageSquarePlus,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp, useCoach } from '@/hooks/use-app'
import { Confirm, Modal, Problem } from '@/components/ui'
import { quizOptionText } from '@engines/assistant/context-options'
import { Conversation } from './conversation'
import { Messages } from './messages'
import { useLearningUpdates } from './learning-updates'

declare global {
  interface WindowEventMap {
    'assistant:avatar': CustomEvent<{ conversationId: string; quiz?: boolean }>
    'assistant:avatar-ended': CustomEvent<{ conversationId: string }>
  }
}

type ChatProps = { chat: Conversation }

export function Coach() {
  const { session, t } = useApp()
  const { open, hide, attachment, show, context } = useCoach()
  const path = usePathname()
  const client = useQueryClient()
  const [chat] = useState(
    () =>
      new Conversation({
        owner: session.userId!,
        language: session.language?.code,
        t,
        onChanges: (detail) => window.dispatchEvent(new CustomEvent('assistant:changes', { detail })),
        onComplete: () => {
          for (const key of ['usage', 'balance']) void client.invalidateQueries({ queryKey: [key] })
        },
      }),
  )
  useLearningUpdates(session.userId!)
  const [history, showHistory] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const state = useSyncExternalStore(chat.subscribe, chat.read, chat.read)
  const previousPath = useRef(path)
  useEffect(() => {
    if (path !== previousPath.current) {
      previousPath.current = path
      hide()
    }
  }, [path, hide])
  useEffect(() => {
    chat.connect()
    const handle = ({ detail }: WindowEventMap['assistant:avatar']) =>
      show({
        avatarConversationId: detail.conversationId,
        draft: detail.quiz ? t('Assistant.FromConversation') : undefined,
      })
    const ended = ({ detail }: WindowEventMap['assistant:avatar-ended']) =>
      chat.endAvatar(detail.conversationId)
    window.addEventListener('assistant:avatar', handle)
    window.addEventListener('assistant:avatar-ended', ended)
    return () => {
      chat.disconnect()
      window.removeEventListener('assistant:avatar', handle)
      window.removeEventListener('assistant:avatar-ended', ended)
    }
  }, [chat, show, t])
  useEffect(() => {
    if (!open) return
    window.dispatchEvent(new CustomEvent('assistant:opened'))
    void chat.open(useCoach.getState().context, attachment)
  }, [chat, open, attachment])
  const newChat = async () => {
    if (!state.contextReady || state.creating) return
    showHistory(false)
    await chat.newChat()
    input.current?.focus()
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          hide()
          showHistory(false)
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil coach-veil" />
        <Dialog.Content
          className="coach"
          aria-describedby={undefined}
          data-assistant-panel
          data-assistant-window
          data-assistant-initialized={state.initialized}
          data-quiz-id={state.context.quiz}
          onOpenAutoFocus={(e) => {
            e.preventDefault()
            input.current?.focus()
          }}
        >
          <header className="row spread">
            <Dialog.Title className="row">
              <Sparkles size={20} />
              {t('Home.Coach')}
            </Dialog.Title>
            <div className="row">
              <button
                className="icon-btn"
                data-assistant-tab={history ? 'chat' : 'chats'}
                aria-label={history ? t('Assistant.Chat') : t('Assistant.PreviousChats')}
                title={history ? t('Assistant.Chat') : t('Assistant.PreviousChats')}
                onClick={() => showHistory(!history)}
              >
                {history ? <MessageCircle /> : <History />}
              </button>
              <button
                className="icon-btn"
                aria-label={t('Assistant.NewChat')}
                title={t('Assistant.NewChat')}
                data-assistant-new-chat
                data-assistant-reset
                disabled={!state.contextReady || state.creating}
                onClick={newChat}
              >
                <MessageSquarePlus />
              </button>
              <Dialog.Close className="icon-btn" aria-label={t('Assistant.Close')} data-assistant-close>
                <X />
              </Dialog.Close>
            </div>
          </header>
          <div data-assistant-pane="chats" hidden={!history}>
            <HistoryList chat={chat} onSelect={() => showHistory(false)} />
          </div>
          <div data-assistant-pane="chat" hidden={history}>
            <Messages
              key={state.thread}
              chat={chat}
              messages={state.messages}
              run={state.run}
              label={context.label}
            />
            <div
              hidden={!state.status}
              data-assistant-status
              role={state.error ? 'alert' : 'status'}
              className={'coach-status' + (state.error ? ' failed' : '')}
            >
              {state.status}
              {state.error && !state.ready && (
                <button
                  className="text-link"
                  onClick={() =>
                    state.thread ? chat.select(state.thread) : chat.open(useCoach.getState().context)
                  }
                >
                  {t('Client.TryAgain')}
                </button>
              )}
            </div>
            <form
              className="coach-form"
              data-assistant-form
              onSubmit={async (e) => {
                e.preventDefault()
                const { context, attachment } = useCoach.getState()
                await chat.send({ ...context, focusedWordId: attachment?.focusedWordId })
                if (
                  chat.read().thread === state.thread &&
                  document.activeElement?.closest('[data-assistant-form]')
                )
                  input.current?.focus()
              }}
            >
              <Pickers chat={chat} />
              <div className="coach-input">
                <textarea
                  required
                  data-assistant-textarea
                  ref={input}
                  dir="auto"
                  maxLength={50000}
                  rows={3}
                  aria-label={t('Assistant.Placeholder')}
                  placeholder={t('Assistant.Placeholder')}
                  value={state.draft}
                  onChange={(e) => chat.edit(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && state.ready) {
                      e.preventDefault()
                      e.currentTarget.form?.requestSubmit()
                    }
                  }}
                />
                <div className="row spread">
                  {state.context.quiz && (
                    <Picture chat={chat} quiz={state.context.quiz} key={state.thread + state.context.quiz} />
                  )}
                  <button
                    className="icon-btn primary"
                    type="submit"
                    data-assistant-submit
                    aria-label={t('Assistant.Send')}
                    disabled={!state.ready || state.pending}
                  >
                    <ArrowUp />
                  </button>
                </div>
              </div>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function Pickers({ chat }: ChatProps) {
  const { t } = useApp()
  const state = chat.read()
  const options = useQuery({
    queryKey: ['coach-options'],
    queryFn: ({ signal }) => api.getApiWebAssistantContextOptions({ signal }),
  })
  const { quiz, material } = state.context
  const active = state.chats.find((c) => c.id === state.thread)
  const { quizzes = [], books = [], transcripts = [] } = options.data ?? {}
  const sources = [
    [t('Nav.Books'), 'book', books],
    [t('Nav.Transcripts'), 'transcript', transcripts],
  ] as const
  const [kind, id] = material.split(':')
  const unknownSource =
    material && !sources.some(([, type, items]) => type === kind && items.some((m) => m.id === id))
  const disabled = !state.contextReady || options.isPending
  return (
    <>
      <div className="row">
        <select
          disabled={disabled}
          aria-busy={disabled}
          value={quiz}
          data-assistant-quiz-selector
          aria-label={t('Assistant.QuizContext')}
          onChange={(e) => {
            const value = e.target.value
            const name = e.target.selectedOptions[0]?.dataset.contextLabel || value
            void chat.setContext(
              { quiz: value, material },
              value ? t('Assistant.QuizSelected', name ?? '') : t('Assistant.NoQuiz'),
            )
          }}
        >
          <option value="">{t('Assistant.NoQuiz')}</option>
          {quizzes.map((q) => (
            <option key={q.id} value={q.id} data-context-label={q.name}>
              {quizOptionText(q)}
            </option>
          ))}
          {quiz && !quizzes.some((q) => q.id === quiz) && (
            <option value={quiz}>{active?.contextQuizName || quiz}</option>
          )}
        </select>
        <select
          disabled={disabled}
          aria-busy={disabled}
          value={material}
          data-assistant-material-selector
          aria-label={t('Assistant.ReadingMaterial')}
          onChange={(e) => {
            const value = e.target.value
            void chat.setContext(
              { quiz, material: value },
              value
                ? t('Assistant.Reading', e.target.selectedOptions[0]?.text ?? '')
                : t('Assistant.NoMaterial'),
            )
          }}
        >
          <option value="">{t('Assistant.NoMaterial')}</option>
          {sources.map(
            ([label, type, items]) =>
              items.length > 0 && (
                <optgroup key={type} label={label}>
                  {items.map((m) => (
                    <option key={m.id} value={type + ':' + m.id}>
                      {m.title}
                    </option>
                  ))}
                </optgroup>
              ),
          )}
          {unknownSource && (
            <option value={material}>
              {kind === 'avatar'
                ? t('Assistant.SpeakingContext')
                : active?.contextBookTitle ||
                  active?.contextTranscriptTitle ||
                  t('Assistant.ReadingMaterial')}
            </option>
          )}
        </select>
      </div>
      <Problem error={options.error} retry={options.refetch} />
    </>
  )
}

function Picture({ chat, quiz }: ChatProps & { quiz: string }) {
  const { t } = useApp()
  const client = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const extract = useMutation({
    mutationFn: async (file: File) => {
      const { thread } = chat.read()
      const issue = imageIssue(file)
      if (issue) throw new Error(t(issue))
      const { text } = await api.postApiWebQuizzesIdImage(quiz, { image: file })
      if (thread === chat.read().thread && quiz === chat.read().context.quiz) {
        chat.edit(
          [chat.read().draft, t('Assistant.Vocabulary') + '\n\n' + text.trim()].filter(Boolean).join('\n\n'),
        )
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: ['balance'] }),
  })
  return (
    <div>
      <button
        type="button"
        className="icon-btn"
        aria-label={t('Assistant.Picture')}
        title={t('Assistant.Picture')}
        disabled={extract.isPending}
        onClick={() => input.current?.click()}
      >
        <Camera />
      </button>
      <input
        type="file"
        ref={input}
        hidden
        data-assistant-image-input
        accept={imageTypes}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file && (imageIssue(file) || window.confirm(t('Quiz.ImageInfo')))) extract.mutate(file)
        }}
      />
      {extract.isPending && <small role="status">{t('Client.Loading')}</small>}
      {extract.error && <small role="alert">{extract.error.message}</small>}
    </div>
  )
}

function HistoryList({ chat, onSelect }: ChatProps & { onSelect: () => void }) {
  const { t, culture } = useApp()
  const { chats, thread } = chat.read()
  const [editing, edit] = useState<api.AssistantChatSummary>()
  const [deleting, remove] = useState<api.AssistantChatSummary>()
  const rename = useMutation({
    mutationFn: (title: string) => chat.rename(editing!.id, title),
    onSuccess: () => edit(undefined),
  })
  const deletion = useMutation({
    mutationFn: async () => {
      const active = deleting?.id === thread
      await chat.remove(deleting!.id)
      return active
    },
    onSuccess: (active) => {
      if (active) onSelect()
      remove(undefined)
    },
  })
  return (
    <section className="chat-list stack tight" data-assistant-chat-list>
      <h3>{t('Assistant.PreviousChats')}</h3>
      {!chats.length && <p>{t('Assistant.NoChats')}</p>}
      {chats.map((c) => (
        <article
          key={c.id}
          data-assistant-chat-item
          className={'row assistant-chat-item' + (thread === c.id ? ' is-active' : '')}
        >
          <button
            className="assistant-chat-main grow"
            onClick={() => {
              onSelect()
              void chat.select(c.id)
            }}
          >
            <strong dir="auto">{c.title}</strong>
            {c.preview && <span dir="auto">{c.preview}</span>}
            <small className="muted">
              {new Date(c.updatedAt).toLocaleString(culture, { dateStyle: 'medium', timeStyle: 'short' })}
            </small>
          </button>
          <button
            className="icon-btn"
            aria-label={t('Assistant.Rename')}
            onClick={() => {
              rename.reset()
              edit(c)
            }}
          >
            <Pencil />
          </button>
          <button
            className="icon-btn"
            aria-label={t('Client.DeleteChat')}
            onClick={() => {
              deletion.reset()
              remove(c)
            }}
          >
            <Trash2 />
          </button>
        </article>
      ))}
      {editing && (
        <Modal
          title={t('Assistant.Rename')}
          open
          close={() => {
            if (!rename.isPending) edit(undefined)
          }}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              rename.mutate(String(new FormData(e.currentTarget).get('name')))
            }}
          >
            <input
              aria-label={t('Assistant.ChatName')}
              name="name"
              required
              maxLength={160}
              pattern=".*\S.*"
              defaultValue={editing.title}
            />
            <Problem error={rename.error} />
            <button className="btn primary" disabled={rename.isPending}>
              {t('Common.Save')}
            </button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Confirm
          title={t('Client.DeleteChat')}
          description={t('Assistant.DeleteConfirm', deleting.title)}
          pending={deletion.isPending}
          onCancel={() => remove(undefined)}
          onConfirm={() => deletion.mutate()}
          error={deletion.error}
        />
      )}
    </section>
  )
}
