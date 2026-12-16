-- Atomic optimistic concurrency control for Strumi song synchronization.
create or replace function public.save_song_if_unchanged(p_id text, p_data jsonb, p_expected_updated_at timestamptz default null)
returns table(saved boolean, updated_at timestamptz)
language plpgsql security definer set search_path = public
as $$
declare v_updated_at timestamptz;
begin
  if auth.uid() is null then raise exception 'Authentification requise.'; end if;
  if p_id is null or length(p_id) = 0 or p_data is null
     or jsonb_typeof(p_data) <> 'object'
     or p_data->>'id' is distinct from p_id then
    raise exception 'Identifiant ou données du morceau invalides.';
  end if;
  if p_expected_updated_at is null then
    insert into public.songs (id, user_id, data, updated_at) values (p_id, auth.uid(), p_data, clock_timestamp())
    on conflict (id) do nothing returning public.songs.updated_at into v_updated_at;
  else
    update public.songs as s set data = p_data, updated_at = greatest(clock_timestamp(), s.updated_at + interval '1 microsecond')
    where s.id = p_id and s.user_id = auth.uid() and s.updated_at = p_expected_updated_at
    returning s.updated_at into v_updated_at;
  end if;
  if v_updated_at is null then return query select false, null::timestamptz;
  else return query select true, v_updated_at; end if;
end;
$$;
-- Clients must use the guarded RPC instead of direct INSERT/UPDATE calls.
drop policy if exists "Users can insert their own songs" on public.songs;
drop policy if exists "Users can update their own songs" on public.songs;
revoke insert, update on table public.songs from public, anon, authenticated;
revoke all on function public.save_song_if_unchanged(text, jsonb, timestamptz) from public, anon;
grant execute on function public.save_song_if_unchanged(text, jsonb, timestamptz) to authenticated;
