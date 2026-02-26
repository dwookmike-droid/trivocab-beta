-- Trivocab Beta migrations
-- Run in Supabase SQL Editor (or via supabase CLI) for your project.

-- 1) user_profiles: invite code + inviter link
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  invite_code text not null unique,
  invited_by uuid references public.user_profiles(user_id),
  created_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

create policy "user_profiles_select_self" on public.user_profiles
for select to authenticated
using (user_id = auth.uid() or invited_by = auth.uid());

create policy "user_profiles_insert_self" on public.user_profiles
for insert to authenticated
with check (user_id = auth.uid());

create policy "user_profiles_update_self" on public.user_profiles
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- Optional hard rule: only allow setting invited_by once.
-- Uncomment if you want to enforce it at DB level.
-- create or replace function public.prevent_invited_by_change()
-- returns trigger as $$
-- begin
--   if (old.invited_by is not null) and (new.invited_by is distinct from old.invited_by) then
--     raise exception 'invited_by cannot be changed once set';
--   end if;
--   return new;
-- end;
-- $$ language plpgsql;
-- drop trigger if exists trg_prevent_invited_by_change on public.user_profiles;
-- create trigger trg_prevent_invited_by_change
-- before update on public.user_profiles
-- for each row execute function public.prevent_invited_by_change();


-- 2) vocab_attempts: log every answer attempt (+ points)
create table if not exists public.vocab_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id bigint,
  prompt_ko text,
  prompt_en text,
  target_word text,
  user_answer_ko text,
  correct_answer_ko text,
  is_correct boolean not null default false,
  awarded_points int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists vocab_attempts_user_created_idx
on public.vocab_attempts (user_id, created_at desc);

alter table public.vocab_attempts enable row level security;

create policy "vocab_attempts_select_self" on public.vocab_attempts
for select to authenticated
using (user_id = auth.uid());

create policy "vocab_attempts_insert_self" on public.vocab_attempts
for insert to authenticated
with check (user_id = auth.uid());

-- No updates/deletes in MVP


-- 3) Ensure vocab tables are readable by authenticated users (if you use RLS)
-- If vocab_entries / vocab_meanings already exist with RLS enabled,
-- add policies like below.
-- alter table public.vocab_entries enable row level security;
-- alter table public.vocab_meanings enable row level security;
--
-- create policy "vocab_entries_read" on public.vocab_entries
-- for select to authenticated
-- using (true);
--
-- create policy "vocab_meanings_read" on public.vocab_meanings
-- for select to authenticated
-- using (true);
