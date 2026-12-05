import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { cancelInvite, fetchPeople, inviteToBoard, removeMember } from '../membersApi'
import type { Person } from '../membersApi'
import { Button, Field, Input, Modal } from './ui'

interface Props {
  boardId: string
  isOwner: boolean
  userId: string
  onClose: () => void
  /** Called after the current user leaves the board. */
  onLeft: () => void
}

const ROLE_LABEL = { owner: 'Owner', member: 'Member', invited: 'Invited' } as const

export default function ShareModal({ boardId, isOwner, userId, onClose, onLeft }: Props) {
  const [people, setPeople] = useState<Person[]>([])
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(
    () => fetchPeople(boardId).then(setPeople).catch((e: Error) => setError(e.message)),
    [boardId],
  )
  useEffect(() => {
    load()
  }, [load])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    }
    setBusy(false)
  }

  const invite = (e: FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!value) return
    run(async () => {
      await inviteToBoard(boardId, value)
      setEmail('')
    })
  }

  return (
    <Modal title="Share board" onClose={onClose} width={448}>
      {isOwner && (
        <form className="share-invite" onSubmit={invite}>
          <Field label="Invite by email">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="teammate@example.com" maxLength={254} />
          </Field>
          <Button variant="primary" type="submit" disabled={busy || !email.trim()}>
            Invite
          </Button>
        </form>
      )}
      {isOwner && (
        <p className="share-hint">
          Invited people get access the next time they sign in with that email address.
        </p>
      )}
      <ul className="share-list">
        {people.map((p) => (
          <li key={`${p.role}-${p.userId ?? p.email}`} className="share-row">
            <span className="share-email">{p.email}</span>
            <span className="share-role">{ROLE_LABEL[p.role]}</span>
            {isOwner && p.role === 'member' && p.userId && (
              <Button variant="danger-text" disabled={busy} onClick={() => run(() => removeMember(boardId, p.userId!))}>
                Remove
              </Button>
            )}
            {isOwner && p.role === 'invited' && (
              <Button variant="ghost" disabled={busy} onClick={() => run(() => cancelInvite(boardId, p.email))}>
                Cancel
              </Button>
            )}
            {!isOwner && p.role === 'member' && p.userId === userId && (
              <Button
                variant="danger-text"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await removeMember(boardId, userId)
                    onLeft()
                  })
                }
              >
                Leave
              </Button>
            )}
          </li>
        ))}
      </ul>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  )
}
