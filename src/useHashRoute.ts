import { useEffect, useState } from 'react'

/** Tiny hash router: `#/` is the dashboard, `#/boards/:id` is a board. */
export function useBoardRoute(): string | null {
  const parse = () => /^#\/boards\/([\w-]+)/.exec(window.location.hash)?.[1] ?? null
  const [boardId, setBoardId] = useState<string | null>(parse)
  useEffect(() => {
    const onChange = () => setBoardId(parse())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return boardId
}

export const openBoard = (id: string) => {
  window.location.hash = `/boards/${id}`
}
