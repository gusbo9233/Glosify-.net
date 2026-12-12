import { pageData } from '@/lib/server'
import { Books } from '@/features/books/library'
export async function generateMetadata() {
  return { title: (await pageData()).text['Books.Title'] }
}
export default async function Page() {
  return <Books />
}
