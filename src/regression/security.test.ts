/**
 * Regression tests for the ownership / RLS security audit
 * (commit "Add owner/member access control, RLS migration, and board sharing").
 *
 * Two layers:
 *  1. Client payloads: the app must never try to write columns the database no longer lets it write,
 *     and invite/membership calls must be scoped correctly.
 *  2. The migration itself: static checks on the SQL so a future edit can't quietly reopen a hole.
 *     (These can't prove the policies behave; they guard the properties the audit relied on.)
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mock } from '../test/mockedSupabase'
import { makeCard, makeRow } from '../test/fixtures'
import { insertCard, updateCard } from '../cardsApi'
import { createBoard } from '../boardsApi'
import { cancelInvite, claimInvites, fetchPeople, inviteToBoard, removeMember } from '../membersApi'

vi.mock('../supabase', async () => ({ supabase: (await import('../test/mockedSupabase')).mock.supabase }))

beforeEach(() => mock.reset())

const { id: _id, ...card } = makeCard()

describe('client never writes columns the database owns', () => {
  it('insertCard sends only granted columns (no created_by, no id)', async () => {
    mock.respond('cards.insert', makeRow())
    await insertCard('b1', card)
    const keys = Object.keys(mock.callsTo('cards', 'insert')[0].payload as object).sort()
    expect(keys).toEqual(['assignee', 'board_id', 'description', 'due_date', 'priority', 'status', 'title'])
  })

  it('updateCard sends only granted columns', async () => {
    await updateCard('c1', card)
    const keys = Object.keys(mock.callsTo('cards', 'update')[0].payload as object).sort()
    expect(keys).toEqual(['assignee', 'description', 'due_date', 'priority', 'status', 'title'])
  })

  it('createBoard sends only the name; the owner comes from the database, not the client', async () => {
    mock.respond('boards.insert', { id: 'b1', name: 'X', created_at: '', created_by: 'u1' })
    await createBoard('X')
    expect(mock.callsTo('boards', 'insert')[0].payload).toEqual({ name: 'X' })
  })
})

describe('sharing goes through the server-side functions', () => {
  it('invites via the invite_to_board RPC (owner check happens in the database)', async () => {
    await inviteToBoard('b1', 'Friend@Example.com')
    expect(mock.rpcCalls).toEqual([{ fn: 'invite_to_board', args: { p_board_id: 'b1', p_email: 'Friend@Example.com' } }])
    expect(mock.callsTo('board_invites', 'insert')).toHaveLength(0) // no direct table inserts
  })

  it('claims invites via the claim_my_invites RPC and never inserts board_members directly', async () => {
    await claimInvites()
    expect(mock.rpcCalls.map((c) => c.fn)).toEqual(['claim_my_invites'])
    expect(mock.callsTo('board_members', 'insert')).toHaveLength(0)
  })

  it('lists people via the board_people RPC and maps rows', async () => {
    mock.respond('rpc.board_people', [
      { user_id: 'u1', email: 'owner@x.co', role: 'owner' },
      { user_id: null, email: 'pending@x.co', role: 'invited' },
    ])
    expect(await fetchPeople('b1')).toEqual([
      { userId: 'u1', email: 'owner@x.co', role: 'owner' },
      { userId: null, email: 'pending@x.co', role: 'invited' },
    ])
  })

  it('removing a member is scoped to BOTH board and user (never a bulk delete)', async () => {
    await removeMember('b1', 'u2')
    expect(mock.callsTo('board_members', 'delete')[0].filters).toEqual([['board_id', 'b1'], ['user_id', 'u2']])
  })

  it('cancelling an invite is scoped to BOTH board and email', async () => {
    await cancelInvite('b1', 'a@b.co')
    expect(mock.callsTo('board_invites', 'delete')[0].filters).toEqual([['board_id', 'b1'], ['email', 'a@b.co']])
  })

  it('surfaces permission errors from the database instead of swallowing them', async () => {
    mock.respond('rpc.invite_to_board', null, 'Only the board owner can invite people')
    await expect(inviteToBoard('b1', 'a@b.co')).rejects.toThrow('Only the board owner can invite people')
  })
})

describe('no real database is reachable from tests', () => {
  it('uses the dummy Supabase env, not real credentials', () => {
    expect(import.meta.env.VITE_SUPABASE_URL).toBe('http://supabase.invalid')
  })
})

// ── The migration ────────────────────────────────────────────────────────
const sql = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261205_ownership_rls.sql'), 'utf8')
// Strip comments so commented-out code can't satisfy or trip a check.
const code = sql.replace(/--.*$/gm, '')
const statements = code.split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean)

describe('ownership migration', () => {
  it('replaces every blanket "Authenticated users can …" policy', () => {
    for (const verb of ['view', 'add', 'update', 'delete']) {
      expect(code).toMatch(new RegExp(`drop policy "Authenticated users can ${verb} (boards|cards)"`, 'i'))
    }
  })

  it('never creates a policy that allows everything (using/with check true)', () => {
    expect(code).not.toMatch(/using\s*\(\s*true\s*\)/i)
    expect(code).not.toMatch(/with check\s*\(\s*true\s*\)/i)
  })

  it('every policy is limited to the authenticated role', () => {
    const policies = statements.filter((s) => /^create policy/i.test(s))
    expect(policies.length).toBeGreaterThanOrEqual(10)
    for (const p of policies) expect(p).toMatch(/ to authenticated /i)
  })

  it('enables RLS on the new sharing tables', () => {
    expect(code).toMatch(/alter table public\.board_members enable row level security/i)
    expect(code).toMatch(/alter table public.board_invites enable row level security/i)
  })

  it('makes ownership mandatory (created_by NOT NULL on boards and cards)', () => {
    expect(code).toMatch(/alter table public\.boards alter column created_by set not null/i)
    expect(code).toMatch(/alter table public\.cards\s+alter column created_by set not null/i)
  })

  it('every SECURITY DEFINER function pins an empty search_path (prevents search-path hijacking)', () => {
    const fns = statements.filter((s) => /^create function/i.test(s))
    expect(fns.length).toBe(5)
    for (const f of fns) {
      if (/security definer/i.test(f)) expect(f).toMatch(/set search_path = ''/i)
    }
  })

  it('revokes function execution from public and anon, grants it only to authenticated', () => {
    const revoke = statements.find((s) => /^revoke execute on function/i.test(s))!
    const grant = statements.find((s) => /^grant execute on function/i.test(s))!
    expect(revoke).toMatch(/from public, anon$/i)
    expect(grant).toMatch(/to authenticated$/i)
    for (const fn of ['is_board_owner', 'is_board_member', 'invite_to_board', 'claim_my_invites', 'board_people']) {
      expect(revoke).toContain(fn)
      expect(grant).toContain(fn)
    }
  })

  it('starts from zero table privileges, then grants least privilege', () => {
    expect(code).toMatch(/revoke all on public\.boards, public\.cards, public\.board_members, public\.board_invites from anon, authenticated/i)
    expect(code).not.toMatch(/grant [^;]*\bto anon\b/i)
    expect(code).not.toMatch(/grant all\b/i)
  })

  it('column grants keep created_by and id out of reach of clients', () => {
    const colGrants = statements.filter((s) => /^grant (insert|update) \(/i.test(s))
    expect(colGrants).toHaveLength(3) // boards (insert+update name), cards insert, cards update
    for (const g of colGrants) expect(g).not.toMatch(/created_by|\bid\b/i)
  })

  it('board_members and board_invites are read/delete only for clients; rows come from the RPCs', () => {
    expect(code).toMatch(/grant select, delete on public\.board_members to authenticated/i)
    expect(code).toMatch(/grant select, delete on public\.board_invites to authenticated/i)
    expect(code).not.toMatch(/grant [^;]*insert[^;]* on public\.board_(members|invites)/i)
  })

  it('only the board owner can rename or delete a board', () => {
    const upd = statements.find((s) => /create policy "Owner can rename board"/i.test(s))!
    const del = statements.find((s) => /create policy "Owner can delete board"/i.test(s))!
    expect(upd).toMatch(/created_by = \(select auth\.uid\(\)\)/i)
    expect(del).toMatch(/created_by = \(select auth\.uid\(\)\)/i)
  })

  it('cards can only be added by a board member, stamped with their own id', () => {
    const ins = statements.find((s) => /create policy "Members can add cards"/i.test(s))!
    expect(ins).toMatch(/is_board_member\(board_id\)/i)
    expect(ins).toMatch(/created_by = \(select auth\.uid\(\)\)/i)
  })

  it('card edits cannot move a card to a board the user is not on (with check)', () => {
    const upd = statements.find((s) => /create policy "Members can edit cards"/i.test(s))!
    expect(upd).toMatch(/with check \(public\.is_board_member\(board_id\)\)/i)
  })

  it('invites only claim for a CONFIRMED email and are normalised to lower case', () => {
    expect(code).toMatch(/email_confirmed_at is not null/i)
    expect(code).toMatch(/check \(email = lower\(email\)/i)
    expect(code).toMatch(/v_email text := lower\(btrim\(p_email\)\)/i)
  })

  it('invite_to_board is owner-only and validates the address', () => {
    expect(code).toMatch(/if not public\.is_board_owner\(p_board_id\) then\s+raise exception 'Only the board owner can invite people'/i)
    expect(code).toMatch(/Enter a valid email address/i)
  })

  it('pending invites are visible to the owner only', () => {
    expect(code).toMatch(/Owner can see pending invites[^;]*is_board_owner\(board_id\)/i)
    expect(code).toMatch(/board_invites i where i\.board_id = p_board_id and public\.is_board_owner\(p_board_id\)/i)
  })

  it('board_people refuses non-members', () => {
    expect(code).toMatch(/if not public\.is_board_member\(p_board_id\) then\s+raise exception 'Not a member of this board'/i)
  })

  it('deleting a board cascades to its cards, members and invites', () => {
    expect(code).toMatch(/foreign key \(board_id\) references public\.boards\(id\) on delete cascade/i)
    expect(code).toMatch(/board_members[\s\S]*board_id\s+uuid not null references public\.boards\(id\) on delete cascade/i)
    expect(code).toMatch(/board_invites[\s\S]*board_id\s+uuid not null references public\.boards\(id\) on delete cascade/i)
  })

  it('enforces input length limits in the database, matching the form maxLength', () => {
    expect(code).toMatch(/boards_name_len\s+check \(char_length\(name\) <= 100\)/i)
    expect(code).toMatch(/cards_title_len\s+check \(char_length\(title\) <= 200\)/i)
    expect(code).toMatch(/cards_description_len check \(char_length\(description\) <= 5000\)/i)
    expect(code).toMatch(/cards_assignee_len\s+check \(char_length\(assignee\) <= 100\)/i)
  })
})
