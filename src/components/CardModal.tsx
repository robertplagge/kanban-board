import { useState } from 'react'
import type { FormEvent } from 'react'
import { COLUMNS, PRIORITIES } from '../types'
import type { CardData, ColumnId, Priority } from '../types'
import { Button, Field, Input, Modal, ModalFooter, Select, Textarea } from './ui'

interface Props {
  card: CardData | null
  /** Status preselected for a new card (from a column's "Add card"). */
  defaultColumn?: ColumnId
  onSave: (data: Omit<CardData, 'id'>, id?: string) => Promise<void>
  onDelete: (id: string) => void
  onClose: () => void
}

export default function CardModal({ card, defaultColumn = 'backlog', onSave, onDelete, onClose }: Props) {
  const [title, setTitle] = useState(card?.title ?? '')
  const [description, setDescription] = useState(card?.description ?? '')
  const [assignee, setAssignee] = useState(card?.assignee ?? '')
  const [priority, setPriority] = useState<Priority>(card?.priority ?? 'Medium')
  const [dueDate, setDueDate] = useState(card?.dueDate ?? '')
  const [columnId, setColumnId] = useState<ColumnId>(card?.columnId ?? defaultColumn)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Confirm before discarding edits (WCAG 3.3.4-friendly: Escape, Cancel and the close button all go through this).
  const dirty =
    title !== (card?.title ?? '') ||
    description !== (card?.description ?? '') ||
    assignee !== (card?.assignee ?? '') ||
    priority !== (card?.priority ?? 'Medium') ||
    dueDate !== (card?.dueDate ?? '') ||
    columnId !== (card?.columnId ?? defaultColumn)
  const requestClose = () => {
    if (!dirty || window.confirm('Discard your unsaved changes?')) onClose()
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSave({ title: title.trim(), description: description.trim(), assignee: assignee.trim(), priority, dueDate, columnId }, card?.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the card. Your changes are kept, so try again.')
      setBusy(false)
    }
  }

  return (
    <Modal title="Card" onClose={requestClose} onSubmit={submit}>
      <Field label="Name" required>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter card name..." maxLength={200} required />
      </Field>
      <Field label="Description" labelStyle="caps">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add a description..." maxLength={5000} />
      </Field>
      <Field label="Assignee">
        <Input value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Who is responsible? (optional)" maxLength={100} />
      </Field>
      <div className="form-row">
        <Field label="Status" labelStyle="caps">
          <Select value={columnId} onChange={(e) => setColumnId(e.target.value as ColumnId)}>
            {COLUMNS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Priority" labelStyle="caps">
          <Select value={priority} onChange={(e) => setPriority(e.target.value as Priority)}>
            {PRIORITIES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Due date" labelStyle="caps">
        <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
      </Field>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <ModalFooter>
        {card ? (
          <Button variant="danger-text" onClick={() => onDelete(card.id)}>
            Delete card
          </Button>
        ) : (
          <span />
        )}
        <div className="group">
          <Button variant="ghost" onClick={requestClose}>
            Cancel
          </Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </ModalFooter>
    </Modal>
  )
}
