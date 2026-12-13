import type { ComponentProps } from 'react'

// Identity, SSO and routes which change the document language or permissions
// need a full navigation so the browser installs their cookies and headers.
export function DocumentLink(props: ComponentProps<'a'>) {
  return <a {...props} />
}
