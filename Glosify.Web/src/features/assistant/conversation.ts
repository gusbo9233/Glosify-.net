import * as api from '@/api/generated/client'
import { ApiError, request } from '@/api/request'
import type { StudyContext } from '@/hooks/use-app'
import { avatarAssociations } from '@engines/assistant/avatar-context'
import { currentBookPageContext } from '@engines/assistant/context-options'
import { validClientDuration } from '@engines/assistant/feedback'
import { createAssistantRuns, isTerminal } from '@engines/assistant/runs'
import type { AssistantRun } from '@engines/assistant/run-types'
import {
  chatContext,
  chooseInitialChat,
  createRecoverablePromiseQueue,
  materialPayload,
  removeChat,
  replaceChat,
  upsertChat,
} from '@engines/assistant/state'
import type { LearningChange } from '@engines/shared/learning-changes'

type Chat = api.AssistantChatSummary
export type Message = Pick<api.AssistantMessageView, 'id' | 'role' | 'text'> &
  Partial<api.AssistantMessageView>
export type Attachment = { quiz: string; material: string }
type Snapshot = {
  chats: Chat[]
  thread: string
  context: Attachment
  contextReady: boolean
  ready: boolean
  status: string
  error: boolean
  messages: Message[]
  run?: AssistantRun
  draft: string
  pending: boolean
  creating: boolean
  initialized: boolean
}
type Selection = { thread: string; ready?: Promise<void> }
type Format = (key: string, ...args: (string | number)[]) => string
type Configuration = {
  owner: string
  language?: string
  t: Format
  onChanges: (change: LearningChange) => void
  onComplete: () => void
}

function attachment(page: StudyContext): Attachment {
  return {
    quiz: page.quizId || '',
    material: page.documentId
      ? 'book:' + page.documentId
      : page.transcriptId
        ? 'transcript:' + page.transcriptId
        : '',
  }
}
function payload({ quiz, material }: Attachment) {
  const [kind, id] = material.split(':')
  return { contextQuizId: quiz || null, ...materialPayload(kind, id || null), updateContext: true }
}
function storage() {
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}

// The chat list, each history request and context writes have different lifetimes.
// A selection is a visit to a thread. Opening A, B and then A again creates three visits.
export class Conversation {
  private snapshot: Snapshot = {
    chats: [],
    thread: '',
    ready: false,
    contextReady: false,
    context: attachment({}),
    status: '',
    error: false,
    messages: [],
    draft: '',
    pending: false,
    creating: false,
    initialized: false,
  }
  private listeners = new Set<() => void>()
  private selection?: Selection
  private initializing?: Promise<void>
  // The map identifies the current history request and records feedback saved
  // while that request is in flight, including explicit clears.
  private loadingHistory?: Map<string, api.AssistantFeedbackView | null>
  private catalogVersion = 0
  private drafts = new Map<string, string>()
  private sending = new Set<string>()
  private failures = new Map<string, string>()
  private pendingWrites = new Map<string, Promise<boolean>>()
  private enqueue = createRecoverablePromiseQueue(
    ({ thread, input }: { thread: string; input: api.ChatMutationInput }) => this.update(thread, input),
  )
  private readonly avatar: ReturnType<typeof avatarAssociations>
  private readonly activeChatKey: string
  private readonly t: Format
  readonly runs: ReturnType<typeof createAssistantRuns>
  private disposed = false

  constructor(private config: Configuration) {
    this.t = config.t
    this.avatar = avatarAssociations(config.owner, storage())
    this.activeChatKey = 'glosify.assistant.activeChatId.' + config.owner
    this.runs = createAssistantRuns({
      request,
      base: '/api/web/assistant/runs',
      learningLanguageCode: config.language ?? '',
      onChanges: (change) => this.changed(change),
      isCurrent: (thread) => !this.disposed && this.selection?.thread === thread,
      onUpdate: (run) => this.onRun(run),
    })
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
    }
  }
  read = () => this.snapshot
  connect() {
    this.disposed = false
  }
  disconnect() {
    this.disposed = true
    this.runs.disconnect()
  }
  private patch(update: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...update }
    this.listeners.forEach((fn) => fn())
  }
  private status(status: string, error = false) {
    this.patch({ status, error })
  }
  private sendError(error: unknown) {
    if (error instanceof TypeError) return this.t('Client.AssistantNetwork')
    if (error instanceof ApiError) {
      if (error.status === 401) return this.t('Client.SessionExpired')
      if (error.status === 429) return this.t('Client.TryAgain')
      if (error.status === 402 || error.status === 503) return error.message
    }
    return this.t('Client.AssistantFailed')
  }
  private changed(change: LearningChange) {
    if (this.disposed) return
    if (
      change.resourceChanges?.some(
        (c) => c.kind === 'delete_quiz' && c.entityId === this.snapshot.context.quiz,
      )
    ) {
      this.patch({ context: { ...this.snapshot.context, quiz: '' } })
    }
    this.config.onChanges(change)
  }
  private onRun(run: AssistantRun) {
    if (!this.snapshot.ready || this.selection?.thread !== run.threadId) return
    const terminal = isTerminal(run.status)
    // A previous completed run can also be returned on discovery. Keep the saved
    // messages, including feedback, when the history already contains that reply.
    if (
      terminal &&
      !this.snapshot.run &&
      !this.snapshot.pending &&
      this.snapshot.messages.some((m) => m.role === 'model' && m.runId === run.id)
    )
      return
    this.loadingHistory = undefined
    this.patch({ run })
    if (!this.failures.has(run.threadId)) {
      if (run.status === 'failed') this.status(run.reason || this.t('Client.AssistantRunFailed'), true)
      else if (!this.snapshot.pending) this.status('')
    }
    if (terminal) {
      void this.refreshHistory()
      void this.loadChats().catch(() => {})
      this.config.onComplete()
    }
  }
  private async loadChats() {
    const version = ++this.catalogVersion
    const { chats } = await api.getApiWebAssistantChats()
    if (version === this.catalogVersion) this.patch({ chats })
  }
  private async create(context: Attachment) {
    const chat = await api.postApiWebAssistantChats(payload(context))
    ++this.catalogVersion
    this.patch({ chats: upsertChat(this.snapshot.chats, chat) })
    return chat
  }
  private async update(id: string, input: api.ChatMutationInput) {
    const chat = await api.patchApiWebAssistantChatsThreadId(id, input)
    ++this.catalogVersion
    this.patch({ chats: replaceChat(this.snapshot.chats, chat) })
  }
  async rename(id: string, title: string) {
    await this.update(id, { title: title.trim(), updateContext: false })
  }
  async remove(id: string) {
    await api.deleteApiWebAssistantChatsThreadId(id)
    ++this.catalogVersion
    this.runs.forget(id)
    this.drafts.delete(id)
    this.failures.delete(id)
    this.avatar.contexts.delete(id)
    this.avatar.persist()
    const chats = removeChat(this.snapshot.chats, id)
    this.patch({ chats })
    if (this.selection?.thread === id) {
      const previous = this.selection
      const next = chats[0] ?? (await this.create(attachment({})))
      if (this.selection === previous) await this.select(next.id)
    }
  }
  async newChat() {
    if (!this.snapshot.contextReady || this.snapshot.creating) return
    const previous = this.selection
    this.patch({ creating: true })
    try {
      const chat = await this.create(attachment({}))
      if (previous === this.selection) await this.select(chat.id)
    } catch {
      if (previous === this.selection) this.status(this.t('Client.GenericError'), true)
    } finally {
      this.patch({ creating: false })
    }
  }
  private async initialize(page: StudyContext) {
    this.status(this.t('Client.Loading'))
    await this.loadChats()
    let storedId: string | null = null
    try {
      storedId = storage()?.getItem(this.activeChatKey) ?? null
    } catch {}
    // Only a new conversation inherits the page. A stored chat owns its own context.
    const initial = chooseInitialChat(this.snapshot.chats, storedId) ?? (await this.create(attachment(page)))
    if (!this.selection) await this.select(initial.id)
    this.patch({ initialized: true })
  }
  async open(page: StudyContext, explicit?: StudyContext) {
    if (!this.initializing)
      this.initializing = this.initialize(explicit || page).catch(() => {
        this.initializing = undefined
        this.status(this.t('Client.GenericError'), true)
      })
    await this.initializing
    if (!this.selection || !explicit || this.disposed) return
    const previous = this.selection
    if (explicit.avatarConversationId) {
      const id = explicit.avatarConversationId
      const stored = this.avatar.threads.get(id)
      const thread =
        stored && this.snapshot.chats.some((c) => c.id === stored)
          ? stored
          : (await this.create(attachment({}))).id
      if (previous !== this.selection) return
      this.avatar.threads.set(id, thread)
      this.avatar.contexts.set(thread, id)
      this.avatar.persist()
      await this.select(thread)
      if (this.selection?.thread !== thread) return
      this.patch({ context: { quiz: '', material: 'avatar:' + id } })
      if (this.snapshot.ready) this.status(this.t('Assistant.UsingConversation'))
    } else {
      await previous.ready
      if (previous !== this.selection) return
      const next = attachment(explicit)
      if (next.quiz !== this.snapshot.context.quiz || next.material !== this.snapshot.context.material) {
        await this.setContext(next, '')
      }
      if (previous !== this.selection) return
    }
    if (explicit.draft) this.edit([this.snapshot.draft, explicit.draft].filter(Boolean).join('\n\n'))
  }
  endAvatar(id: string) {
    for (const [thread, source] of this.avatar.contexts)
      if (source === id) this.avatar.contexts.delete(thread)
    this.avatar.persist()
    if (this.snapshot.context.material === 'avatar:' + id) {
      this.patch({ context: { ...this.snapshot.context, material: '' } })
      this.status(this.t('Assistant.ConversationEnded'))
    }
  }
  select(thread: string) {
    // The composer is usable while the first chat list is still loading.
    // Preserve that draft on the first selection, never carry it across chats.
    if (!this.selection && this.snapshot.draft) this.drafts.set(thread, this.snapshot.draft)
    const selection: Selection = { thread }
    this.selection = selection
    this.loadingHistory = undefined
    this.patch({
      thread,
      contextReady: false,
      ready: false,
      pending: this.sending.has(thread),
      draft: this.drafts.get(thread) ?? '',
      context: attachment({}),
      messages: [],
      run: undefined,
      status: this.t('Client.Loading'),
      error: false,
    })
    try {
      storage()?.setItem(this.activeChatKey, thread)
    } catch {}
    selection.ready = this.restore(selection)
    return selection.ready
  }
  private async restore(selection: Selection) {
    const { thread } = selection
    let persisted = true
    while (this.pendingWrites.has(thread)) {
      persisted = await this.pendingWrites.get(thread)!
      if (this.selection !== selection) return
    }
    const context = chatContext(this.snapshot.chats.find((c) => c.id === thread) ?? null)
    const source = this.avatar.contexts.get(thread)
    const material = source
      ? 'avatar:' + source
      : context.contextTranscriptId
        ? 'transcript:' + context.contextTranscriptId
        : context.contextBookDocumentId
          ? 'book:' + context.contextBookDocumentId
          : ''
    this.patch({ context: { quiz: context.contextQuizId || '', material }, contextReady: true })
    if (!(await this.refreshHistory(true)) || this.selection !== selection) return
    const error = persisted ? this.failures.get(thread) : this.t('Assistant.ContextFailed')
    const pending = this.sending.has(thread)
    this.patch({
      ready: true,
      pending,
      status: error || (pending ? this.t('Client.AssistantRunWorking') : ''),
      error: !!error,
    })
    const run = this.runs.get(thread)
    if (run && !isTerminal(run.status)) this.patch({ run })
    void this.runs.discover(thread).catch(() => {})
  }
  async refreshHistory(initial = false) {
    const current = this.selection
    if (!current) return false
    const feedback = new Map<string, api.AssistantFeedbackView | null>()
    this.loadingHistory = feedback
    try {
      const history = await api.getApiWebAssistantChatsThreadIdHistory(current.thread)
      if (current !== this.selection || feedback !== this.loadingHistory) return false
      if (!Array.isArray(history.messages)) throw new Error()
      this.patch({
        messages: history.messages.map((message) => {
          const saved = message.role === 'model' && message.turnId ? feedback.get(message.turnId) : undefined
          return saved === undefined ? message : { ...message, feedback: saved }
        }),
        run:
          initial || (this.snapshot.run && isTerminal(this.snapshot.run.status))
            ? undefined
            : this.snapshot.run,
      })
      return true
    } catch {
      if (current === this.selection && feedback === this.loadingHistory)
        this.status(this.t('Client.GenericError'), true)
      return false
    } finally {
      if (feedback === this.loadingHistory) this.loadingHistory = undefined
    }
  }
  setFeedback(turn: string, feedback: api.AssistantFeedbackView | null) {
    this.loadingHistory?.set(turn, feedback)
    this.patch({
      messages: this.snapshot.messages.map((message) =>
        message.role === 'model' && message.turnId === turn ? { ...message, feedback } : message,
      ),
    })
  }
  async setContext(context: Attachment, confirmation: string) {
    const current = this.selection
    if (!current || !this.snapshot.contextReady) return
    const { thread } = current
    if (!context.material.startsWith('avatar:')) {
      this.avatar.contexts.delete(thread)
      this.avatar.persist()
    }
    this.patch({ context })
    const write = this.enqueue({ thread, input: payload(context) }).then(
      () => true,
      () => false,
    )
    this.pendingWrites.set(thread, write)
    const saved = await write
    if (this.pendingWrites.get(thread) !== write) return
    this.pendingWrites.delete(thread)
    if (
      this.selection !== current ||
      !this.snapshot.ready ||
      this.sending.has(thread) ||
      this.failures.has(thread)
    )
      return
    this.status(saved ? confirmation : this.t('Assistant.ContextFailed'), !saved)
  }
  edit(draft: string) {
    if (this.snapshot.thread) this.drafts.set(this.snapshot.thread, draft)
    this.patch({ draft })
  }
  async send(page: StudyContext) {
    const selection = this.selection
    const message = this.snapshot.draft.trim()
    if (!selection || !message) return
    const { thread } = selection
    await selection.ready
    if (selection !== this.selection || !this.snapshot.ready || this.sending.has(thread)) return
    const { context } = this.snapshot
    const [kind, id] = context.material.split(':')
    const documentContext = currentBookPageContext({
      pageDocumentId: page.documentId,
      currentPage: page.page,
      selectedMaterialKind: kind,
      selectedMaterialId: id,
    })
    const transcriptContext =
      kind === 'transcript' && id === page.transcriptId && page.page
        ? { page: page.page, stream: page.stream ?? null }
        : null
    this.loadingHistory = undefined
    this.sending.add(thread)
    this.failures.delete(thread)
    this.edit('')
    this.patch({
      pending: true,
      messages: [...this.snapshot.messages, { id: crypto.randomUUID(), role: 'user', text: message }],
      status: this.t('Client.AssistantRunWorking'),
      error: false,
    })
    const started = performance.now()
    try {
      const run = await this.runs.send(thread, {
        message,
        contextQuizId: context.quiz || null,
        contextAnkiCollectionId: page.ankiCollectionId || null,
        focusedWordId: context.quiz === page.quizId ? page.focusedWordId || null : null,
        transcriptId: kind === 'transcript' ? id : null,
        avatarConversationId: kind === 'avatar' ? id : null,
        bookDocumentId: kind === 'book' ? id : null,
        documentContext,
        transcriptContext,
      })
      const clientDurationMs = performance.now() - started
      if (run?.turnId && validClientDuration(clientDurationMs))
        void api.putApiWebAssistantTurnsTurnIdClientMetrics(run.turnId, { clientDurationMs }).catch(() => {})
      if (this.selection === selection && !this.snapshot.error) this.status('')
      if (!run || !isTerminal(run.status)) void this.loadChats().catch(() => {})
    } catch (error) {
      let failure = this.sendError(error)
      if (kind === 'avatar' && error instanceof ApiError && [404, 410].includes(error.status)) {
        this.endAvatar(id)
        failure = this.t('Assistant.Unavailable')
      }
      this.failures.set(thread, failure)
      if (!this.drafts.get(thread)) this.drafts.set(thread, message)
      if (this.selection === selection) {
        this.patch({ draft: this.drafts.get(thread) ?? '', status: failure, error: true })
      }
      void this.runs.discover(thread).catch(() => {})
    } finally {
      this.sending.delete(thread)
      if (this.selection === selection) this.patch({ pending: false })
      else if (this.selection?.thread === thread) await this.select(thread)
    }
  }
  async decide(messageId: string, apply: boolean) {
    const visit = this.selection
    const result = apply
      ? await api.postApiWebAssistantApplyMessageId(messageId)
      : await api.postApiWebAssistantRejectMessageId(messageId)
    if (result && Number(result.applied) > 0)
      this.changed({ id: messageId, changeRevision: String(result.applied) })
    if (this.selection !== visit) return
    this.patch({
      messages: this.snapshot.messages.map((message) =>
        message.id === messageId ? { ...message, status: apply ? 'applied' : 'rejected' } : message,
      ),
    })
    if (result?.createdQuizId) {
      const quiz = result.createdQuizId
      this.patch({
        messages: [
          ...this.snapshot.messages,
          {
            id: crypto.randomUUID(),
            role: 'model',
            text: '',
            parts: [
              {
                id: quiz,
                messageId,
                type: 'quiz_link',
                title: result.createdQuiz?.name || this.t('Assistant.OpenQuiz'),
                text: quiz,
                tool: null,
                state: null,
              },
            ],
          },
        ],
      })
      await this.setContext({ ...this.snapshot.context, quiz }, this.t('Assistant.QuizCreated'))
    }
    void this.loadChats().catch(() => {})
  }
  async undo(id: string) {
    const visit = this.selection
    const result = await this.runs.undo(id)
    if (visit !== this.selection) return
    this.status(
      result.kept
        ? this.t('Client.AssistantUndoKept', result.undone, result.kept)
        : this.t('Client.AssistantUndone'),
    )
    await this.refreshHistory()
  }
}
