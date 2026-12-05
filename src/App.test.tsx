import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { AnnouncerProvider } from './announce'
import { mock } from './test/mockedSupabase'
import { makeRow } from './test/fixtures'

vi.mock('./supabase', async () => ({ supabase: (await import('./test/mockedSupabase')).mock.supabase }))

const BOARD = { id: 'b1', name: 'Roadmap', created_at: '2026-12-01T00:00:00Z', created_by: 'u1' }

function setup(rows: unknown[] = [makeRow({ id: 'c1', title: 'Write docs' }), makeRow({ id: 'c2', title: 'Fix bug', status: 'in-progress' })]) {
  mock.reset()
  mock.signIn({ id: 'u1', email: 'ana@example.com' })
  mock.respond('boards.select', BOARD)
  mock.respond('cards.select', rows)
  mock.respond('rpc.claim_my_invites', null)
  window.location.hash = '/boards/b1'
  return userEvent.setup({ advanceTimers: (ms) => void (vi.isFakeTimers() && vi.advanceTimersByTime(ms)) })
}

const renderApp = () =>
  render(
    <AnnouncerProvider>
      <App />
    </AnnouncerProvider>,
  )

const column = (id: string) => screen.getByTestId(`column-${id}`)
const titlesIn = (id: string) => within(column(id)).queryAllByRole('article').map((a) => within(a).getByRole('heading', { level: 3 }).textContent)

async function openBoard() {
  renderApp()
  await screen.findByText('Write docs')
}

describe('loading a board', () => {
  it('fetches the board\'s cards and places them in their columns', async () => {
    setup()
    await openBoard()
    expect(mock.callsTo('cards', 'select')[0].filters).toEqual([['board_id', 'b1']])
    expect(titlesIn('backlog')).toEqual(['Write docs'])
    expect(titlesIn('in-progress')).toEqual(['Fix bug'])
    expect(document.title).toBe('Roadmap – FlowBoard')
  })

  it('shows a friendly message for a board that does not exist', async () => {
    setup()
    mock.respond('boards.select', null)
    renderApp()
    expect(await screen.findByText(/this board doesn't exist/i)).toBeInTheDocument()
  })

  it('subscribes to realtime for this board and cleans up on unmount', async () => {
    setup()
    const { unmount } = render(<App />)
    await screen.findByText('Write docs')
    expect(mock.supabase.channel).toHaveBeenCalledWith('cards-b1')
    unmount()
    expect(mock.supabase.removeChannel).toHaveBeenCalled()
  })
})

describe('creating a card', () => {
  it('adds the card to the column it was created from and closes the dialog', async () => {
    const user = setup()
    await openBoard()
    mock.respond('cards.insert', makeRow({ id: 'new', title: 'Deploy', status: 'in-review' }))

    await user.click(within(column('in-review')).getByRole('button', { name: /add card/i }))
    await user.type(screen.getByLabelText(/name/i), 'Deploy')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const [insert] = mock.callsTo('cards', 'insert')
    expect(insert.payload).toMatchObject({ board_id: 'b1', title: 'Deploy', status: 'in-review' })
    await waitFor(() => expect(titlesIn('in-review')).toEqual(['Deploy']))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the dialog open with the typed text when the save fails', async () => {
    const user = setup()
    await openBoard()
    mock.respond('cards.insert', null, 'row-level security violation')

    await user.click(within(column('backlog')).getByRole('button', { name: /add card/i }))
    await user.type(screen.getByLabelText(/name/i), 'Doomed')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('row-level security violation')
    expect(screen.getByLabelText(/name/i)).toHaveValue('Doomed')
    expect(titlesIn('backlog')).toEqual(['Write docs'])
  })
})

describe('editing a card', () => {
  it('updates the card in place', async () => {
    const user = setup()
    await openBoard()

    await user.click(screen.getByRole('button', { name: 'Edit Write docs' }))
    const name = screen.getByLabelText(/name/i)
    expect(name).toHaveValue('Write docs')
    await user.clear(name)
    await user.type(name, 'Write better docs')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    const [update] = mock.callsTo('cards', 'update')
    expect(update.filters).toEqual([['id', 'c1']])
    expect(update.payload).toMatchObject({ title: 'Write better docs' })
    await waitFor(() => expect(titlesIn('backlog')).toEqual(['Write better docs']))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('moving the status in the dialog moves the card to that column', async () => {
    const user = setup()
    await openBoard()
    await user.click(screen.getByRole('button', { name: 'Edit Write docs' }))
    await user.selectOptions(screen.getByLabelText(/status/i), 'done')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(titlesIn('done')).toEqual(['Write docs']))
    expect(titlesIn('backlog')).toEqual([])
  })
})

describe('moving a card', () => {
  it('moves optimistically and persists only the new status', async () => {
    const user = setup()
    await openBoard()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Move Write docs to' }), 'done')

    expect(titlesIn('done')).toEqual(['Write docs'])
    expect(titlesIn('backlog')).toEqual([])
    const [update] = mock.callsTo('cards', 'update')
    expect(update.payload).toEqual({ status: 'done' })
    expect(update.filters).toEqual([['id', 'c1']])
  })

  it('announces the move to screen readers', async () => {
    const user = setup()
    await openBoard()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Move Write docs to' }), 'done')
    expect(await screen.findByText('Moved Write docs to Done')).toBeInTheDocument()
  })

  it('resyncs from the server and shows an error when the move fails', async () => {
    const user = setup()
    await openBoard()
    mock.respond('cards.update', null, 'move failed')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Move Write docs to' }), 'done')

    expect(await screen.findByText('move failed')).toBeInTheDocument()
    await waitFor(() => expect(mock.callsTo('cards', 'select').length).toBeGreaterThan(1)) // refetched
  })
})

describe('deleting a card (with undo)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  it('hides the card at once but only deletes after the 10s undo window', async () => {
    const user = setup()
    await openBoard()
    await user.click(screen.getByRole('button', { name: 'Delete Write docs' }))

    expect(titlesIn('backlog')).toEqual([])
    expect(screen.getByText('Card deleted')).toBeInTheDocument()
    expect(mock.callsTo('cards', 'delete')).toHaveLength(0)

    act(() => void vi.advanceTimersByTime(9_900))
    expect(mock.callsTo('cards', 'delete')).toHaveLength(0)
    act(() => void vi.advanceTimersByTime(200))

    expect(mock.callsTo('cards', 'delete')).toHaveLength(1)
    expect(mock.callsTo('cards', 'delete')[0].filters).toEqual([['id', 'c1']])
    expect(screen.queryByText('Card deleted')).not.toBeInTheDocument()
  })

  it('Undo restores the card and never deletes it', async () => {
    const user = setup()
    await openBoard()
    await user.click(screen.getByRole('button', { name: 'Delete Write docs' }))
    await user.click(screen.getByRole('button', { name: 'Undo' }))
    act(() => void vi.advanceTimersByTime(30_000))

    expect(titlesIn('backlog')).toEqual(['Write docs'])
    expect(mock.callsTo('cards', 'delete')).toHaveLength(0)
  })

  it('deleting from the edit dialog closes it and starts the undo window', async () => {
    const user = setup()
    await openBoard()
    await user.click(screen.getByRole('button', { name: 'Edit Write docs' }))
    await user.click(screen.getByRole('button', { name: 'Delete card' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Card deleted')).toBeInTheDocument()
  })

  it('starting a second delete commits the first one immediately', async () => {
    const user = setup()
    await openBoard()
    await user.click(screen.getByRole('button', { name: 'Delete Write docs' }))
    await user.click(screen.getByRole('button', { name: 'Delete Fix bug' }))
    expect(mock.callsTo('cards', 'delete').map((c) => c.filters[0][1])).toEqual(['c1'])
  })

  it('pausing the toast (hover) stops the countdown; leaving restarts it', async () => {
    const user = setup()
    await openBoard()
    await user.click(screen.getByRole('button', { name: 'Delete Write docs' }))
    const toast = screen.getByText('Card deleted').closest('.ui-toast') as HTMLElement

    await user.hover(toast)
    act(() => void vi.advanceTimersByTime(60_000))
    expect(mock.callsTo('cards', 'delete')).toHaveLength(0)

    await user.unhover(toast)
    act(() => void vi.advanceTimersByTime(10_100))
    expect(mock.callsTo('cards', 'delete')).toHaveLength(1)
  })
})

describe('realtime updates from teammates', () => {
  it('adds, updates and removes cards live', async () => {
    setup()
    await openBoard()

    act(() => mock.emitRealtime({ eventType: 'INSERT', new: makeRow({ id: 'c3', title: 'From teammate', status: 'done' }) }))
    expect(titlesIn('done')).toEqual(['From teammate'])

    act(() => mock.emitRealtime({ eventType: 'UPDATE', new: makeRow({ id: 'c3', title: 'Renamed', status: 'done' }) }))
    expect(titlesIn('done')).toEqual(['Renamed'])

    act(() => mock.emitRealtime({ eventType: 'DELETE', old: { id: 'c3' } }))
    expect(titlesIn('done')).toEqual([])
  })
})
