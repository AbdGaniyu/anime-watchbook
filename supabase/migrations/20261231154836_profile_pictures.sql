-- Profile pictures: a small square JPEG per player, shrunk on the player's own device before it is sent.

alter table public.players
  add column if not exists avatar   text not null default '' check (char_length(avatar) <= 60000),
  add column if not exists avatar_v int  not null default 0;

-- The board now says which players have a picture (v), so the app fetches one only when it changes.
create or replace function public.hundred_board(p_token text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token);
begin
  return json_build_object(
    'me', me,
    'code', (select code from public.crew),
    'players', (select coalesce(json_agg(json_build_object('id', id, 'name', name,
        'v', case when avatar = '' then 0 else avatar_v end) order by joined_at), '[]') from public.players),
    'entries', (select coalesce(json_agg(json_build_object(
        'player', player_id, 'key', key, 'title', title, 'cover', cover, 'fmt', fmt,
        'eps', eps, 'done', done, 'mins', mins, 'finished', finished) order by added_at), '[]') from public.entries));
end $$;

create or replace function public.hundred_avatars(p_token text, p_ids json) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.hundred_whoami(p_token);
  return (select coalesce(json_agg(json_build_object('id', id, 'v', avatar_v, 'image', avatar)), '[]')
            from public.players where avatar <> '' and id::text in (select json_array_elements_text(p_ids)));
end $$;

-- An empty p_image removes the picture.
create or replace function public.hundred_set_avatar(p_token text, p_image text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token); v text := coalesce(p_image, '');
begin
  if v <> '' and (char_length(v) > 60000 or v !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$') then
    raise exception 'BAD_IMAGE';
  end if;
  update public.players set avatar = v, avatar_v = avatar_v + 1 where id = me;
end $$;

revoke execute on function public.hundred_avatars(text, json), public.hundred_set_avatar(text, text) from public;
grant execute on function public.hundred_avatars(text, json), public.hundred_set_avatar(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
