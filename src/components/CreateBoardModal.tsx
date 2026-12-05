import { useState } from 'react'
import type { FormEvent } from 'react'
import { Button, Field, Input, Modal } from './ui'

interface Props {
  onCreate: (name: string) => void
  onClose: () => void
}

export default function CreateBoardModal({ onCreate, onClose }: Props) {
  const [name, setName] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (name.trim()) onCreate(name.trim())
  }
  return (
    <Modal title="Create board" onClose={onClose} onSubmit={submit} width={448}>
      <Field label="Board name">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Product Roadmap" maxLength={100} required autoFocus />
      </Field>
      <div className="modal-buttons">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="primary" type="submit">
          Create
        </Button>
      </div>
    </Modal>
  )
}
