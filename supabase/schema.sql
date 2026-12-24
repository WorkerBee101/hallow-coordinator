-- Hallow Coordinator: database, access rules and photo storage.
-- Run this whole file once in Supabase: Dashboard > SQL Editor > New query > paste > Run. Safe to run again.
--
-- Who sees what
--   Only approved neighbors can read anything. People who sign in with an invite wait as 'pending' until
--   the owner or an admin approves them; until then they see nothing but their own name.
--   Invites can expire, have a use limit, and be cancelled.
--   Exact street addresses live in their own table that only the home's neighbor and admins can read.
--   Every change and delete is written to a change log that admins can read and undo.
--   The owner is the only chat moderator and the only one who can remove a neighbor.
--   Each neighbor edits their own home, past years and photos. Anyone in the neighborhood can chat, add links and sign up.
--   owner (first person to sign in) and admins can tidy up: remove homes, messages, sign-ups and neighbors.
--   Emails stay in Supabase's own auth table; neighbors never see each other's email.
--   "Just my area" homes store only a blurred circle. The exact spot is never sent to the database.

create extension if not exists pgcrypto;

create table if not exists members (
  id         uuid primary key references auth.users on delete cascade,
  name       text not null default '',
  role       text not null default 'pending' check (role in ('owner','admin','neighbor','pending')),
  agreed_at  timestamptz,          -- when they agreed to the rules
  note       text,                 -- what a pending neighbor tells the admins ("I'm at the corner of Lester and Colfax")
  created_at timestamptz not null default now(),
  last_seen  timestamptz
);
alter table members add column if not exists agreed_at timestamptz;
alter table members add column if not exists nickname_only boolean not null default false;  -- joined without an email (reviewed last)
create table if not exists invites (
  code       text primary key,
  created_by uuid references members(id) on delete set null,
  note       text,
  uses       int not null default 0,
  max_uses   int,
  expires_at timestamptz,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists homes (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid unique references members(id) on delete cascade,
  name       text not null check (length(name) between 1 and 60),
  mode       text not null default 'exact' check (mode in ('exact','area')),
  lat        double precision,
  lon        double precision,
  radius_m   real,                 -- only for mode 'area'
  houses     int,                  -- how many houses the area covers
  status     text not null default 'maybe' check (status in ('yes','maybe','no')),
  theme      text,
  about      text,
  features   text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table homes drop column if exists address;
-- Street address, kept apart so only the home's own neighbor and admins can read it.
create table if not exists home_addresses (
  home_id    uuid primary key references homes on delete cascade,
  address    text not null
);
-- Optional phone number. Requested, never required. Only the person, the organizer and admins can see it.
create table if not exists member_contacts (
  member_id  uuid primary key references members on delete cascade default auth.uid(),
  phone      text check (phone is null or length(phone) <= 30),
  updated_at timestamptz not null default now()
);
create table if not exists seasons (
  id         uuid primary key default gen_random_uuid(),
  home_id    uuid not null references homes on delete cascade,
  year       int not null check (year between 1990 and 2100),
  intensity  text check (intensity in ('light','medium','heavy')),
  rained     boolean not null default false,
  tot_count  int check (tot_count >= 0),
  features   text[] not null default '{}',
  notes      text,
  created_at timestamptz not null default now(),
  unique (home_id, year)
);
create table if not exists photos (
  id         uuid primary key default gen_random_uuid(),
  home_id    uuid not null references homes on delete cascade,
  year       int,
  path       text not null,        -- file in the private 'photos' storage bucket
  caption    text,
  created_at timestamptz not null default now()
);
create table if not exists links (
  id         uuid primary key default gen_random_uuid(),
  a          uuid not null references homes on delete cascade,
  b          uuid not null references homes on delete cascade,
  type       text not null check (type in ('team','party','gear','theme','inspired')),
  note       text,
  created_by uuid references members(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (a <> b)
);
create table if not exists channels (
  id    text primary key,
  name  text not null,
  about text,
  sort  int not null default 0
);
insert into channels (id, name, about, sort) values
  ('general',   'general-chatter',    'Anything Halloween in the neighborhood', 1),
  ('lessons',   'lessons-learned',    'What worked and what didn''t last year',  2),
  ('next-year', 'next-year-planning', 'Plans for next Halloween',               3)  -- the app shows this as "2027-planning" (the coming year)
on conflict (id) do nothing;
create table if not exists messages (
  id         uuid primary key default gen_random_uuid(),
  channel    text references channels on delete cascade,
  home_id    uuid references homes on delete cascade,
  author     uuid references members(id) on delete set null default auth.uid(),
  body       text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  check ((channel is null) <> (home_id is null))
);
create index if not exists messages_at on messages (created_at desc);
-- Threads, @mentions and GIFs (added Dec 2026). Safe to re-run.
alter table messages add column if not exists parent_id uuid references messages on delete cascade;
alter table messages add column if not exists mentions uuid[] not null default '{}';
alter table messages add column if not exists gif_url text;
alter table messages drop constraint if exists messages_body_check;
alter table messages drop constraint if exists messages_body_len;
alter table messages add constraint messages_body_len check (length(body) <= 4000 and (length(body) >= 1 or gif_url is not null));
alter table messages drop constraint if exists messages_gif_ok;
-- Only family-friendly GIPHY links or the app's built-in stickers. No other image hosts.
alter table messages add constraint messages_gif_ok check (gif_url is null or gif_url ~ '^(https://media[0-9]*\.giphy\.com/media/[A-Za-z0-9/_.-]+|sticker:[a-z]+)$');
alter table messages drop constraint if exists messages_mentions_cap;
alter table messages add constraint messages_mentions_cap check (cardinality(mentions) <= 30);
create index if not exists messages_parent on messages (parent_id);
alter table members add column if not exists seen_at timestamptz;

-- A reply lives in the same place as the message it answers, and replies don't nest.
create or replace function check_reply() returns trigger
language plpgsql set search_path = public as $$
declare p messages;
begin
  if new.parent_id is null then return new; end if;
  select * into p from messages where id = new.parent_id;
  if p.id is null then raise exception 'That message is gone'; end if;
  if p.parent_id is not null then raise exception 'Reply to the first message of the thread'; end if;
  if p.channel is distinct from new.channel or p.home_id is distinct from new.home_id then
    raise exception 'A reply must be in the same channel as its thread';
  end if;
  return new;
end $$;
drop trigger if exists check_reply on messages;
create trigger check_reply before insert or update on messages for each row execute function check_reply();
create table if not exists events (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(title) between 1 and 100),
  starts_at  timestamptz,
  place      text,
  details    text,
  home_id    uuid references homes on delete set null,
  slots      jsonb not null default '[]'::jsonb,   -- [{label, need}]
  created_by uuid references members(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists signups (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events on delete cascade,
  slot       text not null,
  member_id  uuid not null references members(id) on delete cascade default auth.uid(),
  note       text,
  created_at timestamptz not null default now(),
  unique (event_id, slot, member_id)
);

-- ---------- helpers ----------
create or replace function is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members where id = auth.uid() and role <> 'pending') $$;
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members where id = auth.uid() and role in ('owner','admin')) $$;
create or replace function is_owner() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from members where id = auth.uid() and role = 'owner') $$;
create or replace function owns_home(h uuid) returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from homes where id = h and member_id = auth.uid()) $$;

-- The first person to sign in to a fresh database becomes the owner.
-- Nickname-only accounts use Supabase "anonymous" sign-in: no email or phone needed.
-- They still need an invite and approval like everyone else.
create or replace function is_anon() returns boolean language sql stable as $$
  select coalesce((nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'is_anonymous')::boolean, false)
$$;
create or replace function claim_owner() returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  if exists (select 1 from members where id = auth.uid()) then
    return (select role from members where id = auth.uid());
  end if;
  if is_anon() then return null; end if;   -- a nickname-only account can never become the owner
  if not exists (select 1 from members) then
    insert into members (id, role) values (auth.uid(), 'owner');
    return 'owner';
  end if;
  return null;
end $$;

-- Join with an invite code from a link or QR code. New people wait as 'pending' until approved.
create or replace function join_neighborhood(code text) returns text
language plpgsql security definer set search_path = public as $$
declare inv invites;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if exists (select 1 from members where id = auth.uid()) then return 'already'; end if;
  select * into inv from invites i where i.code = upper(trim(join_neighborhood.code)) and i.active for update;
  if not found then raise exception 'That invite code is not valid'; end if;
  if inv.expires_at is not null and inv.expires_at < now() then raise exception 'That invite has expired'; end if;
  if inv.max_uses is not null and inv.uses >= inv.max_uses then raise exception 'That invite has been used up'; end if;
  insert into members (id, role, nickname_only) values (auth.uid(), 'pending', is_anon());
  update invites set uses = uses + 1 where invites.code = inv.code;
  return 'pending';
end $$;

-- Make an invite. days: how long it works (null = no end). max_uses: how many people can join with it (null = no limit).
drop function if exists create_invite(text);
create or replace function create_invite(note text default null, days int default 14, max_uses int default null) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_member() then raise exception 'Only neighbors can invite'; end if;
  if (select count(*) from invites i where i.created_by = auth.uid() and i.created_at > now() - interval '1 day') >= 20 then
    raise exception 'That is a lot of invites for one day. Try again tomorrow.';
  end if;
  c := upper(substr(encode(gen_random_bytes(9), 'base64'), 1, 10));
  c := translate(c, '+/=O0I1L', 'XYZPQRST');
  insert into invites (code, created_by, note, expires_at, max_uses)
  values (c, auth.uid(), note, case when days is null then null else now() + make_interval(days => days) end, max_uses);
  return c;
end $$;

-- Roles: the owner can change anyone's role. Admins can only approve a pending neighbor.
create or replace function guard_member() returns trigger
language plpgsql security definer set search_path = public as $$
declare me text := (select role from members where id = auth.uid());
begin
  if new.nickname_only is distinct from old.nickname_only and coalesce(current_setting('hallow.sync', true), '') <> 'on' then
    new.nickname_only := old.nickname_only;
  end if;
  if new.role is distinct from old.role then
    if old.role = 'owner' then raise exception 'The owner stays owner'; end if;
    if new.role = 'owner' then raise exception 'There is only one owner'; end if;
    if me = 'owner' then return new; end if;
    if me = 'admin' and old.role = 'pending' and new.role = 'neighbor' then return new; end if;
    raise exception 'Only the owner can change roles';
  end if;
  return new;
end $$;
-- Called by the app on sign-in: marks whether this account still has no email (adding an email clears it).
create or replace function sync_nickname_only() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('hallow.sync', 'on', true);
  update members set nickname_only = is_anon() where id = auth.uid() and nickname_only is distinct from is_anon();
end $$;
drop trigger if exists guard_member on members;
create trigger guard_member before update on members for each row execute function guard_member();

-- "Delete my data": removes your home, years, photos' records, sign-ups, messages, links you made, and your sign-in.
-- (The app removes your photo files from storage first.)
create or replace function delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then return; end if;
  if (select role from members where id = auth.uid()) = 'owner' and (select count(*) from members) > 1 then
    raise exception 'Make someone else owner first (ask Claude or change it in the database), then delete your data.';
  end if;
  delete from messages where author = auth.uid();
  perform set_config('hallow.cleanup', 'on', true);
  update snowman_takes set path = null, note = null where reported_by = auth.uid();
  delete from links where created_by = auth.uid();
  delete from members where id = auth.uid();          -- cascades to homes, addresses, years, photos, sign-ups
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- word filter: curse words and slurs are masked as they're saved (f***), whatever app sends them ----------
create or replace function mask_words(t text) returns text
language plpgsql immutable as $f$
declare m text[]; w text;
begin
  if t is null then return t; end if;
  for m in select regexp_matches(t, '(^|[^a-z0-9])((m[o0][t7]h[e3]rf[u*v]ck[e3]r|d[o0][u*v]ch[e3]b[a@4][g9]|b[u*v]ll[s$5]h[i1!][t7]|d[i1!]ckh[e3][a@4]d|[a@4][s$5][s$5]h[o0]l[e3]|b[a@4][s$5][t7][a@4]rd|j[a@4]ck[a@4][s$5][s$5]|d[u*v]mb[a@4][s$5][s$5]|w[e3][t7]b[a@4]ck|d[o0][u*v]ch[e3]|w[a@4]nk[e3]r|f[a@4][g9][g9][o0][t7]|n[i1!][g9][g9][e3]r|r[e3][t7][a@4]rd|[t7]r[a@4]nny|b[e3][a@4]n[e3]r|b[i1!][t7]ch|p[u*v][s$5][s$5]y|wh[o0]r[e3]|pr[i1!]ck|n[i1!][g9][g9][a@4]|ch[i1!]nk|f[u*v]ck|[s$5]h[i1!][t7]|c[u*v]n[t7]|c[o0]ck|[s$5]l[u*v][t7]|[t7]w[a@4][t7]|p[i1!][s$5][s$5]|k[i1!]k[e3]|[g9][o0][o0]k|dyk[e3]|f[a@4][g9])(s|es|ed|ing|in|er|ers|y|ty)?)(?![a-z0-9])', 'gi') loop
    w := m[2];
    t := replace(t, w, left(w, 1) || repeat('*', length(w) - 1));
  end loop;
  return t;
end $f$;
create or replace function mask_message() returns trigger language plpgsql as $$
begin new.body := mask_words(new.body); return new; end $$;
drop trigger if exists mask_message on messages;
create trigger mask_message before insert or update on messages for each row execute function mask_message();

-- ---------- channel requests: neighbors ask, admins create. Every channel is public to all neighbors; there are no private channels or DMs. ----------
create table if not exists channel_requests (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (length(name) between 2 and 40),
  about        text,
  requested_by uuid references members(id) on delete cascade default auth.uid(),
  status       text not null default 'pending' check (status in ('pending','approved','declined')),
  created_at   timestamptz not null default now()
);
create or replace function mask_request() returns trigger language plpgsql as $$
begin new.name := mask_words(new.name); new.about := mask_words(new.about); return new; end $$;
drop trigger if exists mask_request on channel_requests;
create trigger mask_request before insert or update on channel_requests for each row execute function mask_request();

-- ---------- the snowman game ----------
-- Neighbors steal an inflatable snowman from each other. Each post says who has it and since when, with a photo.
-- The app works out the timers and ranking. The organizer (owner) sets up the game; anyone can post while it's on.
create table if not exists snowman_games (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(title) between 1 and 80),
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,       -- whoever has the snowman at this moment wins
  prize      text check (length(prize) <= 120),
  created_by uuid references members(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create table if not exists snowman_takes (
  id          uuid primary key default gen_random_uuid(),
  game_id     uuid not null references snowman_games on delete cascade,
  home_id     uuid references homes on delete set null,          -- a home on the map, or...
  holder_name text check (length(holder_name) between 1 and 60), -- ...a name, for someone not on the map yet
  lat         double precision,
  lon         double precision,
  radius_m    real,                      -- those homes are only ever a blurred circle, never an exact spot
  taken_at    timestamptz not null default now(),
  note        text check (length(note) <= 200),
  path        text,                      -- file in the private 'photos' storage bucket
  reported_by uuid references members(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  constraint takes_holder check (home_id is not null or holder_name is not null),
  constraint takes_blurred check (lat is null or (lon is not null and coalesce(radius_m, 0) >= 10))
);
create index if not exists takes_game on snowman_takes (game_id, taken_at);
alter table messages add column if not exists take_id uuid references snowman_takes on delete cascade;
insert into channels (id, name, about, sort) values ('snowman', 'snowman-heist', 'Steals, sightings and trash talk', 4)
on conflict (id) do nothing;

create or replace function check_take() returns trigger
language plpgsql security definer set search_path = public as $$
declare g snowman_games;
begin
  -- clean-up done by the database itself (a home or neighbor being removed) is always allowed
  if pg_trigger_depth() > 1 or coalesce(current_setting('hallow.cleanup', true), '') = 'on' then return new; end if;
  select * into g from snowman_games where id = new.game_id;
  if tg_op = 'INSERT' then new.created_at := now();
  else new.game_id := old.game_id; new.reported_by := old.reported_by; new.created_at := old.created_at; end if;
  if coalesce(current_setting('hallow.text', true), '') <> 'on' then   -- only the group-text functions may set 'via' or post late
    if tg_op = 'INSERT' then new.via := null; else new.via := old.via; end if;
  end if;
  if now() >= g.ends_at and not is_owner() and new.via is null then raise exception 'The game is over'; end if;
  if new.taken_at > now() then raise exception 'That time has not happened yet'; end if;
  if new.taken_at < g.starts_at then raise exception 'That is before the game started'; end if;
  if new.taken_at >= g.ends_at then raise exception 'That is after the game ended'; end if;
  if new.home_id is not null then new.holder_name := null; new.lat := null; new.lon := null; new.radius_m := null; end if;
  new.note := mask_words(new.note); new.holder_name := mask_words(new.holder_name);
  return new;
end $$;
drop trigger if exists check_take on snowman_takes;
create trigger check_take before insert or update on snowman_takes for each row execute function check_take();
-- Every post also shows up in the snowman chat channel, where neighbors can reply.
create or replace function announce_take() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from channels where id = 'snowman') then
    insert into messages (channel, author, body, take_id) values ('snowman', new.reported_by, '⛄ Snowman update', new.id);
  end if;
  return null;
end $$;
drop trigger if exists announce_take on snowman_takes;
create trigger announce_take after insert on snowman_takes for each row execute function announce_take();
-- When a home is removed, its snowman time stays in the ranking without its name, photo or place.
create or replace function forget_home_takes() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- (when the whole neighbor is being removed, their own posts must stop pointing at them in the same step)
  update snowman_takes t set home_id = null, holder_name = 'A former neighbor', path = null, note = null,
    reported_by = (select m.id from members m where m.id = t.reported_by) where t.home_id = old.id;
  return old;
end $$;
drop trigger if exists forget_home_takes on homes;
create trigger forget_home_takes before delete on homes for each row execute function forget_home_takes();

-- ---------- change log ----------
create table if not exists audit (
  id        bigserial primary key,
  tbl       text not null,
  row_id    text,
  op        text not null,          -- INSERT, UPDATE, DELETE
  old_row   jsonb,
  new_row   jsonb,
  by_member uuid default auth.uid(),
  at        timestamptz not null default now()
);
create index if not exists audit_at on audit (at desc);
create or replace function log_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'last_seen' - 'seen_at') = (to_jsonb(old) - 'last_seen' - 'seen_at') then return null; end if;
  insert into audit (tbl, row_id, op, old_row, new_row)
  values (tg_table_name,
          coalesce(to_jsonb(new) ->> 'id', to_jsonb(old) ->> 'id', to_jsonb(new) ->> 'home_id', to_jsonb(old) ->> 'home_id', to_jsonb(new) ->> 'code', to_jsonb(old) ->> 'code'),
          tg_op,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
do $$
declare t text;
begin
  foreach t in array array['members','homes','home_addresses','seasons','photos','links','messages','events','signups','invites','channels','channel_requests','snowman_games','snowman_takes'] loop
    execute format('drop trigger if exists log_change on %I', t);
    execute format('create trigger log_change after insert or update or delete on %I for each row execute function log_change()', t);
  end loop;
end $$;
-- Admins can undo one change: a delete puts the row back, an update restores the old values, an insert is removed.
create or replace function undo_change(change_id bigint) returns void
language plpgsql security definer set search_path = public as $$
declare a audit; cols text; pk text;
begin
  if not is_admin() then raise exception 'Only admins can undo'; end if;
  select * into a from audit where id = change_id;
  if not found then raise exception 'No such change'; end if;
  pk := case when a.tbl = 'home_addresses' then 'home_id' when a.tbl = 'invites' then 'code' else 'id' end;
  if a.op = 'INSERT' then
    execute format('delete from %I where %I::text = $1', a.tbl, pk) using a.row_id;
  elsif a.op = 'DELETE' then
    execute format('insert into %I select * from jsonb_populate_record(null::%I, $1) on conflict do nothing', a.tbl, a.tbl) using a.old_row;
  else
    select string_agg(format('%I = r.%I', column_name, column_name), ', ') into cols
      from information_schema.columns where table_schema = 'public' and table_name = a.tbl and column_name <> pk;
    execute format('update %I t set %s from jsonb_populate_record(null::%I, $1) r where t.%I::text = $2', a.tbl, cols, a.tbl, pk) using a.old_row, a.row_id;
  end if;
end $$;

-- ---------- access rules ----------
alter table members  enable row level security;
alter table home_addresses enable row level security;
alter table member_contacts enable row level security;
alter table audit    enable row level security;
alter table invites  enable row level security;
alter table homes    enable row level security;
alter table seasons  enable row level security;
alter table photos   enable row level security;
alter table links    enable row level security;
alter table channels enable row level security;
alter table channel_requests enable row level security;
alter table messages enable row level security;
alter table events   enable row level security;
alter table signups  enable row level security;
alter table snowman_games enable row level security;
alter table snowman_takes enable row level security;

drop policy if exists r on members;  create policy r on members for select using (is_member() or id = auth.uid());
drop policy if exists u on members;  create policy u on members for update using (id = auth.uid() or is_admin()) with check (id = auth.uid() or is_admin());
-- Only the owner removes neighbors. Admins can only decline people still waiting for approval.
drop policy if exists d on members;  create policy d on members for delete using (role <> 'owner' and (is_owner() or (is_admin() and role = 'pending')));

drop policy if exists r on invites;  create policy r on invites for select using (created_by = auth.uid() or is_admin());
drop policy if exists u on invites;  create policy u on invites for update using (created_by = auth.uid() or is_admin());

drop policy if exists r on homes;    create policy r on homes for select using (is_member());
drop policy if exists i on homes;    create policy i on homes for insert with check (member_id = auth.uid() and is_member());
drop policy if exists u on homes;    create policy u on homes for update using (member_id = auth.uid() or is_admin()) with check (member_id = auth.uid() or is_admin());
drop policy if exists d on homes;    create policy d on homes for delete using (member_id = auth.uid() or is_admin());

drop policy if exists r on home_addresses; create policy r on home_addresses for select using (owns_home(home_id) or is_admin());
drop policy if exists w on home_addresses; create policy w on home_addresses for all using (owns_home(home_id) or is_admin()) with check (owns_home(home_id) and is_member());
drop policy if exists r on member_contacts; create policy r on member_contacts for select using (member_id = auth.uid() or is_admin());
drop policy if exists i on member_contacts; create policy i on member_contacts for insert with check (member_id = auth.uid());
drop policy if exists u on member_contacts; create policy u on member_contacts for update using (member_id = auth.uid()) with check (member_id = auth.uid());
drop policy if exists d on member_contacts; create policy d on member_contacts for delete using (member_id = auth.uid() or is_owner());
drop policy if exists r on audit;    create policy r on audit for select using (is_admin());
drop policy if exists r on seasons;  create policy r on seasons for select using (is_member());
drop policy if exists w on seasons;  create policy w on seasons for all using (owns_home(home_id) or is_admin()) with check (owns_home(home_id) or is_admin());

drop policy if exists r on photos;   create policy r on photos for select using (is_member());
drop policy if exists w on photos;   create policy w on photos for all using (owns_home(home_id) or is_admin()) with check (owns_home(home_id));

drop policy if exists r on links;    create policy r on links for select using (is_member());
drop policy if exists i on links;    create policy i on links for insert with check (is_member() and created_by = auth.uid());
drop policy if exists d on links;    create policy d on links for delete using (created_by = auth.uid() or is_admin());

drop policy if exists r on channels; create policy r on channels for select using (is_member());
drop policy if exists w on channels; create policy w on channels for all using (is_admin()) with check (is_admin());

drop policy if exists r on channel_requests; create policy r on channel_requests for select using (requested_by = auth.uid() or is_admin());
drop policy if exists i on channel_requests; create policy i on channel_requests for insert with check (is_member() and requested_by = auth.uid() and status = 'pending');
drop policy if exists u on channel_requests; create policy u on channel_requests for update using (is_admin());
drop policy if exists r on messages; create policy r on messages for select using (is_member());
drop policy if exists i on messages; create policy i on messages for insert with check (is_member() and author = auth.uid());
-- The owner is the only chat moderator: people delete their own messages, the owner can delete any.
drop policy if exists d on messages; create policy d on messages for delete using (author = auth.uid() or is_owner());

drop policy if exists r on events;   create policy r on events for select using (is_member());
drop policy if exists i on events;   create policy i on events for insert with check (is_member() and created_by = auth.uid());
drop policy if exists u on events;   create policy u on events for update using (created_by = auth.uid() or is_admin());
drop policy if exists d on events;   create policy d on events for delete using (created_by = auth.uid() or is_admin());

drop policy if exists r on signups;  create policy r on signups for select using (is_member());
drop policy if exists i on signups;  create policy i on signups for insert with check (is_member() and member_id = auth.uid());
drop policy if exists d on signups;  create policy d on signups for delete using (member_id = auth.uid() or is_admin());

drop policy if exists r on snowman_games; create policy r on snowman_games for select using (is_member());
drop policy if exists w on snowman_games; create policy w on snowman_games for all using (is_owner()) with check (is_owner());
drop policy if exists r on snowman_takes; create policy r on snowman_takes for select using (is_member());
drop policy if exists i on snowman_takes; create policy i on snowman_takes for insert with check (is_member() and reported_by = auth.uid());
-- People fix or delete their own posts until the game ends. After that, and for anyone else's post, only the owner can.
drop policy if exists u on snowman_takes; create policy u on snowman_takes for update using ((is_member() and reported_by = auth.uid()) or is_owner());
drop policy if exists d on snowman_takes; create policy d on snowman_takes for delete using (is_owner() or (is_member() and reported_by = auth.uid()
  and exists (select 1 from snowman_games g where g.id = game_id and now() < g.ends_at)));

-- ---------- the group text ----------
-- A small Chrome helper on the organizer's computer (text-helper/) reads one group thread in Google Messages for web and
-- sends only its snowman photos here.
-- The helper signs in as its own account that is NOT a neighbor: it can add snowman posts and nothing else, and can't read
-- anything. The organizer connects it with a one-time code and can disconnect it any time.
-- Full phone numbers are never stored: a sender is kept as a fingerprint plus a label like "Number ending 1234", or the name shown in the thread.
alter table snowman_takes add column if not exists via text check (via in ('text'));
create table if not exists text_helper (
  id           int primary key default 1 check (id = 1),    -- one helper at a time
  code_hash    text,
  code_expires timestamptz,
  user_id      uuid references auth.users on delete set null,
  paired_at    timestamptz,             -- texts sent before this wait for the organizer's OK
  last_seen    timestamptz
);
create table if not exists text_senders (                   -- who a number belongs to, once the organizer has said
  key          text primary key,
  label        text not null,
  home_id      uuid references homes on delete cascade,
  holder_name  text check (length(holder_name) between 1 and 60),
  check (home_id is not null or holder_name is not null)
);
create table if not exists text_posts (
  id           uuid primary key default gen_random_uuid(),
  guid         text not null unique,    -- fingerprint of the message, so none is added twice
  sender_key   text not null,
  sender_label text not null,
  body         text,
  path         text,
  sent_at      timestamptz not null,
  status       text not null default 'waiting' check (status in ('waiting','posted','skipped')),
  created_at   timestamptz not null default now()
);
alter table text_helper  enable row level security;         -- no rules on purpose: only the functions below touch it
alter table text_senders enable row level security;
alter table text_posts   enable row level security;
drop policy if exists r on text_senders; create policy r on text_senders for select using (is_owner());
drop policy if exists d on text_senders; create policy d on text_senders for delete using (is_owner());
drop policy if exists r on text_posts;   create policy r on text_posts for select using (is_owner());

create or replace function is_text_helper() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from text_helper where user_id = auth.uid()) $$;
create or replace function text_fingerprint(t text) returns text language sql immutable as
$$ select encode(sha256(convert_to('hallow-text:' || t, 'UTF8')), 'hex') $$;
-- The same number written two ways should match: keep the last 10 digits. Anything else (an email, or the name Google
-- Messages shows for a saved contact) is kept as it is, in lower case.
create or replace function text_address(t text) returns text language sql immutable as
$$ select case when t ~ '^[0-9+() .-]+$' and length(regexp_replace(t, '\D', '', 'g')) >= 10
     then right(regexp_replace(t, '\D', '', 'g'), 10) else lower(trim(t)) end $$;

-- Organizer: get a one-time code to type into the helper. Good for 15 minutes.
create or replace function text_connect_code() returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not is_owner() then raise exception 'Only the organizer can connect the group text'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
  insert into text_helper (id, code_hash, code_expires) values (1, text_fingerprint(c), now() + interval '15 minutes')
  on conflict (id) do update set code_hash = excluded.code_hash, code_expires = excluded.code_expires;
  return substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4);
end $$;
create or replace function text_disconnect() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Only the organizer can do that'; end if;
  delete from text_helper;
end $$;
create or replace function text_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Only the organizer can see that'; end if;
  return coalesce((select jsonb_build_object('connected', user_id is not null, 'last_seen', last_seen) from text_helper), '{"connected":false}'::jsonb);
end $$;

-- Helper: use the code, then check in about once a minute. Both answer with the current game's dates.
create or replace function text_hello() returns jsonb
language plpgsql security definer set search_path = public as $$
declare g snowman_games;
begin
  if not is_text_helper() then return '{"connected":false}'::jsonb; end if;
  update text_helper set last_seen = now();
  select * into g from snowman_games order by starts_at desc limit 1;
  return jsonb_build_object('connected', true, 'title', g.title,
    'starts_at', extract(epoch from g.starts_at), 'ends_at', extract(epoch from g.ends_at));
end $$;
create or replace function text_connect(code text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update text_helper h set user_id = auth.uid(), paired_at = now(), code_hash = null, code_expires = null
    where h.code_expires > now() and h.code_hash = text_fingerprint(upper(regexp_replace(text_connect.code, '[^A-Za-z0-9]', '', 'g')));
  if not found then raise exception 'That code is not right, or it has expired'; end if;
  return text_hello();
end $$;

create or replace function text_make_take(p text_posts, h uuid, n text) returns void
language plpgsql security definer set search_path = public as $$
declare g snowman_games;
begin
  select * into g from snowman_games where p.sent_at >= starts_at and p.sent_at < ends_at order by starts_at desc limit 1;
  if g.id is null then raise exception 'That text was not sent during a game'; end if;
  perform set_config('hallow.text', 'on', true);
  insert into snowman_takes (game_id, home_id, holder_name, taken_at, note, path, reported_by, via)
  values (g.id, h, case when h is null then n end, p.sent_at, nullif(p.body, ''), p.path, null, 'text');
  perform set_config('hallow.text', '', true);
end $$;
revoke execute on function text_make_take(text_posts, uuid, text) from public;
do $$ begin
  revoke execute on function text_make_take(text_posts, uuid, text) from anon, authenticated;
exception when undefined_object then null; end $$;

-- Helper: hand over one snowman photo. sender is a phone number, email or the name shown in the thread, or 'me' for the organizer's own texts.
create or replace function text_in(guid text, sender text, body text, sent_at timestamptz, path text) returns text
language plpgsql security definer set search_path = public as $$
declare p text_posts; s text_senders; a text; h uuid; n text; found_homes uuid[];
begin
  if not is_text_helper() then raise exception 'This helper is not connected'; end if;
  if path is null or path not like auth.uid()::text || '/%' then raise exception 'Bad photo path'; end if;
  if length(coalesce(sender, '')) < 2 then raise exception 'No sender'; end if;
  if (select count(*) from text_posts t where t.created_at > now() - interval '1 day') >= 200 then raise exception 'Too many texts for one day'; end if;
  a := case when sender = 'me' then 'me' else text_address(sender) end;
  insert into text_posts (guid, sender_key, sender_label, body, sent_at, path)
  values (text_fingerprint(text_in.guid), text_fingerprint(a),
    case when a = 'me' then 'You' when a like '%@%' then left(a, 2) || '…@' || split_part(a, '@', 2) when a ~ '^\d{10}$' then 'Number ending ' || right(a, 4) else left(trim(sender), 40) end,
    left(trim(coalesce(body, '')), 200), least(sent_at, now()), path)
  on conflict do nothing returning * into p;
  if p.id is null then return 'duplicate'; end if;

  select * into s from text_senders where key = p.sender_key;
  if s.key is not null then h := s.home_id; n := s.holder_name;
  elsif a = 'me' then select o.id into h from homes o join members m on m.id = o.member_id where m.role = 'owner';
  else
    -- a neighbor who gave this number, or signs in with this email. Two matches means asking the organizer.
    select array_agg(distinct o.id) into found_homes from homes o join members m on m.id = o.member_id and m.role <> 'pending'
      left join member_contacts c on c.member_id = m.id left join auth.users u on u.id = m.id and u.email_confirmed_at is not null
      where (a like '%@%' and lower(u.email) = a) or (a ~ '^\d{10}$' and text_address(c.phone) = a);
    if cardinality(found_homes) = 1 then h := found_homes[1]; end if;
  end if;
  if (h is null and n is null) or p.sent_at < (select paired_at from text_helper) then return 'waiting'; end if;
  if not exists (select 1 from snowman_games g where p.sent_at >= g.starts_at and p.sent_at < g.ends_at) then return 'waiting'; end if;
  perform text_make_take(p, h, n);
  update text_posts set status = 'posted', body = null where id = p.id;
  return 'posted';
end $$;

-- Organizer: say who a waiting text is from (and remember it), or skip it.
create or replace function text_approve(post uuid, home uuid, holder text, remember boolean default true) returns void
language plpgsql security definer set search_path = public as $$
declare p text_posts;
begin
  if not is_owner() then raise exception 'Only the organizer can do that'; end if;
  select * into p from text_posts where id = post and status = 'waiting' for update;
  if p.id is null then raise exception 'That text was already handled'; end if;
  perform text_make_take(p, home, holder);
  update text_posts set status = 'posted', body = null where id = p.id;
  if remember then
    insert into text_senders (key, label, home_id, holder_name) values (p.sender_key, p.sender_label, home, case when home is null then holder end)
    on conflict (key) do update set home_id = excluded.home_id, holder_name = excluded.holder_name;
  end if;
end $$;
create or replace function text_skip(post uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner() then raise exception 'Only the organizer can do that'; end if;
  update text_posts set status = 'skipped', body = null, path = null where id = post and status = 'waiting';
end $$;

-- ---------- photo storage (private bucket; the app shows photos through short-lived signed links) ----------
insert into storage.buckets (id, name, public) values ('photos', 'photos', false) on conflict (id) do nothing;
drop policy if exists hallow_photos_read   on storage.objects;
drop policy if exists hallow_photos_insert on storage.objects;
drop policy if exists hallow_photos_delete on storage.objects;
create policy hallow_photos_read   on storage.objects for select using (bucket_id = 'photos' and is_member());
create policy hallow_photos_insert on storage.objects for insert with check (bucket_id = 'photos' and (is_member() or is_text_helper()) and (storage.foldername(name))[1] = auth.uid()::text);
create policy hallow_photos_delete on storage.objects for delete using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));

-- ---------- live updates (chat, map and sign-ups update without refreshing) ----------
do $$
declare t text;
begin
  foreach t in array array['members','homes','seasons','photos','links','messages','events','signups','channels','channel_requests','snowman_games','snowman_takes','text_posts'] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
