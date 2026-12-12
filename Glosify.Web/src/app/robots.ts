import type { MetadataRoute } from 'next'
import { webOrigin } from '@/lib/public'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/transcripts/guide'],
      disallow: [
        '/api/',
        '/Identity/',
        '/Account/',
        '/account/',
        '/login',
        '/demo',
        '/sso/',
        '/extension/',
        '/admin',
        '/settings',
        '/payments',
        '/practice/',
        '/preview/',
        '/avatar',
        '/anki',
        '/books',
        '/quizzes',
        '/transcripts',
        '/translations',
        '/Admin/',
        '/Books/',
        '/Explore/',
        '/FlashcardQuiz/',
        '/Quiz/',
        '/Quizzes/',
        '/Transcripts/',
        '/TypingQuiz/',
      ],
    },
    sitemap: new URL('/sitemap.xml', webOrigin).href,
  }
}
