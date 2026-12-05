import { useState } from 'react'
import { COLUMNS } from '../types'
import type { CardData, ColumnId } from '../types'
import { IconButton, PriorityBadge } from './ui'

interface Props {
  card: CardData
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
  onMove: (id: string, columnId: ColumnId) => void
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

export default function Card({ card, onEdit, onDelete, onMove }: Props) {
  const [dragging, setDragging] = useState(false)

  return (
    // Click on the card body is mouse convenience only: keyboard and screen-reader users open it with the title button.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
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
        <h3 className="card-title">
          <button
            type="button"
            className="card-title-btn"
            data-card-id={card.id}
            aria-label={`Edit ${card.title}`}
            onClick={(e) => {
              e.stopPropagation()
              onEdit(card)
            }}
          >
            {card.title}
          </button>
        </h3>
        <div className="card-actions">
          <select
            className="ui-control ui-select card-move card-move-select"
            aria-label={`Move ${card.title} to`}
            value=""
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              if (!e.target.value) return
              onMove(card.id, e.target.value as ColumnId)
              // The card re-mounts in its new column; hand focus to it so keyboard users keep their place.
              const id = card.id
              setTimeout(() => document.querySelector<HTMLElement>(`[data-card-id="${id}"]`)?.focus(), 0)
            }}
          >
            <option value="" disabled>
              Move to…
            </option>
            {COLUMNS.filter((c) => c.id !== card.columnId).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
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
