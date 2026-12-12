'use client'
import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import Link from '@/components/link'
import { ArrowUpRight, Check, ChevronRight, Clock, ThumbsDown, ThumbsUp, Undo2 } from 'lucide-react'
import * as api from '@/api/generated/client'
import { useApp, useCoach } from '@/hooks/use-app'
import { isId } from '@/lib/paths'
import { Problem } from '@/components/ui'
import { feedbackReasons } from '@engines/assistant/feedback'
import type { AssistantRun, MessagePart, PendingChange } from '@engines/assistant/run-types'
import { isTerminal, isWaiting } from '@engines/assistant/runs'
import type { Conversation, Message } from './conversation'

type ChatProps = { chat: Conversation }

function Rating({
  chat,
  turn,
  feedback: saved,
}: ChatProps & { turn: string; feedback?: api.AssistantFeedbackView | null }) {
  const { t } = useApp()
  const [thanks, setThanks] = useState(false)
  const save = useMutation({
    mutationFn: async ({ input }: { input?: api.AssistantFeedbackInput; details?: boolean }) => {
      if (input) return api.putApiWebAssistantTurnsTurnIdFeedback(turn, input)
      await api.deleteApiWebAssistantTurnsTurnIdFeedback(turn)
      return null
    },
    onSuccess: (value, { details }) => {
      chat.setFeedback(turn, value)
      setThanks(!!details)
    },
  })
  function vote(rating: string) {
    if (saved?.rating === rating) {
      setThanks(false)
      return
    }
    save.mutate({ input: { rating, comment: null, reasonCodes: [] } })
  }
  const current = saved?.rating === 'up' || saved?.rating === 'down' ? saved.rating : null
  return (
    <div className="rating stack tight">
      <div className="row">
        <small>{t('Assistant.HelpfulQuestion')}</small>
        <button
          className="icon-btn"
          aria-label={t('Assistant.Reason.helpful')}
          disabled={save.isPending}
          aria-pressed={current === 'up'}
          onClick={() => vote('up')}
        >
          <ThumbsUp />
        </button>
        <button
          className="icon-btn"
          aria-label={t('Assistant.NotHelpful')}
          disabled={save.isPending}
          aria-pressed={current === 'down'}
          onClick={() => vote('down')}
        >
          <ThumbsDown />
        </button>
      </div>
      {thanks ? (
        <small role="status">{t('Assistant.Thanks')}</small>
      ) : (
        current && (
          <form
            key={current}
            className="stack tight"
            onSubmit={(e) => {
              e.preventDefault()
              const form = new FormData(e.currentTarget)
              save.mutate({
                input: {
                  rating: current,
                  reasonCodes: form.getAll('reasons').map(String),
                  comment: String(form.get('comment')).trim() || null,
                },
                details: true,
              })
            }}
          >
            <fieldset disabled={save.isPending} className="stack tight">
              <div className="row wrap">
                {feedbackReasons[current].map(([id]) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      name="reasons"
                      value={id}
                      defaultChecked={saved?.reasonCodes.includes(id)}
                    />{' '}
                    {t('Assistant.Reason.' + id)}
                  </label>
                ))}
              </div>
              <textarea
                name="comment"
                rows={2}
                maxLength={1000}
                aria-label={t('Assistant.OptionalDetails')}
                placeholder={t('Assistant.OptionalDetails')}
                defaultValue={saved?.comment || ''}
              />
              <div className="row">
                <button className="btn">{t('Common.Save')}</button>
                <button type="button" className="text-link" onClick={() => save.mutate({})}>
                  {t('Assistant.Clear')}
                </button>
              </div>
            </fieldset>
          </form>
        )
      )}
      <Problem error={save.error} />
    </div>
  )
}

function Parts({ parts, undone }: { parts: MessagePart[]; undone?: boolean }) {
  const { t } = useApp()
  const hide = useCoach((s) => s.hide)
  return (
    <>
      {parts.map((part, i) => {
        if (part.type === 'text' && part.text)
          return (
            <div dir="auto" key={i} className="bubble">
              {part.text}
            </div>
          )
        if (part.type === 'quiz_link' && !undone && part.text && isId(part.text))
          return (
            <Link key={i} className="text-link" href={'/quizzes/' + part.text} onClick={hide}>
              {part.title || t('Assistant.OpenQuiz')}
              <ArrowUpRight size={16} />
            </Link>
          )
        if (part.type !== 'tool') return null
        const Icon = part.state === 'completed' ? Check : part.state === 'pending' ? Clock : ChevronRight
        return (
          <small key={i} className="row muted" data-state={part.state}>
            <Icon size={15} />
            <span dir="auto">{part.title || part.tool}</span>
          </small>
        )
      })}
    </>
  )
}

function Changes({ changes }: { changes: PendingChange[] }) {
  return (
    <ul>
      {changes.map((change, i) => (
        <li key={i} dir="auto">
          {change.summary}
        </li>
      ))}
    </ul>
  )
}

function HistoryMessage({ message, chat }: ChatProps & { message: Message }) {
  const { t } = useApp()
  const action = useMutation({
    mutationFn: (choice: 'approve' | 'reject' | 'undo') =>
      choice === 'undo' ? chat.undo(message.runId!) : chat.decide(message.id, choice === 'approve'),
  })
  const busy = action.isPending
  const decisions = message.pendingChanges
  return (
    <article
      className={'assistant-message assistant-message-' + message.role}
      data-message-id={message.id}
      data-turn-id={message.turnId}
      data-run-id={message.runId}
    >
      {message.parts?.length ? (
        <Parts parts={message.parts} undone={message.undone} />
      ) : (
        message.text && (
          <div className="bubble" dir="auto">
            {message.text}
          </div>
        )
      )}
      {message.undone ? (
        <small className="assistant-undo">{t('Client.AssistantUndone')}</small>
      ) : (
        message.canUndo &&
        message.runId && (
          <button
            className="text-link assistant-undo"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t('Client.AssistantUndoConfirm'))) action.mutate('undo')
            }}
          >
            <Undo2 size={16} />
            {t('Client.AssistantUndo')}
          </button>
        )
      )}
      {!!decisions?.length && (
        <div className="proposal stack tight" data-assistant-pending-card>
          <strong>{t('Client.AssistantApprovalTitle')}</strong>
          <Changes changes={decisions} />
          {message.status === 'applied' || message.status === 'rejected' ? (
            <span className="tag">
              {message.status === 'applied' ? t('Assistant.Applied') : t('Assistant.Rejected')}
            </span>
          ) : (
            <div className="row">
              <button className="btn primary" disabled={busy} onClick={() => action.mutate('approve')}>
                {t('Assistant.Apply')}
              </button>
              <button className="btn" disabled={busy} onClick={() => action.mutate('reject')}>
                {t('Assistant.Reject')}
              </button>
            </div>
          )}
        </div>
      )}
      <Problem error={action.error} />
      {message.role === 'model' && message.turnId && message.canRate && (
        <Rating chat={chat} turn={message.turnId} feedback={message.feedback} />
      )}
    </article>
  )
}

const runLabels: Record<string, string> = {
  queued: 'Queued',
  running: 'Working',
  retry_wait: 'Retrying',
  awaiting_input: 'AwaitingInput',
  awaiting_approval: 'AwaitingApproval',
  paused: 'Paused',
  cancelled: 'Stopped',
  failed: 'Failed',
}

function LiveRun({ run, chat }: ChatProps & { run: AssistantRun }) {
  const { t } = useApp()
  const command = useMutation({ mutationFn: (action: () => Promise<unknown>) => action() })
  const [choices, choose] = useState<string[]>([])
  const [reason, change] = useState('')
  const { threadId: id, status, question } = run
  const { runs } = chat
  const answer = (options: string[]) => command.mutate(() => runs.answer(id, options))
  return (
    <article
      className="assistant-message assistant-message-model"
      data-live-run={run.id}
      data-run-revision={run.revision}
      data-run-status={status}
    >
      <Parts parts={run.parts ?? []} undone={run.undone} />
      {!!run.plan?.length && (
        <div className="proposal">
          <strong>{t('Client.AssistantPlan')}</strong>
          <ol>
            {run.plan.map((item, i) => (
              <li key={i} data-state={item.status} dir="auto">
                {item.text}
              </li>
            ))}
          </ol>
        </div>
      )}
      {status === 'awaiting_input' && question && (
        <fieldset className="stack tight proposal" disabled={command.isPending}>
          <p dir="auto">{question.question}</p>
          <div className="assistant-question-options row wrap">
            {question.options.map((option) => (
              <button
                key={option}
                className="btn"
                aria-pressed={question.multiple ? choices.includes(option) : undefined}
                onClick={() =>
                  question.multiple
                    ? choose(
                        choices.includes(option) ? choices.filter((v) => v !== option) : [...choices, option],
                      )
                    : answer([option])
                }
              >
                {option}
              </button>
            ))}
          </div>
          {question.multiple && question.options.length > 0 && (
            <button disabled={!choices.length} className="btn primary" onClick={() => answer(choices)}>
              {t('Client.AssistantAnswer')}
            </button>
          )}
          <small>{t('Client.AssistantAnswerPlaceholder')}</small>
        </fieldset>
      )}
      {status === 'awaiting_approval' && run.approval && (
        <fieldset disabled={command.isPending} className="proposal stack tight">
          <strong>{t('Client.AssistantApprovalTitle')}</strong>
          <Changes changes={run.approval.changes} />
          <input
            type="text"
            maxLength={500}
            placeholder={t('Client.AssistantDeclineReason')}
            aria-label={t('Client.AssistantDeclineReason')}
            value={reason}
            onChange={(e) => change(e.target.value)}
          />
          <div className="row wrap">
            <button className="btn primary" onClick={() => command.mutate(() => runs.approve(id))}>
              {t('Client.AssistantApprove')}
            </button>
            <button className="btn" onClick={() => command.mutate(() => runs.reject(id, reason.trim()))}>
              {t('Client.AssistantDecline')}
            </button>
          </div>
          <button className="text-link" onClick={() => command.mutate(() => runs.approve(id, true))}>
            {t('Client.AssistantApproveAlways')}
          </button>
        </fieldset>
      )}
      {runLabels[status] && (
        <small role="status">
          {t('Client.AssistantRun' + runLabels[status])}
          {run.reason && (isWaiting(status) || status === 'failed') ? ' · ' + run.reason : ''}
        </small>
      )}
      {run.savedChanges > 0 && (
        <small>
          {t('Client.AssistantSaved', run.savedChanges)}{' '}
          {run.permanentChanges > 0 && '· ' + run.permanentChanges + ' permanent changes excluded from undo'}
        </small>
      )}
      {!isTerminal(status) && (
        <fieldset className="row" disabled={command.isPending}>
          <button className="btn" onClick={() => command.mutate(() => runs.stop(id))}>
            {t('Client.Stop')}
          </button>
          {status === 'paused' && (
            <button className="btn primary" onClick={() => command.mutate(() => runs.resume(id))}>
              {t('Client.AssistantResume')}
            </button>
          )}
        </fieldset>
      )}
      <Problem error={command.error} />
    </article>
  )
}

export function Messages({
  chat,
  messages,
  run,
  label,
}: ChatProps & { messages: Message[]; run?: AssistantRun; label?: string }) {
  const { t } = useApp()
  const list = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  useEffect(() => {
    if (list.current && follow.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages, run])
  return (
    <div
      className="coach-messages"
      data-assistant-transcript
      ref={list}
      role="log"
      aria-live="polite"
      onScroll={(e) => {
        const el = e.currentTarget
        follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48
      }}
    >
      {!messages.length && !run && (
        <div className="coach-welcome" data-assistant-empty>
          <h3 dir="auto">{label || t('Home.Coach')}</h3>
          <p>{t('Assistant.Empty')}</p>
        </div>
      )}
      {messages
        .filter((m) => !(run && m.role === 'model' && m.runId === run.id))
        .map((m) => (
          <HistoryMessage chat={chat} message={m} key={m.id} />
        ))}
      {run && <LiveRun run={run} chat={chat} key={run.id + '-' + run.revision} />}
    </div>
  )
}
