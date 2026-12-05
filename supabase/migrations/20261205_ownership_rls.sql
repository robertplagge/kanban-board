-- NOTE: boards with created_by NULL needed an owner assigned before this ran:
--   update public.boards set created_by = '<owner-user-id>' where created_by is null;

-- FlowBoard: owner + invited-members access model, least-privilege grants.

-- ── Schema ────────────────────────────────────────────────────────────
alter table public.boards alter column created_by set not null;
alter table public.cards  alter column created_by set not null;

alter table public.boards add constraint boards_name_len     check (char_length(name) <= 100);
alter table public.cards  add constraint cards_title_len     check (char_length(title) <= 200);
alter table public.cards  add constraint cards_description_len check (char_length(description) <= 5000);
alter table public.cards  add constraint cards_assignee_len  check (char_length(assignee) <= 100);

alter table public.cards drop constraint cards_board_id_fkey;
alter table public.cards add constraint cards_board_id_fkey
  foreign key (board_id) references public.boards(id) on delete cascade;
create index if not exists cards_board_id_idx on public.cards(board_id);

create table public.board_members (
  board_id   uuid not null references public.boards(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, user_id)
);
create index board_members_user_id_idx on public.board_members(user_id);

create table public.board_invites (
  board_id   uuid not null references public.boards(id) on delete cascade,
  email      text not null check (email = lower(email) and char_length(email) <= 254),
  invited_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (board_id, email)
);

alter table public.board_members enable row level security;
alter table public.board_invites enable row level security;

-- ── Helper functions (SECURITY DEFINER avoids recursive RLS) ──────────
create function public.is_board_owner(p_board_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.boards b
                 where b.id = p_board_id and b.created_by = (select auth.uid()));
$$;

create function public.is_board_member(p_board_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_board_owner(p_board_id)
      or exists (select 1 from public.board_members m
                 where m.board_id = p_board_id and m.user_id = (select auth.uid()));
$$;

-- Owner-only. Stores a pending invite; says nothing about whether the email has an account.
create function public.invite_to_board(p_board_id uuid, p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text := lower(btrim(p_email));
begin
  if not public.is_board_owner(p_board_id) then
    raise exception 'Only the board owner can invite people' using errcode = '42501';
  end if;
  if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address' using errcode = '22023';
  end if;
  insert into public.board_invites (board_id, email, invited_by)
  values (p_board_id, v_email, (select auth.uid()))
  on conflict do nothing;
end $$;

-- Turns pending invites for the caller's CONFIRMED email into memberships.
create function public.claim_my_invites() returns void
language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select lower(u.email) into v_email from auth.users u
   where u.id = (select auth.uid()) and u.email_confirmed_at is not null;
  if v_email is null then return; end if;
  insert into public.board_members (board_id, user_id)
    select i.board_id, (select auth.uid()) from public.board_invites i where i.email = v_email
    on conflict do nothing;
  delete from public.board_invites where email = v_email;
end $$;

-- People on a board: owner, members, and (owner only) pending invites.
create function public.board_people(p_board_id uuid)
returns table (user_id uuid, email text, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_board_member(p_board_id) then
    raise exception 'Not a member of this board' using errcode = '42501';
  end if;
  return query
    select b.created_by, u.email::text, 'owner'::text
      from public.boards b join auth.users u on u.id = b.created_by where b.id = p_board_id
    union all
    select m.user_id, u.email::text, 'member'::text
      from public.board_members m join auth.users u on u.id = m.user_id where m.board_id = p_board_id
    union all
    select null::uuid, i.email, 'invited'::text
      from public.board_invites i where i.board_id = p_board_id and public.is_board_owner(p_board_id);
end $$;

revoke execute on function public.is_board_owner(uuid), public.is_board_member(uuid),
  public.invite_to_board(uuid, text), public.claim_my_invites(), public.board_people(uuid)
  from public, anon;
grant execute on function public.is_board_owner(uuid), public.is_board_member(uuid),
  public.invite_to_board(uuid, text), public.claim_my_invites(), public.board_people(uuid)
  to authenticated;

-- ── Least-privilege table grants ──────────────────────────────────────
revoke all on public.boards, public.cards, public.board_members, public.board_invites from anon, authenticated;

grant select, delete on public.boards to authenticated;
grant insert (name), update (name) on public.boards to authenticated;

grant select, delete on public.cards to authenticated;
grant insert (board_id, title, description, assignee, priority, due_date, status) on public.cards to authenticated;
grant update (title, description, assignee, priority, due_date, status) on public.cards to authenticated;

grant select, delete on public.board_members to authenticated;
grant select, delete on public.board_invites to authenticated;

-- ── Policies ──────────────────────────────────────────────────────────
drop policy "Authenticated users can view boards"   on public.boards;
drop policy "Authenticated users can add boards"    on public.boards;
drop policy "Authenticated users can update boards" on public.boards;
drop policy "Authenticated users can delete boards" on public.boards;
drop policy "Authenticated users can view cards"    on public.cards;
drop policy "Authenticated users can add cards"     on public.cards;
drop policy "Authenticated users can update cards"  on public.cards;
drop policy "Authenticated users can delete cards"  on public.cards;

-- boards (created_by test is inline so INSERT ... RETURNING can see the new row)
create policy "Owner or member can view board" on public.boards for select to authenticated
  using (created_by = (select auth.uid()) or public.is_board_member(id));
create policy "Users create their own boards" on public.boards for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "Owner can rename board" on public.boards for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "Owner can delete board" on public.boards for delete to authenticated
  using (created_by = (select auth.uid()));

-- cards
create policy "Members can view cards" on public.cards for select to authenticated
  using (public.is_board_member(board_id));
create policy "Members can add cards" on public.cards for insert to authenticated
  with check (public.is_board_member(board_id) and created_by = (select auth.uid()));
create policy "Members can edit cards" on public.cards for update to authenticated
  using (public.is_board_member(board_id)) with check (public.is_board_member(board_id));
create policy "Members can delete cards" on public.cards for delete to authenticated
  using (public.is_board_member(board_id));

-- board_members (rows are created only by claim_my_invites)
create policy "Members can see who is on the board" on public.board_members for select to authenticated
  using (public.is_board_member(board_id));
create policy "Owner removes members, members can leave" on public.board_members for delete to authenticated
  using (public.is_board_owner(board_id) or user_id = (select auth.uid()));

-- board_invites (rows are created only by invite_to_board)
create policy "Owner can see pending invites" on public.board_invites for select to authenticated
  using (public.is_board_owner(board_id));
create policy "Owner can cancel invites" on public.board_invites for delete to authenticated
  using (public.is_board_owner(board_id));
