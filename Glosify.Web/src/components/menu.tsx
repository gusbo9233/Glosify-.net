'use client'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Ellipsis, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function Actions({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Menu.Root>
      <Menu.Trigger className="icon-btn" aria-label={title} title={title}>
        <Ellipsis />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content sideOffset={4} align="end" className="action-menu" collisionPadding={14}>
          {children}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

export function Choice({
  icon: Icon,
  children,
  onSelect,
  danger,
  disabled,
}: {
  icon: LucideIcon
  children: ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
}) {
  return (
    <Menu.Item disabled={disabled} onSelect={onSelect} className={'row' + (danger ? ' destructive' : '')}>
      <Icon size={17} />
      {children}
    </Menu.Item>
  )
}
