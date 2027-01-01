-- PIN sign-in, ratings and reviews, a want-to-watch list, genres, reactions and an activity feed.
-- Everything here adds to what exists. The older functions stay, so open tabs and saved copies keep working.

create extension if not exists pgcrypto with schema extensions;

alter table public.players
  add column if not exists pin_hash         text,
  add column if not exists pin_fails        int not null default 0,
  add column if not exists pin_locked_until timestamptz;

-- One row per extra device a player signs in on. players.token_hash is still the first device.
create table if not exists public.sessions (
  token_hash text primary key,
  player_id  uuid not null references public.players (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists sessions_player on public.sessions (player_id, created_at);

alter table public.entries
  add column if not exists rating     int  check (rating between 1 and 10),
  add column if not exists review     text not null default '' check (char_length(review) <= 200),
  add column if not exists want       boolean not null default false,
  add column if not exists genres     text[] not null default '{}' check (cardinality(genres) <= 8),
  add column if not exists year       int  check (year between 1900 and 2100),
  add column if not exists started_at timestamptz,
  add column if not exists stamped_at timestamptz;

create table if not exists public.reactions (
  player_id uuid not null references public.players (id) on delete cascade,
  owner_id  uuid not null,
  key       text not null,
  emoji     text not null check (emoji in ('fire', 'love', 'laugh', 'cry', 'clap', 'mind')),
  at        timestamptz not null default now(),
  primary key (player_id, owner_id, key),
  foreign key (owner_id, key) references public.entries (player_id, key) on delete cascade
);
create index if not exists reactions_entry on public.reactions (owner_id, key);

alter table public.sessions  enable row level security;
alter table public.reactions enable row level security;
revoke all on public.sessions, public.reactions from anon, authenticated;

-- Keeps the feed's times right, whichever function wrote the row.
create or replace function public.hundred_entry_times() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.finished is not null then
    new.want := false;
    if new.stamped_at is null then new.stamped_at := now(); end if;
  else
    new.stamped_at := null;
  end if;
  if not new.want and new.started_at is null then new.started_at := now(); end if;
  return new;
end $$;
create or replace trigger hundred_entry_times before insert or update on public.entries
  for each row execute function public.hundred_entry_times();

update public.entries set started_at = added_at where started_at is null and not want;

create or replace function public.hundred_whoami(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare h text := encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex'); v uuid;
begin
  select id into v from public.players where token_hash = h;
  if v is null then select player_id into v from public.sessions where token_hash = h; end if;
  if v is null then raise exception 'BAD_TOKEN'; end if;
  return v;
end $$;

create or replace function public.hundred_set_pin(p_token text, p_pin text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token);
begin
  if coalesce(p_pin, '') !~ '^[0-9]{6}$' then raise exception 'BAD_PIN'; end if;
  if p_pin ~ '^(.)\1{5}$' or p_pin in ('123456', '654321', '012345') then raise exception 'WEAK_PIN'; end if;
  update public.players set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 8)), pin_fails = 0, pin_locked_until = null
   where id = me;
end $$;

-- Needs the group's invite code as well as the name and PIN. Five wrong PINs lock that name for 15 minutes.
-- Problems come back as {"error": ...}, not as exceptions, so that the count of wrong tries is kept.
create or replace function public.hundred_login(p_code text, p_name text, p_pin text) returns json
language plpgsql security definer set search_path = '' as $$
declare p public.players; v_token text;
begin
  if not exists (select 1 from public.crew where code = lower(btrim(coalesce(p_code, '')))) then
    return json_build_object('error', 'BAD_CODE');
  end if;
  select * into p from public.players where lower(name) = lower(btrim(coalesce(p_name, ''))) for update;
  if p.id is null then return json_build_object('error', 'NO_MATCH'); end if;
  if p.pin_hash is null then return json_build_object('error', 'NO_PIN'); end if;
  if p.pin_locked_until > now() then return json_build_object('error', 'LOCKED'); end if;
  if extensions.crypt(coalesce(p_pin, ''), p.pin_hash) <> p.pin_hash then
    update public.players set
      pin_locked_until = case when p.pin_fails >= 4 then now() + interval '15 minutes' end,
      pin_fails = case when p.pin_fails >= 4 then 0 else p.pin_fails + 1 end
     where id = p.id;
    return json_build_object('error', case when p.pin_fails >= 4 then 'LOCKED' else 'NO_MATCH' end);
  end if;
  update public.players set pin_fails = 0, pin_locked_until = null where id = p.id;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.sessions (token_hash, player_id) values (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), p.id);
  delete from public.sessions where player_id = p.id and token_hash not in
    (select token_hash from public.sessions where player_id = p.id order by created_at desc limit 10);
  return json_build_object('id', p.id, 'token', v_token);
end $$;

-- Everything the app shows. Returns {"same": true} when nothing changed since p_rev, to save data.
create or replace function public.hundred_sync(p_token text, p_rev text default '') returns json
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token); v text; r text;
begin
  v := json_build_object(
    'me', me,
    'code', (select code from public.crew),
    'has_pin', (select pin_hash is not null from public.players where id = me),
    'players', (select coalesce(json_agg(json_build_object('id', id, 'name', name, 'joined', joined_at,
        'v', case when avatar = '' then 0 else avatar_v end) order by joined_at, id), '[]') from public.players),
    'entries', (select coalesce(json_agg(json_build_object(
        'player', player_id, 'key', key, 'title', title, 'cover', cover, 'fmt', fmt, 'eps', eps, 'done', done,
        'mins', mins, 'finished', finished, 'rating', rating, 'review', review, 'want', want, 'genres', genres,
        'year', year, 'started', started_at, 'stamped', stamped_at) order by added_at, player_id, key), '[]') from public.entries),
    'reactions', (select coalesce(json_agg(json_build_object('by', player_id, 'owner', owner_id, 'key', key,
        'e', emoji, 'at', at) order by at, player_id, owner_id, key), '[]') from public.reactions))::text;
  r := md5(v);
  if r = p_rev then return json_build_object('same', true); end if;
  return json_build_object('rev', r, 'data', v::json);
end $$;

-- Saves up to 100 entries. p_quiet is for imports: they keep their own dates and don't flood the feed.
create or replace function public.hundred_put(p_token text, p_entries json, p_quiet boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token); j json; v_fin date; v_cover text; v_genres text[];
begin
  if json_array_length(p_entries) > 100 then raise exception 'TOO_MANY'; end if;
  for j in select value from json_array_elements(p_entries) loop
    v_fin := (j->>'finished')::date;
    if v_fin is not null and (v_fin < date '2027-01-01' or v_fin > date '2027-12-31' or v_fin > current_date + 1) then
      raise exception 'BAD_DATE';
    end if;
    v_cover := coalesce(j->>'cover', '');
    if v_cover !~ '^https://[a-z0-9.-]+\.anilist\.co/[A-Za-z0-9/._-]+$' then v_cover := ''; end if;
    v_genres := case when json_typeof(j->'genres') = 'array'
      then array(select left(g, 30) from json_array_elements_text(j->'genres') g limit 8) else '{}' end;
    insert into public.entries as e (player_id, key, title, cover, fmt, eps, done, mins, finished, rating, review, want, genres, year,
        started_at, stamped_at)
    values (me, j->>'key', left(j->>'title', 200), v_cover, coalesce(j->>'fmt', ''), (j->>'eps')::int,
        coalesce((j->>'done')::int, 0), (j->>'mins')::int, v_fin, (j->>'rating')::int, left(coalesce(j->>'review', ''), 200),
        coalesce((j->>'want')::boolean, false), v_genres, (j->>'year')::int,
        case when p_quiet then timestamptz '2000-01-01 00:00+00' end,
        case when p_quiet and v_fin is not null then v_fin + time '12:00' at time zone 'UTC' end)
    on conflict (player_id, key) do update
      set title = excluded.title, cover = excluded.cover, fmt = excluded.fmt, eps = excluded.eps, done = excluded.done,
          mins = excluded.mins, finished = excluded.finished, rating = excluded.rating, review = excluded.review,
          want = excluded.want, genres = excluded.genres, year = excluded.year,
          stamped_at = coalesce(e.stamped_at, excluded.stamped_at);
  end loop;
  if (select count(*) from public.entries where player_id = me) > 500 then raise exception 'LIST_FULL'; end if;
end $$;

-- An empty p_emoji takes the reaction back.
create or replace function public.hundred_react(p_token text, p_owner uuid, p_key text, p_emoji text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token);
begin
  if coalesce(p_emoji, '') = '' then
    delete from public.reactions where player_id = me and owner_id = p_owner and key = p_key;
    return;
  end if;
  if me = p_owner or p_emoji not in ('fire', 'love', 'laugh', 'cry', 'clap', 'mind')
     or not exists (select 1 from public.entries where player_id = p_owner and key = p_key and not want) then
    raise exception 'BAD_REACTION';
  end if;
  insert into public.reactions (player_id, owner_id, key, emoji) values (me, p_owner, p_key, p_emoji)
  on conflict (player_id, owner_id, key) do update set emoji = excluded.emoji, at = now();
end $$;

revoke execute on function public.hundred_whoami(text), public.hundred_entry_times() from public, anon, authenticated;
revoke execute on function public.hundred_set_pin(text, text), public.hundred_login(text, text, text), public.hundred_sync(text, text),
  public.hundred_put(text, json, boolean), public.hundred_react(text, uuid, text, text) from public;
grant execute on function public.hundred_set_pin(text, text), public.hundred_login(text, text, text), public.hundred_sync(text, text),
  public.hundred_put(text, json, boolean), public.hundred_react(text, uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
