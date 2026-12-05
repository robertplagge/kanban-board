import { vi } from 'vitest'
import type { Session } from '@supabase/supabase-js'

type Result = { data: unknown; error: Error | null }
type Op = 'select' | 'insert' | 'update' | 'delete'

export interface RecordedCall {
  table: string
  op: Op
  payload?: unknown
  filters: [string, unknown][]
  order?: string
}

/**
 * In-memory stand-in for the Supabase client. Query builders are chainable and thenable, record
 * what was asked of them, and resolve with whatever the test queued via `respond`.
 * Nothing here touches the network.
 */
export function createSupabaseMock() {
  const calls: RecordedCall[] = []
  const rpcCalls: { fn: string; args: unknown }[] = []
  const responses = new Map<string, Result[]>()
  const fallback: Result = { data: [], error: null }
  let session: Session | null = null

  const next = (key: string): Result => {
    const queue = responses.get(key)
    if (!queue || queue.length === 0) return fallback
    return queue.length > 1 ? queue.shift()! : queue[0]
  }

  function from(table: string) {
    const call: RecordedCall = { table, op: 'select', filters: [] }
    let recorded = false
    const builder: Record<string, unknown> = {}
    // Only the first verb decides the op: `.insert(x).select()` stays an insert.
    const setOp = (op: Op) => (payload?: unknown) => {
      if (!recorded) {
        call.op = op
        if (op !== 'select') call.payload = payload
        calls.push(call)
        recorded = true
      }
      return builder
    }
    builder.select = setOp('select')
    builder.insert = setOp('insert')
    builder.update = setOp('update')
    builder.delete = setOp('delete')
    builder.eq = (col: string, val: unknown) => {
      call.filters.push([col, val])
      return builder
    }
    builder.order = (col: string) => {
      call.order = col
      return builder
    }
    builder.single = () => builder
    builder.maybeSingle = () => builder
    builder.then = (resolve: (r: Result) => unknown, reject?: (e: unknown) => unknown) =>
      Promise.resolve(next(`${table}.${call.op}`)).then(resolve, reject)
    return builder
  }

  const authListeners: ((event: string, s: Session | null) => void)[] = []
  const removeChannel = vi.fn()
  const channelHandlers: ((payload: unknown) => void)[] = []

  const supabase = {
    from: vi.fn(from),
    rpc: vi.fn((fn: string, args?: unknown) => {
      rpcCalls.push({ fn, args })
      return Promise.resolve(next(`rpc.${fn}`))
    }),
    channel: vi.fn(() => {
      const ch = {
        on: (_type: string, _filter: unknown, cb: (payload: unknown) => void) => {
          channelHandlers.push(cb)
          return ch
        },
        subscribe: () => ch,
      }
      return ch
    }),
    removeChannel,
    auth: {
      getSession: vi.fn(() => Promise.resolve({ data: { session } })),
      onAuthStateChange: vi.fn((cb: (event: string, s: Session | null) => void) => {
        authListeners.push(cb)
        return { data: { subscription: { unsubscribe: vi.fn() } } }
      }),
      signOut: vi.fn(() => Promise.resolve({ error: null })),
      signInWithPassword: vi.fn(() => Promise.resolve({ error: null })),
      signInWithOtp: vi.fn(() => Promise.resolve({ error: null })),
      signUp: vi.fn(() => Promise.resolve({ data: { session: null }, error: null })),
    },
  }

  return {
    supabase,
    calls,
    rpcCalls,
    /** Queue the result for `table.op` (e.g. `cards.insert`) or `rpc.fn_name`. */
    respond(key: string, data: unknown, error: string | null = null) {
      // postgrest-js errors extend Error, and the app checks `instanceof Error`.
      responses.set(key, [{ data, error: error ? new Error(error) : null }])
    },
    /** Forget recorded calls, queued responses and the session. Call in beforeEach. */
    reset() {
      calls.length = 0
      rpcCalls.length = 0
      responses.clear()
      channelHandlers.length = 0
      session = null
      vi.clearAllMocks()
    },
    signIn(user: { id: string; email: string }) {
      session = { user } as Session
    },
    /** Deliver a realtime postgres_changes payload to the board's channel subscription. */
    emitRealtime(payload: unknown) {
      channelHandlers.forEach((h) => h(payload))
    },
    callsTo(table: string, op: Op) {
      return calls.filter((c) => c.table === table && c.op === op)
    },
  }
}

export type SupabaseMock = ReturnType<typeof createSupabaseMock>
