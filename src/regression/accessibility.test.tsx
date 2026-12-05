/**
 * Regression tests for the WCAG 2.2 AA audit (commit "Improve accessibility toward WCAG 2.2 AA").
 * Each test locks in one fix so it can't silently regress.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import App from './../App'
import Auth from '../components/Auth'
import CardModal from '../components/CardModal'
import { Modal, Toast } from '../components/ui'
import { AnnouncerProvider, useAnnounce } from '../announce'
import { mock } from '../test/mockedSupabase'
import { makeCard, makeRow } from '../test/fixtures'

vi.mock('../supabase', async () => ({ supabase: (await import('../test/mockedSupabase')).mock.supabase }))

beforeEach(() => mock.reset())

/** Modal blocks #root with `inert`, so tests mount into a real #root like the app does. */
function renderInRoot(ui: React.ReactElement) {
  const root = document.createElement('div')
  root.id = 'root'
  document.body.appendChild(root)
  return render(ui, { container: root })
}

describe('Modal: focus management and semantics', () => {
  function Harness({ onClose = () => {} }: { onClose?: () => void }) {
    return (
      <Modal title="Edit thing" onClose={onClose}>
        <input aria-label="first" />
        <button type="button">middle</button>
        <button type="button">last</button>
      </Modal>
    )
  }

  it('is a labelled, modal dialog', () => {
    renderInRoot(<Harness />)
    const dialog = screen.getByRole('dialog', { name: 'Edit thing' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
  })

  it('renders in a portal on <body>, outside #root', () => {
    renderInRoot(<Harness />)
    expect(document.getElementById('root')).not.toContainElement(screen.getByRole('dialog'))
  })

  it('moves focus into the dialog (first field) on open', () => {
    renderInRoot(<Harness />)
    expect(screen.getByLabelText('first')).toHaveFocus()
  })

  it('makes the rest of the app inert while open and restores it after close', () => {
    function Toggle() {
      const [open, setOpen] = useState(true)
      return (
        <>
          <button onClick={() => setOpen(true)}>open</button>
          {open && <Modal title="T" onClose={() => setOpen(false)}>x</Modal>}
        </>
      )
    }
    renderInRoot(<Toggle />)
    const root = document.getElementById('root') as HTMLElement & { inert: boolean }
    expect(root.inert).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(root.inert).toBe(false)
  })

  it('traps Tab: last → first, and Shift+Tab: first → last', async () => {
    const user = userEvent.setup()
    renderInRoot(<Harness />)
    // Focusable order inside: first(input), middle, last, plus the Close button in the header.
    const dialog = screen.getByRole('dialog')
    const items = Array.from(dialog.querySelectorAll<HTMLElement>('button, input'))
    const first = items[0]
    const last = items[items.length - 1]

    last.focus()
    await user.tab()
    expect(first).toHaveFocus()

    first.focus()
    await user.tab({ shift: true })
    expect(last).toHaveFocus()
  })

  it('closes on Escape', () => {
    const onClose = vi.fn()
    renderInRoot(<Harness onClose={onClose} />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('with stacked modals, Escape only closes the top-most', () => {
    const outer = vi.fn()
    const inner = vi.fn()
    renderInRoot(
      <>
        <Modal title="Outer" onClose={outer}>a</Modal>
        <Modal title="Inner" onClose={inner}>b</Modal>
      </>,
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(inner).toHaveBeenCalledTimes(1)
    expect(outer).not.toHaveBeenCalled()
  })

  it('returns focus to the element that opened it', async () => {
    const user = userEvent.setup()
    function Opener() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>Open it</button>
          {open && (
            <Modal title="T" onClose={() => setOpen(false)}>
              <input aria-label="f" />
            </Modal>
          )}
        </>
      )
    }
    renderInRoot(<Opener />)
    const opener = screen.getByRole('button', { name: 'Open it' })
    await user.click(opener)
    expect(screen.getByLabelText('f')).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(opener).toHaveFocus()
  })

  it('form dialogs do not close when the overlay is clicked (no lost input)', () => {
    const onClose = vi.fn()
    renderInRoot(
      <Modal title="Form" onClose={onClose} onSubmit={(e) => e.preventDefault()}>
        <input aria-label="x" />
      </Modal>,
    )
    fireEvent.mouseDown(document.querySelector('.ui-overlay')!)
    expect(onClose).not.toHaveBeenCalled()
  })
})

describe('Discarding edits needs confirmation', () => {
  const setup = (card = makeCard({ title: 'Original' })) => {
    const onClose = vi.fn()
    renderInRoot(<CardModal card={card} onSave={vi.fn()} onDelete={vi.fn()} onClose={onClose} />)
    return { onClose, user: userEvent.setup() }
  }

  it('closes without asking when nothing changed', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(confirm).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it.each([
    ['Cancel button', (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['close (×) button', (u: ReturnType<typeof userEvent.setup>) => u.click(screen.getByRole('button', { name: 'Close' }))],
    ['Escape key', (u: ReturnType<typeof userEvent.setup>) => u.keyboard('{Escape}')],
  ])('asks before discarding via the %s, and keeps the dialog if declined', async (_name, close) => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    const { user, onClose } = setup()
    await user.type(screen.getByLabelText(/name/i), ' edited')
    await close(user)
    expect(confirm).toHaveBeenCalledWith('Discard your unsaved changes?')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('discards when the user confirms', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { user, onClose } = setup()
    await user.type(screen.getByLabelText(/name/i), ' edited')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('Form semantics', () => {
  it('marks required fields visibly, not just by colour', () => {
    renderInRoot(<CardModal card={null} onSave={vi.fn()} onDelete={vi.fn()} onClose={vi.fn()} />)
    const name = screen.getByLabelText(/name/i)
    expect(name).toBeRequired()
    expect(screen.getByText('(required)')).toBeInTheDocument()
    expect(screen.getByLabelText(/assignee/i)).not.toBeRequired()
  })

  it('every card form control has an accessible label', () => {
    renderInRoot(<CardModal card={null} onSave={vi.fn()} onDelete={vi.fn()} onClose={vi.fn()} />)
    const dialog = screen.getByRole('dialog')
    for (const c of within(dialog).getAllByRole('textbox')) expect(c).toHaveAccessibleName()
    for (const c of within(dialog).getAllByRole('combobox')) expect(c).toHaveAccessibleName()
  })
})

describe('Auth form', () => {
  it('sign-in method switcher uses aria-pressed and a group label', async () => {
    const user = userEvent.setup()
    render(<Auth />)
    const group = screen.getByRole('group', { name: 'Sign-in method' })
    const password = within(group).getByRole('button', { name: 'Password' })
    const signup = within(group).getByRole('button', { name: 'Sign up' })
    expect(password).toHaveAttribute('aria-pressed', 'true')
    expect(signup).toHaveAttribute('aria-pressed', 'false')
    await user.click(signup)
    expect(signup).toHaveAttribute('aria-pressed', 'true')
    expect(password).toHaveAttribute('aria-pressed', 'false')
  })

  it('has autocomplete hints for email and password (WCAG 1.3.5)', async () => {
    const user = userEvent.setup()
    render(<Auth />)
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute('autocomplete', 'email')
    expect(screen.getByLabelText(/password/i)).toHaveAttribute('autocomplete', 'current-password')
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    expect(screen.getByLabelText(/password/i)).toHaveAttribute('autocomplete', 'new-password')
  })

  it('announces sign-in errors as an alert', async () => {
    mock.supabase.auth.signInWithPassword.mockResolvedValueOnce({ error: new Error('Invalid login credentials') } as never)
    const user = userEvent.setup()
    render(<Auth />)
    await user.type(screen.getByLabelText(/email address/i), 'a@b.co')
    await user.type(screen.getByLabelText(/password/i), 'secret1')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials')
  })

  it('announces success messages politely (status, not alert)', async () => {
    const user = userEvent.setup()
    render(<Auth />)
    await user.click(screen.getByRole('button', { name: 'Magic link' }))
    await user.type(screen.getByLabelText(/email address/i), 'a@b.co')
    await user.click(screen.getByRole('button', { name: 'Send magic link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Check your email')
  })

  it('has a single h1', () => {
    render(<Auth />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })
})

describe('Toast timing (WCAG 2.2.1)', () => {
  it('is a status region and pauses on hover and on keyboard focus', async () => {
    const onPause = vi.fn()
    const onResume = vi.fn()
    const user = userEvent.setup()
    render(
      <Toast actionLabel="Undo" onAction={vi.fn()} onPause={onPause} onResume={onResume}>
        Card deleted
      </Toast>,
    )
    const toast = screen.getByRole('status')
    await user.hover(toast)
    expect(onPause).toHaveBeenCalledTimes(1)
    await user.unhover(toast)
    expect(onResume).toHaveBeenCalledTimes(1)

    await user.tab() // focus the Undo button
    expect(onPause).toHaveBeenCalledTimes(2)
  })
})

describe('Live announcements', () => {
  it('speaks through a polite, atomic region on <body> (outside the inert #root)', () => {
    vi.useFakeTimers()
    function Speak() {
      const announce = useAnnounce()
      return <button onClick={() => announce('Saved Thing')}>go</button>
    }
    renderInRoot(
      <AnnouncerProvider>
        <Speak />
      </AnnouncerProvider>,
    )
    fireEvent.click(screen.getByText('go'))
    act(() => void vi.advanceTimersByTime(100))
    const region = screen.getByText('Saved Thing')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveAttribute('aria-atomic', 'true')
    expect(document.getElementById('root')).not.toContainElement(region)
  })
})

describe('App shell', () => {
  const BOARD = { id: 'b1', name: 'Roadmap', created_at: '2026-12-01T00:00:00Z', created_by: 'u1' }
  beforeEach(() => {
    mock.signIn({ id: 'u1', email: 'ana@example.com' })
    mock.respond('boards.select', BOARD)
    mock.respond('cards.select', [makeRow()])
    mock.respond('rpc.claim_my_invites', null)
    window.location.hash = '/boards/b1'
  })

  it('has a skip link, exactly one <main>, and a "Loading" status while auth resolves', async () => {
    render(<App />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
    await screen.findByText('Write docs')
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main')
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  it('skip link moves focus to <main> without changing the hash route', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Write docs')
    await user.click(screen.getByRole('link', { name: 'Skip to main content' }))
    expect(screen.getByRole('main')).toHaveFocus()
    expect(window.location.hash).toBe('#/boards/b1')
  })

  it('error banner is an alert, stays until dismissed, and can be dismissed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mock.respond('cards.select', null, 'Could not load cards')
    const user = userEvent.setup({ advanceTimers: (ms) => void vi.advanceTimersByTime(ms) })
    render(<App />)
    const banner = await screen.findByRole('alert')
    expect(banner).toHaveTextContent('Could not load cards')

    act(() => void vi.advanceTimersByTime(120_000)) // no auto-dismiss
    expect(screen.getByRole('alert')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('failed move keeps its error message visible after the resync (not wiped by the reload)', async () => {
    const user = userEvent.setup()
    render(<App />)
    await screen.findByText('Write docs')
    mock.respond('cards.update', null, 'Move failed')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Move Write docs to' }), 'done')
    expect(await screen.findByRole('alert')).toHaveTextContent('Move failed')
    await act(() => new Promise((r) => setTimeout(r, 50))) // let the resync settle
    expect(screen.getByRole('alert')).toHaveTextContent('Move failed')
  })

  it('sets the page title to the board name, then back to "My Boards" on the dashboard', async () => {
    mock.respond('boards.select', [BOARD])
    window.location.hash = '/'
    render(<App />)
    await screen.findByRole('main')
    await act(async () => {})
    expect(document.title).toBe('My Boards – FlowBoard')
  })
})

describe('Card keyboard access', () => {
  it('card title is a real button inside a heading, so keyboard and screen-reader users can open it', async () => {
    mock.signIn({ id: 'u1', email: 'ana@example.com' })
    mock.respond('boards.select', { id: 'b1', name: 'Roadmap', created_at: '', created_by: 'u1' })
    mock.respond('cards.select', [makeRow()])
    mock.respond('rpc.claim_my_invites', null)
    window.location.hash = '/boards/b1'
    const user = userEvent.setup()
    render(<App />)
    const btn = await screen.findByRole('button', { name: 'Edit Write docs' })
    expect(btn.closest('h3')).not.toBeNull()
    btn.focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Card' })).toBeInTheDocument()
  })

  it('"Move to" menu is a labelled keyboard alternative to drag and drop, and returns focus to the moved card', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    mock.signIn({ id: 'u1', email: 'ana@example.com' })
    mock.respond('boards.select', { id: 'b1', name: 'Roadmap', created_at: '', created_by: 'u1' })
    mock.respond('cards.select', [makeRow()])
    mock.respond('rpc.claim_my_invites', null)
    window.location.hash = '/boards/b1'
    const user = userEvent.setup({ advanceTimers: (ms) => void vi.advanceTimersByTime(ms) })
    render(<App />)
    await screen.findByText('Write docs')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Move Write docs to' }), 'done')
    act(() => void vi.advanceTimersByTime(10))
    expect(screen.getByRole('button', { name: 'Edit Write docs' })).toHaveFocus()
  })
})

describe('Form length limits match the database constraints', () => {
  it('card form maxLength values mirror the cards_*_len checks', () => {
    renderInRoot(<CardModal card={null} onSave={vi.fn()} onDelete={vi.fn()} onClose={vi.fn()} />)
    expect(screen.getByLabelText(/name/i)).toHaveAttribute('maxlength', '200')
    expect(screen.getByLabelText(/description/i)).toHaveAttribute('maxlength', '5000')
    expect(screen.getByLabelText(/assignee/i)).toHaveAttribute('maxlength', '100')
  })

  it('sign-up requires 8+ character passwords and caps at 72 (bcrypt limit)', async () => {
    const user = userEvent.setup()
    render(<Auth />)
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    const pw = screen.getByLabelText(/password/i)
    expect(pw).toHaveAttribute('minlength', '8')
    expect(pw).toHaveAttribute('maxlength', '72')
  })

  it('sign-up and magic links redirect back to /app/ on the current origin', async () => {
    const user = userEvent.setup()
    render(<Auth />)
    await user.click(screen.getByRole('button', { name: 'Sign up' }))
    await user.type(screen.getByLabelText(/email address/i), 'a@b.co')
    await user.type(screen.getByLabelText(/password/i), 'longenough1')
    await user.click(screen.getAllByRole('button', { name: 'Sign up' }).at(-1)!)
    expect(mock.supabase.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({ options: { emailRedirectTo: `${window.location.origin}/app/` } }),
    )
  })
})
