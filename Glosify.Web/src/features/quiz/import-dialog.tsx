'use client'
import { LanguagePair } from '@/components/language-pair'
import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Clipboard, FileJson, Folder, LoaderCircle, Sparkles } from 'lucide-react'
import {
  buildExternalRepairPrompt,
  problemMessages,
  previewMatches,
  isRequestTimeout,
} from '@engines/quiz/json-import-state'
import * as api from '@/api/generated/client'
import { ApiError } from '@/api/request'
import { useApp } from '@/hooks/use-app'
import { Modal, Problem } from '@/components/ui'
import { useRefreshLearning } from './query'

function Tree({ node }: { node: Pick<api.QuizJsonImportPreview, 'collections' | 'quizzes'> }) {
  const { t } = useApp()
  return (
    <ul className="import-tree">
      {node.collections.map((folder, index) => (
        <li key={index}>
          <strong className="row">
            <Folder size={16} />
            {folder.name}
          </strong>
          <Tree node={folder} />
        </li>
      ))}
      {node.quizzes.map((q, index) => (
        <li key={index}>
          <b>{q.name}</b> · <LanguagePair source={q.sourceLanguage} target={q.targetLanguage} /> ·{' '}
          {q.wordCount} {t('Settings.WordsLower')} · {q.sentenceCount} {t('Settings.SentencesLower')}
        </li>
      ))}
    </ul>
  )
}

type PreviewInput = { repair: boolean; revision: number; json: string }
export function ImportDialog({
  prompt,
  folder,
  destination,
  close,
}: {
  prompt: string
  folder: string | null
  destination: string
  close: () => void
}) {
  const { t, session, notify, culture } = useApp()
  const refresh = useRefreshLearning()
  const [json, change] = useState('')
  const [preview, setPreview] = useState<api.QuizJsonImportPreview>()
  const [error, setError] = useState<unknown>()
  const [status, setStatus] = useState('')
  const revision = useRef(0)
  const bytes = new TextEncoder().encode(json).length
  const personal = session.language!.isLanguageLearning
  const payload = (value: string) => ({ Json: value, ParentCollectionId: folder ?? undefined })
  function stale(input: PreviewInput) {
    if (input.revision === revision.current) return false
    setStatus(input.repair ? t('Import.EditsPaid') : t('Import.Edits'))
    return true
  }
  const validate = useMutation({
    mutationFn: ({ repair, json }: PreviewInput) =>
      repair
        ? api.postApiWebQuizzesImportRepairJsonImportWithAi(payload(json), {
            signal: AbortSignal.timeout(150000),
          })
        : api.postApiWebQuizzesImportPreviewJsonImport(payload(json), { signal: AbortSignal.timeout(30000) }),
    onMutate: () => {
      setPreview(undefined)
      setError(undefined)
      setStatus('')
    },
    onSuccess: (result, input) => {
      if (stale(input)) return
      change(result.canonicalJson)
      setPreview(result)
      setStatus(input.repair ? t('Import.ReviewRepair') : result.wasAutoRepaired ? t('Import.Repaired') : '')
    },
    onError: (err, input) => {
      if (stale(input)) return
      if (err instanceof ApiError && err.problem.canonicalJson) change(err.problem.canonicalJson)
      setError(
        isRequestTimeout(err)
          ? new Error(input.repair ? t('Import.RepairTimeout') : t('Import.Timeout'))
          : err,
      )
    },
    onSettled: (_, __, input) => {
      if (input.repair) void refresh()
    },
  })
  const apply = useMutation({
    mutationFn: async () => {
      if (!previewMatches(preview?.canonicalJson, json)) throw new Error(t('Import.Review'))
      return api.postApiWebQuizzesImportApplyJsonImport(payload(json), { signal: AbortSignal.timeout(90000) })
    },
    onSuccess: async (result) => {
      await refresh()
      close()
      notify(t(Number(result.quizCount) === 1 ? 'Import.One' : 'Import.Many', result.quizCount))
    },
    onError: async (err) => {
      setPreview(undefined)
      if (err instanceof ApiError && err.status < 500) setError(err)
      else {
        setError(new Error(t('Import.Unknown')))
        await refresh()
      }
    },
  })
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      notify(t('Translations.Copied'))
    } catch {
      setStatus(t('Translations.CopyFailed'))
    }
  }
  const busy = validate.isPending || apply.isPending
  const invalid = bytes > 65536 || !json.trim()
  const repairable = personal && error instanceof ApiError && [400, 409].includes(error.status)
  const messages = error instanceof ApiError ? problemMessages(error.problem) : []
  return (
    <Modal
      open
      wide
      title={t('Quiz.JsonImportTitle')}
      description={t('Quiz.JsonImportDescription', destination)}
      close={() => {
        if (!busy) close()
      }}
    >
      <details className="prompt-box">
        <summary>{t('Quiz.JsonImportInstructionsSummary')}</summary>
        <p>{t('Quiz.JsonImportInstructionsHelp')}</p>
        <textarea readOnly value={prompt} aria-label={t('Quiz.JsonImportInstructionsSummary')} />
        <button className="btn small" onClick={() => copy(prompt)}>
          <Clipboard />
          {t('Quiz.JsonImportCopyInstructions')}
        </button>
      </details>
      <label className="field">
        {t('Quiz.JsonImportPasteLabel')}
        <textarea
          dir="ltr"
          spellCheck={false}
          rows={7}
          placeholder={t('Quiz.JsonImportPastePlaceholder')}
          value={json}
          readOnly={apply.isPending}
          onChange={(event) => {
            ++revision.current
            change(event.target.value)
            setPreview(undefined)
            setError(undefined)
            setStatus('')
          }}
        />
        <small className={bytes > 65536 ? 'destructive' : ''}>
          {t('Import.Bytes', bytes.toLocaleString(culture), (65536).toLocaleString(culture))}
        </small>
      </label>
      <small className="muted">{t(personal ? 'Quiz.JsonImportPrivacy' : 'Quiz.JsonImportFreeMeta')}</small>
      {status && (
        <div className="notice" role="status">
          {status}
        </div>
      )}
      {messages.length ? (
        <ul className="problem" role="alert">
          {messages.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      ) : (
        <Problem error={error} />
      )}
      {preview && (
        <section className="stack tight">
          <h3>{t('Quiz.JsonImportPreviewTitle')}</h3>
          <p>
            {preview.totals.collectionCount} {t('Quiz.CollectionMany')} · {preview.totals.quizCount}{' '}
            {t('Quiz.QuizMany')} · {preview.totals.wordCount} {t('Settings.WordsLower')} ·{' '}
            {preview.totals.sentenceCount} {t('Settings.SentencesLower')}
          </p>
          {preview.warnings.map((w, index) => (
            <p key={index} className="notice warn">
              {w}
            </p>
          ))}
          <Tree node={preview} />
        </section>
      )}
      <div className="row wrap end">
        {busy && <LoaderCircle className="animate-spin" role="status" />}
        {repairable && (
          <button
            className="btn"
            disabled={busy}
            onClick={() => copy(buildExternalRepairPrompt(json, messages))}
          >
            <Clipboard />
            {t('Quiz.JsonImportCopyRepair')}
          </button>
        )}
        {repairable && error.status === 400 && (
          <button
            className="btn"
            disabled={invalid || busy}
            onClick={() => validate.mutate({ repair: true, json, revision: revision.current })}
          >
            <Sparkles />
            {t('Quiz.JsonImportRepairWithAi')}
          </button>
        )}
        {preview ? (
          <button className="btn primary" disabled={busy || invalid} onClick={() => apply.mutate()}>
            {t('Quiz.JsonImportApplyButton')}
          </button>
        ) : (
          <button
            className="btn primary"
            disabled={busy || invalid}
            onClick={() => validate.mutate({ repair: false, json, revision: revision.current })}
          >
            <FileJson />
            {t('Quiz.JsonImportPreviewButton')}
          </button>
        )}
      </div>
    </Modal>
  )
}
