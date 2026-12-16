-- Schéma initial pour la synchronisation des morceaux Strumi.
-- À exécuter dans Supabase > SQL Editor.
-- Chaque ligne appartient à un seul utilisateur.

create table if not exists public.songs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.songs enable row level security;

drop policy if exists "Users can read their own songs" on public.songs;
create policy "Users can read their own songs"
  on public.songs for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own songs" on public.songs;
create policy "Users can insert their own songs"
  on public.songs for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own songs" on public.songs;
create policy "Users can update their own songs"
  on public.songs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own songs" on public.songs;
create policy "Users can delete their own songs"
  on public.songs for delete
  using (auth.uid() = user_id);

create index if not exists songs_user_id_idx on public.songs(user_id);


-- Stockage privé des images, audios et vidéos.
insert into storage.buckets (id, name, public)
values ('song-media', 'song-media', false)
on conflict (id) do nothing;

drop policy if exists "Users can read their own Strumi media" on storage.objects;
create policy "Users can read their own Strumi media"
  on storage.objects for select
  using (bucket_id = 'song-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can upload their own Strumi media" on storage.objects;
create policy "Users can upload their own Strumi media"
  on storage.objects for insert
  with check (bucket_id = 'song-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can update their own Strumi media" on storage.objects;
create policy "Users can update their own Strumi media"
  on storage.objects for update
  using (bucket_id = 'song-media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'song-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete their own Strumi media" on storage.objects;
create policy "Users can delete their own Strumi media"
  on storage.objects for delete
  using (bucket_id = 'song-media' and (storage.foldername(name))[1] = auth.uid()::text);


-- Journal technique des migrations entre deux comptes authentifiés.
-- Aucune ligne de ce journal n'est accessible aux clients anon/authenticated.
-- Seule l'Edge Function utilisant service_role peut le lire et le modifier.
create table if not exists public.account_merge_items (
  source_user_id uuid not null,
  target_user_id uuid not null,
  source_song_id text not null,
  target_song_id text not null,
  status text not null default 'pending' check (status in ('pending', 'copied')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (source_user_id, target_user_id, source_song_id),
  check (source_user_id <> target_user_id)
);

alter table public.account_merge_items enable row level security;
revoke all on table public.account_merge_items from anon, authenticated;
grant all on table public.account_merge_items to service_role;
