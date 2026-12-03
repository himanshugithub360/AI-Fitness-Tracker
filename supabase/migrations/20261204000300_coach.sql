-- APEX AI Coach (Stage 3, step 3.5): the chat history and what the coach remembers.
-- Run this once in the Supabase SQL Editor. It includes the security rules and the table
-- permissions, so no separate grants file is needed. It is safe to run more than once.

-- One running conversation per person. Only text is kept: no photos, no audio.
create table if not exists public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) between 1 and 8000),
  created_at timestamptz not null default now()
);

create index if not exists coach_messages_user_created_idx
  on public.coach_messages (user_id, created_at desc);

-- Short facts the coach keeps between chats ("vegetarian", "knee injury"). People can see
-- and delete every one of them on the Coach page.
create table if not exists public.coach_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  fact text not null check (char_length(fact) between 2 and 300),
  created_at timestamptz not null default now(),
  unique (user_id, fact)
);

create index if not exists coach_memories_user_idx on public.coach_memories (user_id, created_at);

alter table public.coach_messages enable row level security;
alter table public.coach_memories enable row level security;

-- Logged-out visitors get nothing. Signed-in users get only their own rows. Messages are
-- never edited, only added or cleared.
revoke all on public.coach_messages from anon;
revoke all on public.coach_memories from anon;
grant select, insert, delete on public.coach_messages to authenticated;
grant select, insert, delete on public.coach_memories to authenticated;
grant all on public.coach_messages to service_role;
grant all on public.coach_memories to service_role;

drop policy if exists "coach_messages_select_own" on public.coach_messages;
create policy "coach_messages_select_own" on public.coach_messages
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "coach_messages_insert_own" on public.coach_messages;
create policy "coach_messages_insert_own" on public.coach_messages
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "coach_messages_delete_own" on public.coach_messages;
create policy "coach_messages_delete_own" on public.coach_messages
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "coach_memories_select_own" on public.coach_memories;
create policy "coach_memories_select_own" on public.coach_memories
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "coach_memories_insert_own" on public.coach_memories;
create policy "coach_memories_insert_own" on public.coach_memories
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "coach_memories_delete_own" on public.coach_memories;
create policy "coach_memories_delete_own" on public.coach_memories
  for delete to authenticated using (user_id = (select auth.uid()));
