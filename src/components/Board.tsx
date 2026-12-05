import { COLUMNS } from '../types'
import type { CardData, ColumnId } from '../types'
import Column from './Column'

interface Props {
  cards: CardData[]
  onMove: (id: string, columnId: ColumnId) => void
  onEdit: (card: CardData) => void
  onDelete: (id: string) => void
  onAddCard: (columnId: ColumnId) => void
}

export default function Board({ cards, onMove, onEdit, onDelete, onAddCard }: Props) {
  return (
    <main className="board">
      {COLUMNS.map((col) => (
        <Column
          key={col.id}
          id={col.id}
          label={col.label}
          cards={cards.filter((c) => c.columnId === col.id)}
          onMove={onMove}
          onEdit={onEdit}
          onDelete={onDelete}
          onAddCard={onAddCard}
        />
      ))}
    </main>
  )
}
