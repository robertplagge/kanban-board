import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CardModal from './CardModal'
import { makeCard } from '../test/fixtures'

function setup(props: Partial<React.ComponentProps<typeof CardModal>> = {}) {
  const onSave = vi.fn().mockResolvedValue(undefined)
  const onDelete = vi.fn()
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(<CardModal card={null} onSave={onSave} onDelete={onDelete} onClose={onClose} {...props} />)
  return { user, onSave, onDelete, onClose }
}

describe('creating a card', () => {
  it('saves a new card with only a name; other fields use defaults', async () => {
    const { user, onSave } = setup()
    await user.type(screen.getByLabelText(/name/i), 'Plan launch')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith(
      { title: 'Plan launch', description: '', assignee: '', priority: 'Medium', dueDate: '', columnId: 'backlog' },
      undefined,
    )
  })

  it('does not save without a name', async () => {
    const { user, onSave } = setup()
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).not.toHaveBeenCalled()
  })

  it('trims whitespace from text fields', async () => {
    const { user, onSave } = setup()
    await user.type(screen.getByLabelText(/name/i), '  Spaced  ')
    await user.type(screen.getByLabelText(/assignee/i), '  Ana ')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave.mock.calls[0][0]).toMatchObject({ title: 'Spaced', assignee: 'Ana' })
  })

  it('starts in the column whose "Add card" opened it', async () => {
    const { user, onSave } = setup({ defaultColumn: 'in-review' })
    await user.type(screen.getByLabelText(/name/i), 'Review me')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave.mock.calls[0][0].columnId).toBe('in-review')
  })

  it('has no Delete button for a new card', () => {
    setup()
    expect(screen.queryByRole('button', { name: 'Delete card' })).not.toBeInTheDocument()
  })
})

describe('editing a card', () => {
  const card = makeCard({ id: 'c7', title: 'Old', description: 'desc', assignee: 'Bo', priority: 'Low', dueDate: '2026-12-31', columnId: 'done' })

  it('is prefilled and saves with the card id', async () => {
    const { user, onSave } = setup({ card })
    const name = screen.getByLabelText(/name/i)
    expect(name).toHaveValue('Old')
    expect(screen.getByLabelText(/status/i)).toHaveValue('done')
    await user.clear(name)
    await user.type(name, 'New')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave).toHaveBeenCalledWith(
      { title: 'New', description: 'desc', assignee: 'Bo', priority: 'Low', dueDate: '2026-12-31', columnId: 'done' },
      'c7',
    )
  })

  it('can change status and priority', async () => {
    const { user, onSave } = setup({ card })
    await user.selectOptions(screen.getByLabelText(/status/i), 'in-progress')
    await user.selectOptions(screen.getByLabelText(/priority/i), 'High')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(onSave.mock.calls[0][0]).toMatchObject({ columnId: 'in-progress', priority: 'High' })
  })

  it('Delete card calls onDelete with the card id', async () => {
    const { user, onDelete } = setup({ card })
    await user.click(screen.getByRole('button', { name: 'Delete card' }))
    expect(onDelete).toHaveBeenCalledWith('c7')
  })
})

describe('failed saves', () => {
  it('shows the error, announces it as an alert, and keeps the user\'s edits', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network down'))
    const { user, onClose } = setup({ onSave })
    await user.type(screen.getByLabelText(/name/i), 'Keep me')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Network down')
    expect(screen.getByLabelText(/name/i)).toHaveValue('Keep me')
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled() // can retry
    expect(onClose).not.toHaveBeenCalled()
  })
})
