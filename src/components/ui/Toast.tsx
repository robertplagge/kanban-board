import type { ReactNode } from 'react'

interface ToastProps {
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
}

export function Toast({ children, actionLabel, onAction }: ToastProps) {
  return (
    <div className="ui-toast" role="status">
      <span>{children}</span>
      {actionLabel && (
        <button type="button" className="ui-toast-action" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
