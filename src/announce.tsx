import { createContext, useCallback, useContext, useState } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Announce = (message: string) => void
const AnnounceContext = createContext<Announce>(() => {})

/** Polite screen-reader announcements. The region lives on <body> so it still works while a modal makes #root inert. */
export function AnnouncerProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const announce = useCallback((m: string) => {
    // Clear first so repeating the same message is announced again.
    setMessage('')
    setTimeout(() => setMessage(m), 50)
  }, [])
  return (
    <AnnounceContext.Provider value={announce}>
      {children}
      {createPortal(
        <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {message}
        </div>,
        document.body,
      )}
    </AnnounceContext.Provider>
  )
}

export const useAnnounce = () => useContext(AnnounceContext)
