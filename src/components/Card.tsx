import { useState } from 'react'
import type { CardData } from '../types'
import { IconButton, PriorityBadge } from './ui'

interface Props {
  card: CardData
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
}

function formatDate(iso: string): string {
  if (!iso) return 'No due date'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function Card({ card, onEdit, onDelete }: Props) {
  const [dragging, setDragging] = useState(false)

  return (
    <article
      className={`card${dragging ? ' dragging' : ''}`}
      draggable
      onDragEnd={() => setDragging(false)}
      onDragStart={(e) => {
        setDragging(true)
        e.dataTransfer.setData('text/plain', card.id)
        e.dataTransfer.effectAllowed = 'move'
      }}
      onClick={() => onEdit(card)}
    >
      <div className="card-top">
        <h3 className="card-title">{card.title}</h3>
        <IconButton
          icon="close"
          size={14}
          label={`Delete ${card.title}`}
          className="card-delete"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(card.id)
          }}
        />
      </div>
      {card.description && <p className="card-desc">{card.description}</p>}
      <div className="card-meta">
        <PriorityBadge priority={card.priority} />
        <span className="assignee">{card.assignee || 'Unassigned'}</span>
      </div>
      <div className="due">Due {formatDate(card.dueDate)}</div>
    </article>
  )
}
