-- 100 in 2027: shared database for Supabase.
-- Paste all of this into Supabase > SQL Editor > New query, then press Run.
-- The result at the bottom is your group's invite code. Safe to run again: nothing is wiped.

create table if not exists public.crew (
  only_row boolean primary key default true check (only_row),
  code     text not null default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
);
insert into public.crew default values on conflict do nothing;

create table if not exists public.players (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 24),
  token_hash text not null unique,
  joined_at  timestamptz not null default now()
);
create unique index if not exists players_name_key on public.players (lower(name));

create table if not exists public.entries (
  player_id  uuid not null references public.players (id) on delete cascade,
  key        text not null check (key ~ '^[a-z0-9-]{1,80}$'),
  title      text not null check (char_length(title) between 1 and 200),
  cover      text not null default '',
  fmt        text not null default '' check (char_length(fmt) <= 20),
  eps        int  check (eps between 1 and 5000),
  done       int  not null default 0 check (done between 0 and 5000),
  mins       int  check (mins between 1 and 600),
  finished   date,
  added_at   timestamptz not null default now(),
  primary key (player_id, key)
);

-- Nobody touches the tables directly. The app can only call the functions below.
alter table public.crew    enable row level security;
alter table public.players enable row level security;
alter table public.entries enable row level security;
revoke all on public.crew, public.players, public.entries from anon, authenticated;

create or replace function public.hundred_whoami(p_token text) returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare v uuid;
begin
  select id into v from public.players
   where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if v is null then raise exception 'BAD_TOKEN'; end if;
  return v;
end $$;

create or replace function public.hundred_join(p_code text, p_name text) returns json
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_id uuid; v_name text := btrim(coalesce(p_name, ''));
begin
  if not exists (select 1 from public.crew where code = lower(btrim(coalesce(p_code, '')))) then
    raise exception 'BAD_CODE';
  end if;
  if char_length(v_name) not between 1 and 24 then raise exception 'BAD_NAME'; end if;
  if (select count(*) from public.players) >= 30 then raise exception 'FULL'; end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  begin
    insert into public.players (name, token_hash)
    values (v_name, encode(sha256(convert_to(v_token, 'UTF8')), 'hex')) returning id into v_id;
  exception when unique_violation then raise exception 'NAME_TAKEN';
  end;
  return json_build_object('id', v_id, 'token', v_token);
end $$;

create or replace function public.hundred_board(p_token text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token);
begin
  return json_build_object(
    'me', me,
    'code', (select code from public.crew),
    'players', (select coalesce(json_agg(json_build_object('id', id, 'name', name) order by joined_at), '[]') from public.players),
    'entries', (select coalesce(json_agg(json_build_object(
        'player', player_id, 'key', key, 'title', title, 'cover', cover, 'fmt', fmt,
        'eps', eps, 'done', done, 'mins', mins, 'finished', finished) order by added_at), '[]') from public.entries));
end $$;

create or replace function public.hundred_save(p_token text, p_entry json) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token);
        v_fin date := (p_entry->>'finished')::date;
        v_cover text := coalesce(p_entry->>'cover', '');
begin
  if v_fin is not null and (v_fin < date '2027-01-01' or v_fin > date '2027-12-31' or v_fin > current_date + 1) then
    raise exception 'BAD_DATE';
  end if;
  if v_cover !~ '^https://[a-z0-9.-]+\.anilist\.co/[A-Za-z0-9/._-]+$' then v_cover := ''; end if;
  if (select count(*) from public.entries where player_id = me) >= 500 then raise exception 'FULL'; end if;
  insert into public.entries as e (player_id, key, title, cover, fmt, eps, done, mins, finished)
  values (me, p_entry->>'key', left(p_entry->>'title', 200), v_cover, coalesce(p_entry->>'fmt', ''),
          (p_entry->>'eps')::int, coalesce((p_entry->>'done')::int, 0), (p_entry->>'mins')::int, v_fin)
  on conflict (player_id, key) do update
    set title = excluded.title, cover = excluded.cover, fmt = excluded.fmt, eps = excluded.eps,
        done = excluded.done, mins = excluded.mins, finished = excluded.finished;
end $$;

create or replace function public.hundred_remove(p_token text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.hundred_whoami(p_token);
begin
  delete from public.entries where player_id = me and key = p_key;
end $$;

revoke execute on function public.hundred_whoami(text) from public, anon, authenticated;
revoke execute on function public.hundred_join(text, text), public.hundred_board(text),
  public.hundred_save(text, json), public.hundred_remove(text, text) from public;
grant execute on function public.hundred_join(text, text), public.hundred_board(text),
  public.hundred_save(text, json), public.hundred_remove(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
select code as invite_code from public.crew;
