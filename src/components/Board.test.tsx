import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Board from './Board'
import { makeCard } from '../test/fixtures'

const cards = [
  makeCard({ id: 'a', title: 'Alpha', columnId: 'backlog' }),
  makeCard({ id: 'b', title: 'Beta', columnId: 'backlog' }),
  makeCard({ id: 'c', title: 'Gamma', columnId: 'done' }),
]

function setup() {
  const handlers = { onMove: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onAddCard: vi.fn() }
  render(<Board cards={cards} {...handlers} />)
  return { user: userEvent.setup(), ...handlers }
}

describe('Board', () => {
  it('renders four columns in order with cards sorted into the right one', () => {
    setup()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Backlog2', 'In Progress0', 'In Review0', 'Done1'])
    expect(within(screen.getByTestId('column-backlog')).getAllByRole('article')).toHaveLength(2)
    expect(within(screen.getByTestId('column-done')).getByText('Gamma')).toBeInTheDocument()
  })

  it('shows an empty-state hint in empty columns', () => {
    setup()
    expect(within(screen.getByTestId('column-in-review')).getByText(/drop a card here/i)).toBeInTheDocument()
  })

  it('moves a card when it is dropped on another column', () => {
    const { onMove } = setup()
    fireEvent.drop(screen.getByTestId('column-in-review'), { dataTransfer: { getData: () => 'a' } })
    expect(onMove).toHaveBeenCalledWith('a', 'in-review')
  })

  it('ignores drops that carry no card id', () => {
    const { onMove } = setup()
    fireEvent.drop(screen.getByTestId('column-done'), { dataTransfer: { getData: () => '' } })
    expect(onMove).not.toHaveBeenCalled()
  })

  it('"Add card" reports which column it belongs to', async () => {
    const { user, onAddCard } = setup()
    await user.click(within(screen.getByTestId('column-in-progress')).getByRole('button', { name: /add card/i }))
    expect(onAddCard).toHaveBeenCalledWith('in-progress')
  })
})
