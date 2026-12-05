import { supabase } from './supabase'

export type PersonRole = 'owner' | 'member' | 'invited'
export interface Person {
  userId: string | null // null for pending invites
  email: string
  role: PersonRole
}

export async function fetchPeople(boardId: string): Promise<Person[]> {
  const { data, error } = await supabase.rpc('board_people', { p_board_id: boardId })
  if (error) throw error
  return (data as { user_id: string | null; email: string; role: PersonRole }[]).map((r) => ({
    userId: r.user_id,
    email: r.email,
    role: r.role,
  }))
}

export async function inviteToBoard(boardId: string, email: string): Promise<void> {
  const { error } = await supabase.rpc('invite_to_board', { p_board_id: boardId, p_email: email })
  if (error) throw error
}

export async function removeMember(boardId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('board_members').delete().eq('board_id', boardId).eq('user_id', userId)
  if (error) throw error
}

export async function cancelInvite(boardId: string, email: string): Promise<void> {
  const { error } = await supabase.from('board_invites').delete().eq('board_id', boardId).eq('email', email)
  if (error) throw error
}

/** Turns pending invites for the signed-in (confirmed) email into memberships. */
export async function claimInvites(): Promise<void> {
  const { error } = await supabase.rpc('claim_my_invites')
  if (error) throw error
}
