import type { ReactNode } from 'react'
import { Icon } from './Icons'

interface Props {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
}

export function EmptyState({ icon, title, description, action }: Props) {
  return (
    <div className="empty">
      <div className="big" aria-hidden="true">{icon ?? <Icon name="clipboard" size={40} />}</div>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action}
    </div>
  )
}
