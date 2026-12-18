-- Xiang's World: database for the live site.
-- Paste all of this into Supabase → SQL Editor → Run. Safe to run again.
-- Who can do what:
--   everyone: read posts (not drafts), ideas, site info, public notes, open hours, taken slots, counters
--   everyone: leave a note, send a booking request, water the garden / wave (counters)
--   only the owner (logged in with the email in is_owner()): everything else

-- ---------- who is the owner ----------
create or replace function public.is_owner() returns boolean
language sql stable as $$
  select coalesce(lower(auth.jwt() ->> 'email'), '') = 'gxgu2003@gmail.com'
$$;

-- ---------- content: posts, ideas, site (JSON documents, so new fields need no migration) ----------
create table if not exists public.posts (id text primary key, data jsonb not null, updated_at timestamptz default now());
create table if not exists public.ideas (id text primary key, data jsonb not null, updated_at timestamptz default now());
create table if not exists public.site  (id text primary key default 'site', data jsonb not null);

alter table public.posts enable row level security;
alter table public.ideas enable row level security;
alter table public.site  enable row level security;

drop policy if exists "posts read" on public.posts;
create policy "posts read" on public.posts for select using (coalesce((data ->> 'draft')::boolean, false) = false or public.is_owner());
drop policy if exists "posts write" on public.posts;
create policy "posts write" on public.posts for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "ideas read" on public.ideas;
create policy "ideas read" on public.ideas for select using (true);
drop policy if exists "ideas write" on public.ideas;
create policy "ideas write" on public.ideas for all using (public.is_owner()) with check (public.is_owner());

drop policy if exists "site read" on public.site;
create policy "site read" on public.site for select using (true);
drop policy if exists "site write" on public.site;
create policy "site write" on public.site for all using (public.is_owner()) with check (public.is_owner());

-- ---------- visitor sticky notes ----------
create table if not exists public.notes (
  id text primary key,
  text text not null check (char_length(text) between 1 and 280),
  color text, author text check (author is null or char_length(author) <= 40),
  pos jsonb, normal jsonb, scene text,
  created_at timestamptz default now(),
  found boolean default false, read boolean default false, published boolean default false
);
alter table public.notes enable row level security;
drop policy if exists "notes read" on public.notes;
create policy "notes read" on public.notes for select using (published or public.is_owner());
drop policy if exists "notes add" on public.notes;
create policy "notes add" on public.notes for insert with check (not found and not read and not published);
drop policy if exists "notes manage" on public.notes;
create policy "notes manage" on public.notes for update using (public.is_owner()) with check (public.is_owner());
drop policy if exists "notes delete" on public.notes;
create policy "notes delete" on public.notes for delete using (public.is_owner());

-- ---------- calendar: open hours + booking requests ----------
create table if not exists public.availability (slot text primary key);
alter table public.availability enable row level security;
drop policy if exists "avail read" on public.availability;
create policy "avail read" on public.availability for select using (true);
drop policy if exists "avail write" on public.availability;
create policy "avail write" on public.availability for all using (public.is_owner()) with check (public.is_owner());

create table if not exists public.bookings (
  id text primary key,
  slot text not null,
  name text not null check (char_length(name) between 1 and 60),
  contact text not null check (char_length(contact) between 1 and 120),
  topic text check (topic is null or char_length(topic) <= 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz default now()
);
alter table public.bookings enable row level security;

-- a slot can be booked only if it is open and nobody else has it
create or replace function public.slot_free(s text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from availability where slot = s)
     and not exists (select 1 from bookings where slot = s and status <> 'declined')
$$;

drop policy if exists "bookings add" on public.bookings;
create policy "bookings add" on public.bookings for insert with check (status = 'pending' and public.slot_free(slot));
drop policy if exists "bookings read" on public.bookings;
create policy "bookings read" on public.bookings for select using (public.is_owner());
drop policy if exists "bookings manage" on public.bookings;
create policy "bookings manage" on public.bookings for update using (public.is_owner()) with check (public.is_owner());
drop policy if exists "bookings delete" on public.bookings;
create policy "bookings delete" on public.bookings for delete using (public.is_owner());

-- visitors see which slots are taken, never who took them
create or replace view public.taken_slots as select slot from public.bookings where status <> 'declined';
grant select on public.taken_slots to anon, authenticated;

-- a visitor can check the status of the requests they sent (they keep the ids on their device)
create or replace function public.booking_status(ids text[]) returns table (id text, status text)
language sql stable security definer set search_path = public as $$
  select b.id, b.status from bookings b where b.id = any(ids)
$$;
grant execute on function public.booking_status(text[]) to anon, authenticated;

-- ---------- shared counters: garden water, waves ----------
create table if not exists public.counters (key text primary key, value bigint not null default 0, updated_at timestamptz default now());
alter table public.counters enable row level security;
drop policy if exists "counters read" on public.counters;
create policy "counters read" on public.counters for select using (true);

create or replace function public.bump_counter(k text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  if k not in ('water', 'waves') then raise exception 'unknown counter'; end if;
  insert into counters (key, value) values (k, 1)
    on conflict (key) do update set value = counters.value + 1, updated_at = now()
    returning value into v;
  return v;
end $$;
grant execute on function public.bump_counter(text) to anon, authenticated;

-- ---------- media: photos, audio, video ----------
insert into storage.buckets (id, name, public, file_size_limit)
  values ('media', 'media', true, 52428800)
  on conflict (id) do update set public = true, file_size_limit = 52428800;

drop policy if exists "media read" on storage.objects;
create policy "media read" on storage.objects for select using (bucket_id = 'media');
drop policy if exists "media upload" on storage.objects;
create policy "media upload" on storage.objects for insert with check (bucket_id = 'media' and public.is_owner());
drop policy if exists "media change" on storage.objects;
create policy "media change" on storage.objects for update using (bucket_id = 'media' and public.is_owner());
drop policy if exists "media delete" on storage.objects;
create policy "media delete" on storage.objects for delete using (bucket_id = 'media' and public.is_owner());
