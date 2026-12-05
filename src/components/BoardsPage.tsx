import { useEffect, useState } from 'react'
import type { Board } from '../types'
import { boardFromRow, createBoard, fetchBoards } from '../boardsApi'
import { supabase } from '../supabase'
import { openBoard } from '../useHashRoute'
import { Button } from './ui'
import CreateBoardModal from './CreateBoardModal'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

export default function BoardsPage({ userId, onError }: { userId: string; onError: (msg: string | null) => void }) {
  const [boards, setBoards] = useState<Board[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    fetchBoards()
      .then((b) => {
        setBoards(b)
        onError(null)
      })
      .catch((e: Error) => onError(e.message))
      .finally(() => setLoading(false))
    const channel = supabase
      .channel('boards-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'boards' }, (payload) => {
        if (payload.eventType === 'DELETE') {
          const id = (payload.old as { id: string }).id
          setBoards((bs) => bs.filter((b) => b.id !== id))
        } else {
          const board = boardFromRow(payload.new as Parameters<typeof boardFromRow>[0])
          setBoards((bs) => (bs.some((b) => b.id === board.id) ? bs.map((b) => (b.id === board.id ? board : b)) : [...bs, board]))
        }
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [onError])

  const create = (name: string) => {
    setCreating(false)
    createBoard(name)
      .then((b) => openBoard(b.id))
      .catch((e: Error) => onError(e.message))
  }

  return (
    <div className="boards-page">
      <div className="boards-head">
        <h1 tabIndex={-1}>My Boards</h1>
        <Button variant="cta" icon="plus-button" onClick={() => setCreating(true)}>
          New Board
        </Button>
      </div>
      {loading ? (
        <p className="loading" role="status">Loading boards…</p>
      ) : boards.length === 0 ? (
        <p className="loading">No boards yet. Create your first one.</p>
      ) : (
        <div className="boards-grid">
          {boards.map((b) => (
            <button key={b.id} className="project-board" onClick={() => openBoard(b.id)}>
              <span className="project-board-title">{b.name}</span>
              <span className="project-board-date">{formatDate(b.createdAt)}</span>
              {b.createdBy !== userId && <span className="shared-tag">Shared with you</span>}
            </button>
          ))}
        </div>
      )}
      {creating && <CreateBoardModal onCreate={create} onClose={() => setCreating(false)} />}
    </div>
  )
}
