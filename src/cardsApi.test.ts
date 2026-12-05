import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mock } from './test/mockedSupabase'
import { makeCard, makeRow } from './test/fixtures'
import { fetchCards, fromRow, insertCard, moveCardStatus, removeCard, updateCard } from './cardsApi'

vi.mock('./supabase', async () => ({ supabase: (await import('./test/mockedSupabase')).mock.supabase }))

beforeEach(() => mock.reset())

const { id: _id, ...newCard } = makeCard({ title: 'Ship it', priority: 'High', assignee: 'Ana', dueDate: '2026-12-24', columnId: 'in-review' })

describe('fromRow', () => {
  it('maps database columns to the app model', () => {
    expect(fromRow(makeRow({ due_date: '2026-12-24', status: 'done', priority: 'Low' }))).toMatchObject({
      dueDate: '2026-12-24',
      columnId: 'done',
      priority: 'Low',
    })
  })

  it('turns a null due date into an empty string', () => {
    expect(fromRow(makeRow({ due_date: null })).dueDate).toBe('')
  })
})

describe('creating cards', () => {
  it('inserts a mapped row for the board and returns the saved card', async () => {
    mock.respond('cards.insert', makeRow({ id: 'new-1', title: 'Ship it', status: 'in-review', priority: 'High', due_date: '2026-12-24', assignee: 'Ana' }))
    const saved = await insertCard('b1', newCard)

    const [call] = mock.callsTo('cards', 'insert')
    expect(call.payload).toEqual({
      board_id: 'b1',
      title: 'Ship it',
      description: '',
      assignee: 'Ana',
      priority: 'High',
      due_date: '2026-12-24',
      status: 'in-review',
    })
    expect(saved).toMatchObject({ id: 'new-1', columnId: 'in-review', dueDate: '2026-12-24' })
  })

  it('stores an empty due date as null, not an empty string', async () => {
    mock.respond('cards.insert', makeRow())
    await insertCard('b1', { ...newCard, dueDate: '' })
    expect((mock.callsTo('cards', 'insert')[0].payload as { due_date: unknown }).due_date).toBeNull()
  })

  it('throws when Supabase reports an error', async () => {
    mock.respond('cards.insert', null, 'permission denied')
    await expect(insertCard('b1', newCard)).rejects.toMatchObject({ message: 'permission denied' })
  })
})

describe('loading cards', () => {
  it('fetches only the given board, oldest first, and maps rows', async () => {
    mock.respond('cards.select', [makeRow({ id: 'a' }), makeRow({ id: 'b', status: 'done' })])
    const cards = await fetchCards('b1')

    const [call] = mock.callsTo('cards', 'select')
    expect(call.filters).toEqual([['board_id', 'b1']])
    expect(call.order).toBe('created_at')
    expect(cards.map((c) => [c.id, c.columnId])).toEqual([['a', 'backlog'], ['b', 'done']])
  })

  it('throws on error', async () => {
    mock.respond('cards.select', null, 'boom')
    await expect(fetchCards('b1')).rejects.toMatchObject({ message: 'boom' })
  })
})

describe('editing cards', () => {
  it('updates the targeted card only', async () => {
    await updateCard('c9', newCard)
    const [call] = mock.callsTo('cards', 'update')
    expect(call.filters).toEqual([['id', 'c9']])
    expect(call.payload).toMatchObject({ title: 'Ship it', status: 'in-review', due_date: '2026-12-24' })
  })

  it('never sends board_id or created_by on update (ownership is not editable)', async () => {
    await updateCard('c9', newCard)
    const payload = mock.callsTo('cards', 'update')[0].payload as Record<string, unknown>
    expect(payload).not.toHaveProperty('board_id')
    expect(payload).not.toHaveProperty('created_by')
  })

  it('throws on error', async () => {
    mock.respond('cards.update', null, 'nope')
    await expect(updateCard('c9', newCard)).rejects.toMatchObject({ message: 'nope' })
  })
})

describe('moving cards', () => {
  it('changes only the status column', async () => {
    await moveCardStatus('c9', 'done')
    const [call] = mock.callsTo('cards', 'update')
    expect(call.payload).toEqual({ status: 'done' })
    expect(call.filters).toEqual([['id', 'c9']])
  })

  it('throws on error', async () => {
    mock.respond('cards.update', null, 'nope')
    await expect(moveCardStatus('c9', 'done')).rejects.toMatchObject({ message: 'nope' })
  })
})

describe('deleting cards', () => {
  it('deletes by id', async () => {
    await removeCard('c9')
    const [call] = mock.callsTo('cards', 'delete')
    expect(call.filters).toEqual([['id', 'c9']])
  })

  it('throws on error', async () => {
    mock.respond('cards.delete', null, 'nope')
    await expect(removeCard('c9')).rejects.toMatchObject({ message: 'nope' })
  })
})
