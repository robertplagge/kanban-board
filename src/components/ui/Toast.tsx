import type { ReactNode } from 'react'

interface ToastProps {
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
  /** Called while the pointer or keyboard focus is on the toast, so its timer can pause (WCAG 2.2.1). */
  onPause?: () => void
  onResume?: () => void
}

export function Toast({ children, actionLabel, onAction, onPause, onResume }: ToastProps) {
  return (
    <div
      className="ui-toast"
      role="status"
      onMouseEnter={onPause}
      onMouseLeave={onResume}
      onFocus={onPause}
      onBlur={onResume}
    >
      <span>{children}</span>
      {actionLabel && (
        <button type="button" className="ui-toast-action" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
