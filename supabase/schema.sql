create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  normalized_name text generated always as (lower(btrim(name))) stored,
  created_at timestamptz not null default timezone('utc', now()),
  last_message_at timestamptz not null default timezone('utc', now()),
  constraint rooms_name_not_blank check (char_length(btrim(name)) between 1 and 40),
  constraint rooms_normalized_name_unique unique (normalized_name)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  username text not null,
  content text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint messages_username_not_blank check (char_length(btrim(username)) between 1 and 24),
  constraint messages_content_not_blank check (char_length(btrim(content)) between 1 and 300)
);

create index if not exists messages_room_id_created_at_idx
  on public.messages (room_id, created_at asc);

alter table public.rooms enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Public rooms are readable" on public.rooms;
create policy "Public rooms are readable"
  on public.rooms for select
  to anon
  using (true);

drop policy if exists "Public rooms are insertable" on public.rooms;
create policy "Public rooms are insertable"
  on public.rooms for insert
  to anon
  with check (true);

drop policy if exists "Public rooms are updateable" on public.rooms;
create policy "Public rooms are updateable"
  on public.rooms for update
  to anon
  using (true)
  with check (true);

drop policy if exists "Public messages are readable" on public.messages;
create policy "Public messages are readable"
  on public.messages for select
  to anon
  using (true);

drop policy if exists "Public messages are insertable" on public.messages;
create policy "Public messages are insertable"
  on public.messages for insert
  to anon
  with check (true);

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.messages;
