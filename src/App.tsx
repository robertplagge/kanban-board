import { useCallback, useEffect, useRef, useState } from 'react'
import { useAnnounce } from './announce'
import type { Session } from '@supabase/supabase-js'
import Board from './components/Board'
import BoardsPage from './components/BoardsPage'
import Stats from './components/Stats'
import CardModal from './components/CardModal'
import Auth from './components/Auth'
import ThemeToggle from './components/ThemeToggle'
import { Avatar, Breadcrumb, Button, Navbar, Toast } from './components/ui'
import { supabase } from './supabase'
import ShareModal from './components/ShareModal'
import { claimInvites } from './membersApi'
import { fetchBoard } from './boardsApi'
import { fetchCards, fromRow, insertCard, moveCardStatus, removeCard, updateCard } from './cardsApi'
import { useBoardRoute } from './useHashRoute'
import { COLUMNS } from './types'
import type { CardData, ColumnId } from './types'

const UNDO_MS = 10000
const THEME_KEY = 'kanban-board-theme'
type Theme = 'light' | 'dark'

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* ignore */
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [theme, setTheme] = useState<Theme>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setAuthReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!authReady) return <div className="loading" role="status">Loading…</div>
  if (!session) return <Auth />
  return (
    <Shell
      userId={session.user.id}
      email={session.user.email ?? ''}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
    />
  )
}

interface ShellProps {
  userId: string
  email: string
  theme: Theme
  onToggleTheme: () => void
}

/** Navbar + error banner + the current route (dashboard or a board). */
function Shell({ userId, email, theme, onToggleTheme }: ShellProps) {
  const boardId = useBoardRoute()
  const [error, setError] = useState<string | null>(null)
  const [claimed, setClaimed] = useState(false)

  // Accept any pending board invites for this (confirmed) email before loading boards.
  useEffect(() => {
    claimInvites()
      .catch(() => {})
      .finally(() => setClaimed(true))
  }, [])

  // Errors stay until dismissed: auto-hiding them would fail WCAG 2.2.1 for slower readers.

  // Route changes: set the page title (board pages refine it once the name loads) and move focus to the new page's heading.
  const mainRef = useRef<HTMLElement>(null)
  const firstRoute = useRef(true)
  useEffect(() => {
    if (!boardId) document.title = 'My Boards – FlowBoard'
    if (firstRoute.current) {
      firstRoute.current = false
      return
    }
    const t = setTimeout(() => (mainRef.current?.querySelector<HTMLElement>('h1') ?? mainRef.current)?.focus(), 0)
    return () => clearTimeout(t)
  }, [boardId])

  return (
    <div className="app">
      <a
        className="skip-link"
        href="#main"
        onClick={(e) => {
          // Don't touch location.hash: it drives the router.
          e.preventDefault()
          mainRef.current?.focus()
        }}
      >
        Skip to main content
      </a>
      <Navbar
        actions={
          <>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <Avatar name={email} />
            <Button variant="ghost" className="nav-signout" onClick={() => supabase.auth.signOut()}>
              Sign out
            </Button>
          </>
        }
      />
      {error && (
        <div className="banner" role="alert">
          <span>{error}</span>
          <button type="button" className="banner-close" aria-label="Dismiss" onClick={() => setError(null)}>
            ×
          </button>
        </div>
      )}
      <main id="main" tabIndex={-1} ref={mainRef}>
        {!claimed ? (
          <div className="loading" role="status">
            Loading…
          </div>
        ) : boardId ? (
          <BoardView key={boardId} boardId={boardId} userId={userId} onError={setError} />
        ) : (
          <BoardsPage userId={userId} onError={setError} />
        )}
      </main>
    </div>
  )
}

type ModalState = { card: CardData | null; columnId?: ColumnId } | null

function BoardView({ boardId, userId, onError }: { boardId: string; userId: string; onError: (msg: string | null) => void }) {
  const [boardName, setBoardName] = useState<string | null>(null)
  const [ownerId, setOwnerId] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [missing, setMissing] = useState(false)
  const [cards, setCards] = useState<CardData[]>([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState<ModalState>(null)
  const announce = useAnnounce()

  useEffect(() => {
    if (boardName) document.title = `${boardName} – FlowBoard`
  }, [boardName])

  const reload = useCallback(
    (clearError = true) =>
      fetchCards(boardId)
        .then((c) => {
          setCards(c)
          if (clearError) onError(null)
        })
        .catch((e: Error) => onError(e.message)),
    [boardId, onError],
  )

  useEffect(() => {
    fetchBoard(boardId)
      .then((b) => {
        if (b) {
          setBoardName(b.name)
          setOwnerId(b.createdBy)
        } else setMissing(true)
      })
      .catch((e: Error) => onError(e.message))
    reload().finally(() => setLoading(false))
    // Realtime: teammates' changes to this board's cards appear live.
    const channel = supabase
      .channel(`cards-${boardId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'cards', filter: `board_id=eq.${boardId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const id = (payload.old as { id: string }).id
            setCards((cs) => cs.filter((c) => c.id !== id))
          } else {
            const card = fromRow(payload.new as Parameters<typeof fromRow>[0])
            setCards((cs) =>
              cs.some((c) => c.id === card.id) ? cs.map((c) => (c.id === card.id ? card : c)) : [...cs, card],
            )
          }
        },
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [boardId, reload, onError])

  const fail = (e: unknown) => {
    onError(e instanceof Error ? e.message : 'Something went wrong')
    reload(false) // resync with the server after a failed optimistic update, keeping the error visible
  }

  // Throws on failure so the modal stays open with the user's edits.
  const saveCard = async (data: Omit<CardData, 'id'>, id?: string) => {
    if (id) {
      await updateCard(id, data)
      setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...data } : c)))
      announce(`Saved ${data.title}`)
    } else {
      const card = await insertCard(boardId, data)
      setCards((cs) => (cs.some((c) => c.id === card.id) ? cs : [...cs, card]))
      announce(`Added ${card.title} to ${COLUMNS.find((c) => c.id === card.columnId)?.label}`)
    }
    setModal(null)
  }

  // Delete with undo: hide the card now, really delete after the toast expires.
  const pendingDelete = useRef<{ card: CardData; timer: ReturnType<typeof setTimeout> } | null>(null)
  const [undoCard, setUndoCard] = useState<CardData | null>(null)

  const commitDelete = () => {
    const p = pendingDelete.current
    if (!p) return
    clearTimeout(p.timer)
    pendingDelete.current = null
    setUndoCard(null)
    removeCard(p.card.id).catch(fail)
  }

  const deleteCard = (id: string) => {
    const card = cards.find((c) => c.id === id)
    if (!card) return
    commitDelete() // finish any earlier pending delete first
    setModal(null)
    setCards((cs) => cs.filter((c) => c.id !== id))
    setUndoCard(card)
    pendingDelete.current = { card, timer: setTimeout(commitDelete, UNDO_MS) }
  }

  // Hovering or focusing the toast pauses the countdown so the Undo can't vanish mid-reach.
  const pauseDelete = () => {
    if (pendingDelete.current) clearTimeout(pendingDelete.current.timer)
  }
  const resumeDelete = () => {
    if (pendingDelete.current) pendingDelete.current.timer = setTimeout(commitDelete, UNDO_MS)
  }

  const undoDelete = () => {
    const p = pendingDelete.current
    if (!p) return
    clearTimeout(p.timer)
    pendingDelete.current = null
    setUndoCard(null)
    setCards((cs) => (cs.some((c) => c.id === p.card.id) ? cs : [...cs, p.card]))
  }

  const moveCard = (id: string, columnId: ColumnId) => {
    const card = cards.find((c) => c.id === id)
    if (!card || card.columnId === columnId) return
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, columnId } : c)))
    announce(`Moved ${card.title} to ${COLUMNS.find((c) => c.id === columnId)?.label}`)
    moveCardStatus(id, columnId).catch(fail)
  }

  if (missing) {
    return (
      <p className="loading">
        This board doesn't exist. <a href="#/">Back to boards</a>
      </p>
    )
  }

  return (
    <>
      <div className="board-bar">
        <Breadcrumb name={boardName ?? 'Loading board…'} meta={`${COLUMNS.length} columns`} />
        <Button variant="ghost" onClick={() => setSharing(true)}>
          Share
        </Button>
      </div>
      {loading ? (
        <div className="loading" role="status">
          Loading board…
        </div>
      ) : (
        <Board
          cards={cards}
          onMove={moveCard}
          onEdit={(card) => setModal({ card })}
          onDelete={deleteCard}
          onAddCard={(columnId) => setModal({ card: null, columnId })}
        />
      )}
      <Stats cards={cards} />
      {sharing && (
        <ShareModal
          boardId={boardId}
          isOwner={ownerId === userId}
          userId={userId}
          onClose={() => setSharing(false)}
          onLeft={() => {
            setSharing(false)
            window.location.hash = '/'
          }}
        />
      )}
      {undoCard && (
        <Toast actionLabel="Undo" onAction={undoDelete} onPause={pauseDelete} onResume={resumeDelete}>
          Card deleted
        </Toast>
      )}
      {modal && (
        <CardModal
          card={modal.card}
          defaultColumn={modal.columnId}
          onSave={saveCard}
          onDelete={deleteCard}
          onClose={() => setModal(null)}
        />
      )}
    </>
  )
}
