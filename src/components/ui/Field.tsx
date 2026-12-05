import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

interface FieldProps {
  label: string
  /** "caps" is the small uppercase label used for secondary fields. */
  labelStyle?: 'default' | 'caps'
  children: ReactNode
  className?: string
  /** Shows a visible "(required)" marker; also set `required` on the control. */
  required?: boolean
}

export function Field({ label, labelStyle = 'default', children, className = '', required }: FieldProps) {
  return (
    <label className={`ui-field ${className}`}>
      <span className={`ui-label ui-label-${labelStyle}`}>
        {label}
        {required && <span className="ui-required"> (required)</span>}
      </span>
      {children}
    </label>
  )
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`ui-control ${className}`} {...rest} />
}

export function Textarea({ className = '', rows = 3, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`ui-control ui-textarea ${className}`} rows={rows} {...rest} />
}

export function Select({ className = '', children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`ui-control ui-select ${className}`} {...rest}>
      {children}
    </select>
  )
}
