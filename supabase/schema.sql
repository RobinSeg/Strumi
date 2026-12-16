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


-- Synchronisation optimiste : un client ne peut enregistrer une version que si
-- la ligne cloud n'a pas changé depuis la dernière version qu'il a chargée.
-- Une insertion n'est acceptée que si l'identifiant n'existe pas déjà.
create or replace function public.save_song_if_unchanged(
  p_id text,
  p_data jsonb,
  p_expected_updated_at timestamptz default null
)
returns table(saved boolean, updated_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated_at timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentification requise.';
  end if;
  if p_id is null or length(p_id) = 0 or p_data is null
     or jsonb_typeof(p_data) <> 'object'
     or p_data->>'id' is distinct from p_id then
    raise exception 'Identifiant ou données du morceau invalides.';
  end if;

  if p_expected_updated_at is null then
    insert into public.songs (id, user_id, data, updated_at)
    values (p_id, auth.uid(), p_data, clock_timestamp())
    on conflict (id) do nothing
    returning public.songs.updated_at into v_updated_at;
  else
    update public.songs as s
       set data = p_data,
           updated_at = greatest(clock_timestamp(), s.updated_at + interval '1 microsecond')
     where s.id = p_id
       and s.user_id = auth.uid()
       and s.updated_at = p_expected_updated_at
    returning s.updated_at into v_updated_at;
  end if;

  if v_updated_at is null then
    return query select false, null::timestamptz;
  else
    return query select true, v_updated_at;
  end if;
end;
$$;

-- Clients must use the guarded RPC instead of direct INSERT/UPDATE calls.
revoke insert, update on table public.songs from public, anon, authenticated;
revoke all on function public.save_song_if_unchanged(text, jsonb, timestamptz) from public, anon;
grant execute on function public.save_song_if_unchanged(text, jsonb, timestamptz) to authenticated;
