import logo from '../../assets/icons/logo.svg'
import plus from '../../assets/icons/plus.svg'
import plusButton from '../../assets/icons/plus-button.svg'
import upload from '../../assets/icons/upload.svg'
import closeA from '../../assets/icons/close-a.svg'
import closeB from '../../assets/icons/close-b.svg'

const ICONS = { logo, plus, 'plus-button': plusButton, upload } as const
export type IconName = keyof typeof ICONS | 'close'

interface Props {
  name: IconName
  size?: number
  className?: string
}

/**
 * Renders a Figma SVG as a CSS mask so it inherits `color`
 * (works in both themes). `close` is made of two strokes.
 */
export default function Icon({ name, size = 16, className = '' }: Props) {
  const layers = name === 'close' ? [closeA, closeB] : [ICONS[name]]
  return (
    <span
      className={`icon ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {layers.map((src) => (
        <span
          key={src}
          className="icon-layer"
          style={{ WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` }}
        />
      ))}
    </span>
  )
}
