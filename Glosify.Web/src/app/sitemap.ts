import type { MetadataRoute } from 'next'
import { documents, publicCultures, webOrigin } from '@/lib/public'
import { publicPath } from '@/lib/paths'

export default function sitemap(): MetadataRoute.Sitemap {
  return publicCultures.flatMap((locale) =>
    ['', ...documents].map((doc) => ({ url: new URL(publicPath(locale, doc), webOrigin).href })),
  )
}
