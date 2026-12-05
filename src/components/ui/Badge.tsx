import type { Priority } from '../../types'

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`ui-badge ui-badge-${priority.toLowerCase()}`}>{priority}</span>
}

export function CountPill({ count }: { count: number }) {
  return <span className="ui-count">{count}</span>
}
