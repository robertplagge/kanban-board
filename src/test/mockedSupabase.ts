import { createSupabaseMock } from './supabaseMock'

/** One shared fake client per test file. Used by `vi.mock('../supabase', ...)`; call `mock.reset()` in beforeEach. */
export const mock = createSupabaseMock()
