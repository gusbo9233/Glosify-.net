import { notFound } from 'next/navigation'
import { isMode } from '@/features/quiz/session'
import { PreviewPractice } from '@/features/quiz/practice'

export default async function Page({ params }: PageProps<'/preview/quiz/sample/practice/[mode]'>) {
  const { mode } = await params
  if (!isMode(mode)) notFound()
  return <PreviewPractice key={mode} mode={mode} section="quiz" />
}
