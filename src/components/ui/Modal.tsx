import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconButton } from './Button'

interface ModalProps {
  title: string
  onClose: () => void
  /** When set, the modal body is a <form> that calls this on submit. */
  onSubmit?: (e: FormEvent) => void
  width?: number
  children: ReactNode
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

// Open modals, top-most last: only the top one reacts to Escape.
const stack: symbol[] = []
let inertCount = 0

export function Modal({ title, onClose, onSubmit, width = 512, children }: ModalProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  // Captured during render, before autoFocus moves focus into the dialog.
  const [opener] = useState(() => document.activeElement as HTMLElement | null)

  useEffect(() => {
    const id = Symbol('modal')
    stack.push(id)

    // Make the rest of the app unreachable while the dialog is open.
    const root = document.getElementById('root')
    if (root) {
      inertCount++
      root.inert = true
    }

    const dialog = dialogRef.current
    // Land on the first form field if there is one, otherwise on the dialog itself.
    if (dialog && !dialog.contains(document.activeElement)) {
      ;(dialog.querySelector<HTMLElement>('input, textarea, select') ?? dialog).focus()
    }

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return
      if (e.key === 'Escape') {
        closeRef.current()
      } else if (e.key === 'Tab' && dialog) {
        const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
        if (items.length === 0) {
          e.preventDefault()
          dialog.focus()
          return
        }
        const first = items[0]
        const last = items[items.length - 1]
        const active = document.activeElement
        if (e.shiftKey && (active === first || active === dialog)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && active === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(id), 1)
      if (root && --inertCount === 0) root.inert = false
      if (opener && document.contains(opener)) opener.focus()
    }
  }, [opener])

  const Body = onSubmit ? 'form' : 'div'
  return createPortal(
    <div className="ui-overlay" onMouseDown={onSubmit ? undefined : onClose}>
      <Body
        ref={dialogRef as never}
        className="ui-modal"
        style={{ maxWidth: width }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onMouseDown={(e) => e.stopPropagation()}
        {...(onSubmit ? { onSubmit } : {})}
      >
        <div className="ui-modal-header">
          <h2 id={titleId}>{title}</h2>
          <IconButton icon="close" label="Close" size={20} onClick={onClose} />
        </div>
        {children}
      </Body>
    </div>,
    document.body,
  )
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="ui-modal-footer">{children}</div>
}
