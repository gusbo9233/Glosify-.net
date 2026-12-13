import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { publicCultures, documents } from '@/lib/public'
import { legalDocument } from './document'

const contact = {
  controllerName: 'Test Operator',
  contactEmail: 'test@example.invalid',
  trialGrantCredits: 321,
}
const text = {
  'Legal.EnglishGoverns': 'Governing English version',
  'Legal.NoContact': 'Unavailable email address',
}

describe.each(publicCultures)('server-rendered public content in %s', (culture) => {
  it.each(documents)('renders %s with titles and destination links', async (name) => {
    const { Content, title, description } = await legalDocument(culture, name)
    const markup = renderToStaticMarkup(<Content contact={contact} text={text} />)
    expect(title.length).toBeGreaterThan(1)
    expect(description.length).toBeGreaterThan(1)
    expect(markup).toContain('<h1')
    expect(markup).not.toContain('undefined')
    expect(markup).toContain('mailto:' + contact.contactEmail)
    const preview = renderToStaticMarkup(<Content contact={{ ...contact, contactEmail: '' }} text={text} />)
    expect(preview).not.toContain('mailto:')
    expect(preview).toContain(text['Legal.NoContact'])
    if (name === 'privacy') {
      for (const host of ['Vercel', 'Fly.io']) expect(markup).toContain(host)
      expect(markup).not.toContain('Microsoft Azure')
      expect(markup).not.toContain('currently load font resources from Google')
    }
    if (name === 'terms') expect(markup).toContain(String(contact.trialGrantCredits))
    if (culture !== 'en-GB' && name !== 'support') expect(markup).toContain('href="/' + name + '/english"')
  })
})
