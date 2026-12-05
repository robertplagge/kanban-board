import { supabase } from './supabase'
import type { Board } from './types'

interface BoardRow {
  id: string
  name: string
  created_at: string
  created_by: string
}

export const boardFromRow = (r: BoardRow): Board => ({ id: r.id, name: r.name, createdAt: r.created_at, createdBy: r.created_by })

export async function fetchBoards(): Promise<Board[]> {
  const { data, error } = await supabase.from('boards').select('*').order('created_at')
  if (error) throw error
  return (data as BoardRow[]).map(boardFromRow)
}

export async function fetchBoard(id: string): Promise<Board | null> {
  const { data, error } = await supabase.from('boards').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? boardFromRow(data as BoardRow) : null
}

export async function createBoard(name: string): Promise<Board> {
  const { data, error } = await supabase.from('boards').insert({ name }).select().single()
  if (error) throw error
  return boardFromRow(data as BoardRow)
}
