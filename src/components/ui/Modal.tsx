import { useEffect } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { IconButton } from './Button'

interface ModalProps {
  title: string
  onClose: () => void
  /** When set, the modal body is a <form> that calls this on submit. */
  onSubmit?: (e: FormEvent) => void
  width?: number
  children: ReactNode
}

export function Modal({ title, onClose, onSubmit, width = 512, children }: ModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const Body = onSubmit ? 'form' : 'div'
  return (
    <div className="ui-overlay" onMouseDown={onSubmit ? undefined : onClose}>
      <Body
        className="ui-modal"
        style={{ maxWidth: width }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        {...(onSubmit ? { onSubmit } : {})}
      >
        <div className="ui-modal-header">
          <h2>{title}</h2>
          <IconButton icon="close" label="Close" size={20} onClick={onClose} />
        </div>
        {children}
      </Body>
    </div>
  )
}

export function ModalFooter({ children }: { children: ReactNode }) {
  return <div className="ui-modal-footer">{children}</div>
}
