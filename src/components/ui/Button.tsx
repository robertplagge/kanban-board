import type { ButtonHTMLAttributes, ReactNode } from 'react'
import Icon from './Icon'
import type { IconName } from './Icon'

export type ButtonVariant = 'primary' | 'cta' | 'ghost' | 'danger-text' | 'link'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: IconName
  fullWidth?: boolean
  children?: ReactNode
}

export function Button({
  variant = 'ghost',
  icon,
  fullWidth,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`ui-btn ui-btn-${variant}${fullWidth ? ' ui-btn-block' : ''} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={variant === 'cta' ? 18 : 16} />}
      {children}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName
  label: string
  size?: number
}

export function IconButton({ icon, label, size = 16, className = '', type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`ui-icon-btn ${className}`}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  )
}
