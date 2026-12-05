import { useState } from 'react'
import type { FormEvent } from 'react'
import { COLUMNS, PRIORITIES } from '../types'
import type { CardData, ColumnId, Priority } from '../types'
import { Button, Field, Input, Modal, ModalFooter, Select, Textarea } from './ui'

interface Props {
  card: CardData | null
  /** Status preselected for a new card (from a column's "Add card"). */
  defaultColumn?: ColumnId
  onSave: (data: Omit<CardData, 'id'>, id?: string) => void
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
  const [confirming, setConfirming] = useState(false)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSave({ title: title.trim(), description: description.trim(), assignee: assignee.trim(), priority, dueDate, columnId }, card?.id)
  }

  return (
    <Modal title="Card" onClose={onClose} onSubmit={submit}>
      <Field label="Name">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enter card name..." required autoFocus />
      </Field>
      <Field label="Description" labelStyle="caps">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Add a description..." />
      </Field>
      <Field label="Assignee">
        <Input value={assignee} onChange={(e) => setAssignee(e.target.value)} placeholder="Who is responsible?" required />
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
        <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
      </Field>
      <ModalFooter>
        {card && confirming ? (
          <>
            <span className="ui-confirm-text">Delete this card?</span>
            <div className="group">
              <Button variant="danger-text" onClick={() => onDelete(card.id)}>
                Yes, delete
              </Button>
              <Button variant="ghost" onClick={() => setConfirming(false)}>
                Keep
              </Button>
            </div>
          </>
        ) : (
          <>
            {card ? (
              <Button variant="danger-text" onClick={() => setConfirming(true)}>
                Delete card
              </Button>
            ) : (
              <span />
            )}
            <div className="group">
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" type="submit">
                Save
              </Button>
            </div>
          </>
        )}
      </ModalFooter>
    </Modal>
  )
}
