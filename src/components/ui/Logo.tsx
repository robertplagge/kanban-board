import Icon from './Icon'

export default function Logo({ size = 32 }: { size?: 32 | 48 }) {
  return (
    <span className={`ui-logo ui-logo-${size}`}>
      <Icon name="logo" size={size === 48 ? 24 : 20} />
    </span>
  )
}
