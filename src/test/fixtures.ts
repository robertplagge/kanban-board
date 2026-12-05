import type { fromRow } from '../cardsApi'
import type { CardData } from '../types'

export const makeCard = (over: Partial<CardData> = {}): CardData => ({
  id: 'c1',
  title: 'Write docs',
  description: '',
  assignee: '',
  priority: 'Medium',
  dueDate: '',
  columnId: 'backlog',
  ...over,
})

/** A cards-table row as Supabase returns it. */
export const makeRow = (over: Partial<Parameters<typeof fromRow>[0]> = {}): Parameters<typeof fromRow>[0] => ({
  id: 'c1',
  title: 'Write docs',
  description: '',
  assignee: '',
  priority: 'Medium',
  due_date: null,
  status: 'backlog',
  ...over,
})
