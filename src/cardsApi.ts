import { supabase } from './supabase'
import type { CardData, ColumnId, Priority } from './types'

interface CardRow {
  id: string
  title: string
  description: string
  assignee: string
  priority: Priority
  due_date: string | null
  status: ColumnId
}

export const fromRow = (r: CardRow): CardData => ({
  id: r.id,
  title: r.title,
  description: r.description,
  assignee: r.assignee,
  priority: r.priority,
  dueDate: r.due_date ?? '',
  columnId: r.status,
})

const toRow = (c: Omit<CardData, 'id'>) => ({
  title: c.title,
  description: c.description,
  assignee: c.assignee,
  priority: c.priority,
  due_date: c.dueDate || null,
  status: c.columnId,
})

export async function fetchCards(boardId: string): Promise<CardData[]> {
  const { data, error } = await supabase
    .from('cards')
    .select('*')
    .eq('board_id', boardId)
    .order('created_at')
  if (error) throw error
  return (data as CardRow[]).map(fromRow)
}

export async function insertCard(boardId: string, card: Omit<CardData, 'id'>): Promise<CardData> {
  const { data, error } = await supabase
    .from('cards')
    .insert({ ...toRow(card), board_id: boardId })
    .select()
    .single()
  if (error) throw error
  return fromRow(data as CardRow)
}

export async function updateCard(id: string, card: Omit<CardData, 'id'>): Promise<void> {
  const { error } = await supabase.from('cards').update(toRow(card)).eq('id', id)
  if (error) throw error
}

export async function moveCardStatus(id: string, status: ColumnId): Promise<void> {
  const { error } = await supabase.from('cards').update({ status }).eq('id', id)
  if (error) throw error
}

export async function removeCard(id: string): Promise<void> {
  const { error } = await supabase.from('cards').delete().eq('id', id)
  if (error) throw error
}
