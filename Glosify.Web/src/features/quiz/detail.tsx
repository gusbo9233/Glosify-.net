'use client'
import { LanguagePair } from '@/components/language-pair'
import Link from '@/components/link'
import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import {
  Camera,
  Clipboard,
  ExternalLink,
  Layers,
  LoaderCircle,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { imageTypes, imageIssue } from '@/lib/quiz-image'
import { useApp, useCoach } from '@/hooks/use-app'
import { useStudyContext } from '@/hooks/use-study-context'
import * as api from '@/api/generated/client'
import { Actions, Choice } from '@/components/menu'
import { Confirm, Modal, PageTitle, Pending, Problem } from '@/components/ui'
import { Pronounce } from '@/components/pronounce'
import { GuestNotice } from '@/components/guest'
import { dictionaryUrl } from './options'
import { useQuiz, useRefreshLearning, folderPath } from './query'

type Item = { id: string; text: string; translation: string; sentence: boolean; count?: number }
export function QuizDetail({ id, guest = false }: { id: string; guest?: boolean }) {
  const { t, login, notify } = useApp()
  const show = useCoach((s) => s.show)
  const [sentences, select] = useState(false)
  const [filter, search] = useState('')
  const [askDelete, setDelete] = useState<Item>()
  const [askAnki, setAnki] = useState<Item>()
  const [image, showImage] = useState(false)
  const refresh = useRefreshLearning()
  const query = useQuiz(id, guest)
  const quiz = query.data?.quiz
  useStudyContext({ quizId: guest ? undefined : id, label: quiz?.name })
  const remove = useMutation({
    mutationFn: (item: Item) =>
      item.sentence
        ? api.deleteApiWebQuizzesSentencesId(item.id)
        : api.deleteApiWebQuizzesWords({ id: item.id }),
    onSuccess: async (_, item) => {
      await refresh()
      setDelete(undefined)
      notify(item.sentence ? t('Quiz.DeletedSentence') : t('Quiz.DeletedWord', item.text))
    },
  })
  const anki = useMutation({
    mutationFn: (item: Item) =>
      api.postApiWebAnkiItems({
        quizId: id,
        itemId: item.id,
        itemType: item.sentence ? 'sentences' : 'words',
        timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
    onSuccess: async () => {
      await refresh()
      setAnki(undefined)
      notify(t('Anki.Added'))
    },
  })
  if (!query.data || !quiz) return <Pending error={query.error} retry={query.refetch} />
  const content = query.data
  const freestyle = quiz.targetLanguage === 'Freestyle'
  const all: Item[] = sentences
    ? content.sentences.map((s) => ({ ...s, sentence: true, count: Number(s.wordCount) }))
    : content.words.map((w) => ({ ...w, sentence: false, text: w.lemma }))
  const items = all.filter((item) =>
    (item.text + ' ' + item.translation).toLowerCase().includes(filter.trim().toLowerCase()),
  )
  const link = guest ? '/preview/quiz/sample' : '/quizzes/' + id
  const label = freestyle ? t('Quiz.Prompts') : t('Settings.Words')
  const coach = (item?: Item) => {
    if (guest) {
      login('/quizzes')
      return
    }
    show({
      quizId: id,
      focusedWordId: item && !item.sentence ? item.id : undefined,
      label: item?.text ?? quiz.name,
      draft: item?.sentence ? item.text : undefined,
    })
  }
  return (
    <div>
      <div className="stack spacious">
        <Problem error={query.error} retry={query.refetch} />
        <PageTitle
          title={quiz.name}
          back={[folderPath(quiz.collectionId), t('Nav.Quizzes')]}
          subtitle={
            freestyle ? (
              'Freestyle'
            ) : (
              <LanguagePair source={quiz.sourceLanguage} target={quiz.targetLanguage} />
            )
          }
        >
          <button className="btn" onClick={() => coach()}>
            <Sparkles />
            {t('Home.AskAi')}
          </button>
          <Link
            className="btn primary"
            href={link + '/settings' + (sentences ? '?practiceItemType=sentences' : '')}
          >
            <Play />
            {t('Settings.StartQuiz')}
          </Link>
        </PageTitle>
        {guest && <GuestNotice section="quiz" />}
        <QuickAdd
          quizId={id}
          guest={guest}
          freestyle={freestyle}
          onImage={() => showImage(true)}
          onAdded={() => {
            select(false)
            search('')
          }}
        />
        <div className="row spread wrap">
          <div className="toggle" aria-label={t('Quiz.ContentAria')}>
            <button
              aria-pressed={!sentences}
              onClick={() => {
                select(false)
                search('')
              }}
            >
              {label} · {content.words.length}
            </button>
            {!freestyle && (
              <button
                aria-pressed={sentences}
                onClick={() => {
                  select(true)
                  search('')
                }}
              >
                {t('Settings.Sentences')} · {content.sentences.length}
              </button>
            )}
          </div>
          {(all.length > 5 || filter.length > 0) && (
            <label className="search-field short">
              <Search size={16} />
              <input
                aria-label={t('Common.Search')}
                type="search"
                value={filter}
                onChange={(e) => search(e.target.value)}
                placeholder={t('Common.Search')}
              />
            </label>
          )}
        </div>
        {items.length ? (
          <div className="panel list-panel">
            {items.map((item) => {
              const wiki = !item.sentence && dictionaryUrl(quiz.targetLanguage, item.text)
              return (
                <article className="row list-line" key={item.id}>
                  <div className="grow">
                    <div className="row">
                      <strong dir="auto">{item.text}</strong>
                      {wiki && (
                        <a
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-link"
                          href={wiki}
                          aria-label={t('Quiz.OpenWiktionary', item.text)}
                        >
                          <ExternalLink size={14} />
                        </a>
                      )}
                    </div>
                    <p className="muted" dir="auto">
                      {item.translation}
                    </p>
                    {item.count !== undefined && (
                      <small className="muted">
                        {t(
                          'Quiz.LinkedWords',
                          item.count,
                          t(item.count === 1 ? 'Settings.WordLower' : 'Settings.WordsLower'),
                        )}
                      </small>
                    )}
                  </div>
                  {!freestyle && <Pronounce text={item.text} language={quiz.targetLanguage} />}
                  <Actions title={t('Quiz.ItemActions', item.text)}>
                    <Choice icon={Layers} onSelect={() => (guest ? login('/anki') : setAnki(item))}>
                      {t('Anki.AddToAnki')}
                    </Choice>
                    <Choice icon={Sparkles} onSelect={() => coach(item)}>
                      {t('Home.AskAi')}
                    </Choice>
                    <Choice
                      icon={Trash2}
                      danger
                      onSelect={() => (guest ? login('/quizzes') : setDelete(item))}
                    >
                      {t('Common.Delete')}
                    </Choice>
                  </Actions>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="panel empty">
            <p>
              {filter
                ? t('Common.NoMatches')
                : freestyle
                  ? t('Quiz.NewPrompt')
                  : t(sentences ? 'Quiz.NoSentences' : 'Quiz.NoWords')}
            </p>
          </div>
        )}
      </div>
      {askDelete && (
        <Confirm
          title={t(askDelete.sentence ? 'Quiz.DeleteSentenceConfirm' : 'Quiz.DeleteWordConfirm')}
          description={askDelete.text}
          onConfirm={() => remove.mutate(askDelete)}
          onCancel={() => {
            setDelete(undefined)
            remove.reset()
          }}
          pending={remove.isPending}
          error={remove.error}
        />
      )}
      {askAnki && (
        <Modal
          open
          title={t('Anki.AddToAnki')}
          description={askAnki.text}
          close={() => {
            if (!anki.isPending) {
              setAnki(undefined)
              anki.reset()
            }
          }}
        >
          <p>{askAnki.translation}</p>
          <Problem error={anki.error} />
          <button className="btn primary" disabled={anki.isPending} onClick={() => anki.mutate(askAnki)}>
            <Layers />
            {t('Anki.AddToAnki')}
          </button>
        </Modal>
      )}
      {image && <ImageDialog quiz={quiz} close={() => showImage(false)} />}
    </div>
  )
}

function QuickAdd({
  quizId,
  guest,
  freestyle,
  onAdded,
  onImage,
}: {
  quizId: string
  guest: boolean
  freestyle: boolean
  onAdded: () => void
  onImage: () => void
}) {
  const { t, login } = useApp()
  const refresh = useRefreshLearning()
  const form = useRef<HTMLFormElement>(null)
  const add = useMutation({
    mutationFn: ({ word, translation }: { word: string; translation: string }) =>
      api.postApiWebQuizzesWords({ quizId, word, translation }),
    onSuccess: async () => {
      await refresh()
      form.current?.reset()
      form.current?.querySelector('input')?.focus()
      onAdded()
    },
  })
  return (
    <form
      ref={form}
      className="panel stack"
      onSubmit={(event) => {
        event.preventDefault()
        if (guest) return login('/quizzes')
        if (add.isPending) return
        const fields = new FormData(event.currentTarget)
        add.mutate({
          word: String(fields.get('word')).trim(),
          translation: String(fields.get('translation')).trim(),
        })
      }}
    >
      <div className="row wrap quick-add">
        {!guest && (
          <>
            <label className="field grow">
              {freestyle ? t('Quiz.Prompt') : t('Quiz.Word')}
              <input
                name="word"
                readOnly={add.isPending}
                required
                maxLength={256}
                dir="auto"
                placeholder={freestyle ? t('Quiz.PromptExample') : t('Quiz.WordExample')}
              />
            </label>
            <label className="field grow">
              {freestyle ? t('Quiz.Answer') : t('Reader.Translation')}
              <input
                name="translation"
                readOnly={add.isPending}
                required
                maxLength={512}
                dir="auto"
                placeholder={freestyle ? t('Quiz.AnswerExample') : t('Quiz.TranslationExample')}
              />
            </label>
          </>
        )}
        <button disabled={add.isPending} className="btn primary">
          {add.isPending ? <LoaderCircle className="animate-spin" /> : <Plus />}
          {freestyle ? t('Quiz.AddItem') : t('Quiz.AddWord')}
        </button>
        <button
          title={t('Home.UsePicture')}
          className="btn"
          type="button"
          onClick={() => (guest ? login('/quizzes') : onImage())}
        >
          <Camera />
          <span className={guest ? '' : 'sr-only'}>{t('Home.UsePicture')}</span>
        </button>
      </div>
      <Problem error={add.error} />
    </form>
  )
}

function ImageDialog({ quiz, close }: { quiz: api.QuizSummaryDto; close: () => void }) {
  const { t, notify } = useApp()
  const show = useCoach((s) => s.show)
  const refresh = useRefreshLearning()
  const [file, setFile] = useState<File>()
  const issue = file && imageIssue(file)
  const [text, change] = useState('')
  const [copyError, setError] = useState<unknown>()
  const extract = useMutation({
    mutationFn: () => api.postApiWebQuizzesIdImage(quiz.id, { image: file }),
    onSuccess: (data) => change(data.text),
    onSettled: () => refresh(),
  })
  return (
    <Modal
      open
      wide
      title={t('Home.UsePicture')}
      close={() => {
        if (!extract.isPending) close()
      }}
      description={t('Quiz.ImageInfo')}
    >
      <input
        type="file"
        aria-label={t('Quiz.Image')}
        accept={imageTypes}
        disabled={extract.isPending}
        onChange={(e) => {
          setFile(e.currentTarget.files?.[0])
          change('')
          setError(undefined)
          extract.reset()
        }}
      />
      {issue && (
        <span role="alert" className="problem">
          {t(issue)}
        </span>
      )}
      <Problem error={extract.error || copyError} />
      {text || extract.isSuccess ? (
        <>
          <textarea
            rows={7}
            aria-label={t('Quiz.ImageText')}
            dir="auto"
            value={text}
            onChange={(e) => change(e.target.value)}
          />
          <div className="row end wrap">
            <button
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text)
                  setError(undefined)
                  notify(t('Translations.Copied'))
                } catch {
                  setError(new Error(t('Translations.CopyFailed')))
                }
              }}
            >
              <Clipboard />
              {t('Common.Copy')}
            </button>
            <button
              className="btn primary"
              disabled={!text.trim()}
              onClick={() => {
                close()
                show({ quizId: quiz.id, label: quiz.name, draft: text })
              }}
            >
              <Sparkles />
              {t('Home.AskAi')}
            </button>
          </div>
        </>
      ) : (
        <button
          className="btn primary"
          disabled={!file || !!issue || extract.isPending}
          onClick={() => extract.mutate()}
        >
          {extract.isPending ? <LoaderCircle className="animate-spin" /> : <Camera />}
          {t('Quiz.Extract')}
        </button>
      )}
    </Modal>
  )
}
