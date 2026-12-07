-- Business card organizer: run this once in the Supabase SQL editor.

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  title text not null default '',
  company text not null default '',
  email text not null default '',
  phone text not null default '',
  website text not null default '',
  address text not null default '',
  notes text not null default '',
  raw_text text not null default '',
  -- Tags. Auto-tags carry a kind prefix ("company:Acme", "role:Sales",
  -- "seniority:VP", "city:Lisbon", "event:Web Summit"); manual tags are plain.
  tags text[] not null default '{}',
  front_path text,
  back_path text,
  latitude double precision,
  longitude double precision,
  city text not null default '',
  country text not null default '',
  scanned_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists cards_owner_scanned_idx on public.cards (owner, scanned_at desc);
create index if not exists cards_tags_idx on public.cards using gin (tags);

alter table public.cards enable row level security;

drop policy if exists "Owners manage their cards" on public.cards;
create policy "Owners manage their cards" on public.cards
  for all to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));

-- Private bucket for card photos, stored as <user id>/<card id>-front.jpg
insert into storage.buckets (id, name, public)
values ('card-images', 'card-images', false)
on conflict (id) do nothing;

drop policy if exists "Owners manage their card images" on storage.objects;
create policy "Owners manage their card images" on storage.objects
  for all to authenticated
  using (bucket_id = 'card-images' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'card-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
