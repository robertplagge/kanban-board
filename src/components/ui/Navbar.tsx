import type { ReactNode } from 'react'
import Logo from './Logo'

interface NavbarProps {
  actions?: ReactNode
}

export default function Navbar({ actions }: NavbarProps) {
  return (
    <nav className="ui-navbar" aria-label="Main">
      <div className="ui-navbar-brand">
        <a href="#/" className="ui-navbar-logo">
          <Logo />
          <span>FlowBoard</span>
        </a>
        <a href="#/" className="ui-navbar-link">
          Boards
        </a>
      </div>
      <div className="ui-navbar-actions">{actions}</div>
    </nav>
  )
}

/** Secondary bar: "Boards / <name>  <meta>" */
export function Breadcrumb({ name, meta }: { name: string; meta?: string }) {
  return (
    <div className="ui-breadcrumb">
      <a href="#/">Boards</a>
      <span className="sep" aria-hidden="true">/</span>
      <h1 tabIndex={-1}>{name}</h1>
      {meta && <span className="meta">{meta}</span>}
    </div>
  )
}
