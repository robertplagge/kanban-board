import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Card from './Card'
import { makeCard } from '../test/fixtures'

function setup(card = makeCard()) {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onMove: vi.fn() }
  render(<Card card={card} {...handlers} />)
  return { user: userEvent.setup(), ...handlers, card }
}

describe('Card', () => {
  it('shows title, description, priority, assignee and due date', () => {
    setup(makeCard({ description: 'Details', assignee: 'Ana', priority: 'High', dueDate: '2026-12-24' }))
    expect(screen.getByText('Write docs')).toBeInTheDocument()
    expect(screen.getByText('Details')).toBeInTheDocument()
    expect(screen.getByText('Ana')).toBeInTheDocument()
    expect(screen.getByText('High')).toBeInTheDocument()
    expect(screen.getByText(/Due .*2026/)).toBeInTheDocument()
  })

  it('falls back to "Unassigned" and "No due date"', () => {
    setup()
    expect(screen.getByText('Unassigned')).toBeInTheDocument()
    expect(screen.getByText('Due No due date')).toBeInTheDocument()
  })

  it('opens for editing from the title button', async () => {
    const { user, onEdit, card } = setup()
    await user.click(screen.getByRole('button', { name: 'Edit Write docs' }))
    expect(onEdit).toHaveBeenCalledTimes(1) // not twice: the click must not bubble to the card
    expect(onEdit).toHaveBeenCalledWith(card)
  })

  it('opens for editing when the card body is clicked', () => {
    const { onEdit, card } = setup()
    fireEvent.click(screen.getByRole('article'))
    expect(onEdit).toHaveBeenCalledWith(card)
  })

  it('deletes without also opening the editor', async () => {
    const { user, onDelete, onEdit } = setup()
    await user.click(screen.getByRole('button', { name: 'Delete Write docs' }))
    expect(onDelete).toHaveBeenCalledWith('c1')
    expect(onEdit).not.toHaveBeenCalled()
  })

  it('moves via the "Move to" menu, which excludes the current column', async () => {
    const { user, onMove, onEdit } = setup(makeCard({ columnId: 'in-progress' }))
    const select = screen.getByRole('combobox', { name: 'Move Write docs to' })
    const options = Array.from(select.querySelectorAll('option')).map((o) => o.textContent)
    expect(options).toEqual(['Move to…', 'Backlog', 'In Review', 'Done'])
    await user.selectOptions(select, 'done')
    expect(onMove).toHaveBeenCalledWith('c1', 'done')
    expect(onEdit).not.toHaveBeenCalled()
  })

  it('puts the card id on the drag payload', () => {
    setup()
    const setData = vi.fn()
    fireEvent.dragStart(screen.getByRole('article'), { dataTransfer: { setData, effectAllowed: '' } })
    expect(setData).toHaveBeenCalledWith('text/plain', 'c1')
  })
})
