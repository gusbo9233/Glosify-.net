import type { LegalProps } from './document'

export function Contact({ contact, text, support = false }: LegalProps & { support?: boolean }) {
  if (!contact.contactEmail) return <span>{text['Legal.NoContact']}</span>
  const subject = support ? '?subject=GlobeGlotter%20support' : ''
  return (
    <a dir="ltr" href={'mailto:' + contact.contactEmail + subject}>
      {contact.contactEmail}
    </a>
  )
}
