import { useState } from 'react'
import type { DragEvent } from 'react'
import type { CardData, ColumnId } from '../types'
import Card from './Card'
import { Button, CountPill, EmptyState } from './ui'

interface Props {
  id: ColumnId
  label: string
  cards: CardData[]
  onMove: (id: string, columnId: ColumnId) => void
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
  onAddCard: (columnId: ColumnId) => void
}

export default function Column({ id, label, cards, onMove, onEdit, onDelete, onAddCard }: Props) {
  const [over, setOver] = useState(false)

  const handleDrop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    const cardId = e.dataTransfer.getData('text/plain')
    if (cardId) onMove(cardId, id)
  }

  return (
    <section
      className={`column${over ? ' drag-over' : ''}`}
      data-testid={`column-${id}`}
      onDragOver={(e) => {
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={handleDrop}
    >
      <h2 className="column-title">
        <span>{label}</span>
        <CountPill count={cards.length} />
      </h2>
      <div className="column-cards">
        {cards.length === 0 ? (
          <EmptyState text="Drop a card here or add one below" />
        ) : (
          cards.map((card) => <Card key={card.id} card={card} onEdit={onEdit} onDelete={onDelete} onMove={onMove} />)
        )}
      </div>
      <Button variant="ghost" icon="plus" className="column-add" onClick={() => onAddCard(id)}>
        Add card
      </Button>
    </section>
  )
}
