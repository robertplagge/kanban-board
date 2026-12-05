import { useState } from 'react'
import type { CardData } from '../types'
import { Button, IconButton, PriorityBadge } from './ui'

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
  const [confirming, setConfirming] = useState(false)
  const [dragging, setDragging] = useState(false)

  if (confirming) {
    return (
      <article className="card confirm">
        <p className="ui-confirm-text">Delete "{card.title}"?</p>
        <div className="confirm-actions">
          <Button variant="danger-text" onClick={() => onDelete(card.id)}>
            Delete
          </Button>
          <Button variant="ghost" className="btn-sm" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      </article>
    )
  }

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
            setConfirming(true)
          }}
        />
      </div>
      {card.description && <p className="card-desc">{card.description}</p>}
      <div className="card-meta">
        <PriorityBadge priority={card.priority} />
        <span className="assignee">{card.assignee}</span>
      </div>
      <div className="due">Due {formatDate(card.dueDate)}</div>
    </article>
  )
}
