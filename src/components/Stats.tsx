import { COLUMNS, PRIORITIES } from '../types'
import type { CardData } from '../types'

interface Props {
  cards: CardData[]
}

const RADIUS = 52
const CIRC = 2 * Math.PI * RADIUS

export default function Stats({ cards }: Props) {
  const total = cards.length
  const done = cards.filter((c) => c.columnId === 'done')
  const pct = total === 0 ? 0 : Math.round((done.length / total) * 100)
  const today = new Date().toISOString().slice(0, 10)
  const overdue = cards.filter((c) => c.columnId !== 'done' && c.dueDate && c.dueDate < today).length

  return (
    <section className="stats" aria-label="Progress summary">
      <h2 className="stats-title">Progress</h2>
      <div className="stats-grid">
        <div className="stat-panel ring-panel">
          <svg viewBox="0 0 120 120" className="ring" role="img" aria-label={`${pct}% complete`}>
            <circle className="ring-track" cx="60" cy="60" r={RADIUS} />
            <circle
              className="ring-fill"
              cx="60"
              cy="60"
              r={RADIUS}
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - pct / 100)}
              transform="rotate(-90 60 60)"
            />
            <text x="60" y="58" className="ring-pct">{pct}%</text>
            <text x="60" y="76" className="ring-sub">complete</text>
          </svg>
          <p className="ring-caption">
            <strong>{done.length}</strong> of <strong>{total}</strong> tasks completed
          </p>
        </div>

        <div className="stat-panel">
          <h3>By status</h3>
          {COLUMNS.map((col) => {
            const n = cards.filter((c) => c.columnId === col.id).length
            return (
              <div className="bar-row" key={col.id}>
                <span className="bar-label">{col.label}</span>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className={`bar-fill status-${col.id}`}
                    style={{ width: total ? `${(n / total) * 100}%` : '0%' }}
                  />
                </div>
                <span className="bar-n">{n}</span>
              </div>
            )
          })}
        </div>

        <div className="stat-panel">
          <h3>Completed by priority</h3>
          {PRIORITIES.map((p) => {
            const n = done.filter((c) => c.priority === p).length
            return (
              <div className="bar-row" key={p}>
                <span className="bar-label">{p}</span>
                <div className="bar-track" aria-hidden="true">
                  <div
                    className={`bar-fill prio-${p.toLowerCase()}`}
                    style={{ width: done.length ? `${(n / done.length) * 100}%` : '0%' }}
                  />
                </div>
                <span className="bar-n">{n}</span>
              </div>
            )
          })}
          <p className="overdue">{overdue > 0 ? `Overdue: ${overdue} open task${overdue > 1 ? 's' : ''}` : 'Nothing overdue'}</p>
        </div>
      </div>
    </section>
  )
}
