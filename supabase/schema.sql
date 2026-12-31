-- Fysstark: kör hela filen i Supabase under SQL Editor.
-- Tabellen nås inte direkt. All läsning och skrivning går via två funktioner,
-- och en rad kan bara ändras av den enhet som skapade den.

create table if not exists public.form30_participants (
  id          uuid primary key,
  secret_hash text not null,
  group_code  text not null default 'FORM30' check (group_code = 'FORM30'),
  name        text not null check (char_length(name) between 1 and 40),
  points      integer not null default 0 check (points between 0 and 4500),
  passes      integer not null default 0 check (passes between 0 and 30),
  streak      integer not null default 0 check (streak between 0 and 30),
  streak_date date,
  updated_at  timestamptz not null default now()
);

-- Veckosnitt för steg. Raderna nedan uppgraderar även en tidigare version av tabellen.
alter table public.form30_participants
  add column if not exists week_steps jsonb not null default '{}'
  check (jsonb_typeof(week_steps) = 'object' and length(week_steps::text) <= 600);

-- Snittpoäng per dag, extra antal till veckomålet och poäng över flera säsonger.
alter table public.form30_participants
  add column if not exists average numeric(5, 1) not null default 0 check (average between 0 and 150),
  add column if not exists week_extras jsonb not null default '{}'
  check (jsonb_typeof(week_extras) = 'object' and length(week_extras::text) <= 1500),
  add column if not exists stats jsonb not null default '{}'
  check (jsonb_typeof(stats) = 'object' and length(stats::text) <= 800),
  drop constraint if exists form30_participants_points_check,
  drop constraint if exists form30_participants_passes_check,
  drop constraint if exists form30_participants_streak_check;
alter table public.form30_participants
  add constraint form30_participants_points_check check (points between 0 and 90000),
  add constraint form30_participants_passes_check check (passes between 0 and 600),
  -- Streaken fortsätter över säsongerna.
  add constraint form30_participants_streak_check check (streak between 0 and 3650);

drop function if exists public.form30_upsert(uuid, text, text, integer, integer, integer, date);
drop function if exists public.form30_upsert(uuid, text, text, integer, integer, integer, date, jsonb);
drop function if exists public.form30_upsert(uuid, text, text, integer, integer, integer, date, jsonb, numeric, jsonb);
drop function if exists public.form30_upsert(uuid, text, text, integer, integer, integer, date, jsonb, numeric, jsonb, jsonb);
drop function if exists public.form30_list(text);

alter table public.form30_participants enable row level security;
revoke all on public.form30_participants from anon, authenticated;

-- Gemensam omstart. Varje ny omgång får ett högre nummer, och telefonerna nollställer sig själva.
create table if not exists public.form30_round (
  id    boolean primary key default true check (id),
  round integer not null default 0,
  start date
);
insert into public.form30_round default values on conflict do nothing;
alter table public.form30_round enable row level security;
revoke all on public.form30_round from anon, authenticated;

create or replace function public.form30_round() returns jsonb
language sql stable security definer set search_path = ''
as $$ select jsonb_build_object('round', r.round, 'start', r.start) from public.form30_round r where r.round > 0; $$;
revoke all on function public.form30_round() from public;
grant execute on function public.form30_round() to anon, authenticated;

-- Raden skickas som ett enda jsonb-värde. Nya fält kan därför läggas till senare
-- utan att telefoner med en äldre version av appen slutar fungera.
create or replace function public.form30_save(p_id uuid, p_secret text, p_row jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user text;
begin
  -- En telefon som inte har nollställts än får inte fylla på med gamla poäng.
  if coalesce((p_row->>'round')::integer, 0) < (select r.round from public.form30_round r) then
    return;
  end if;
  -- Nyare versioner skickar med kontots nyckel. Ett raderat konto får inte tillbaka sin rad.
  if p_row ? 'key' then
    select a.username into v_user from public.form30_accounts a where a.key_hash = public.form30_hash(p_row->>'key');
    if v_user is null then
      return;
    end if;
  end if;
  insert into public.form30_participants as t
    (id, secret_hash, name, points, passes, streak, streak_date, week_steps, average, week_extras, stats)
  values
    (p_id, encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'), p_row->>'name',
     coalesce((p_row->>'points')::integer, 0), coalesce((p_row->>'passes')::integer, 0),
     coalesce((p_row->>'streak')::integer, 0), (p_row->>'streak_date')::date,
     coalesce(p_row->'week_steps', '{}'), coalesce((p_row->>'average')::numeric, 0),
     coalesce(p_row->'week_extras', '{}'), coalesce(p_row->'stats', '{}'))
  on conflict (id) do update
    set name = excluded.name, points = excluded.points, passes = excluded.passes,
        streak = excluded.streak, streak_date = excluded.streak_date,
        week_steps = excluded.week_steps, average = excluded.average,
        week_extras = excluded.week_extras, stats = excluded.stats, updated_at = now()
    where t.secret_hash = excluded.secret_hash;
  if not found then
    raise exception 'Fel nyckel för deltagaren';
  end if;
  update public.form30_accounts a set participant = p_id where a.username = v_user and a.participant is distinct from p_id;
end;
$$;

create or replace function public.form30_remove(p_id uuid, p_secret text) returns void
language sql security definer set search_path = ''
as $$
  delete from public.form30_participants
  where id = p_id and secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
$$;
revoke all on function public.form30_remove(uuid, text) from public;
grant execute on function public.form30_remove(uuid, text) to anon, authenticated;

create or replace function public.form30_list(p_group text)
returns table (id uuid, name text, points integer, passes integer, streak integer, streak_date date, week_steps jsonb,
  average numeric, week_extras jsonb, stats jsonb)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.name, p.points, p.passes, p.streak, p.streak_date, p.week_steps, p.average, p.week_extras, p.stats
  from public.form30_participants p
  where p.group_code = p_group
  order by p.points desc, p.passes desc, p.name
  limit 200;
$$;

revoke all on function public.form30_save(uuid, text, jsonb) from public;
revoke all on function public.form30_list(text) from public;
grant execute on function public.form30_save(uuid, text, jsonb) to anon, authenticated;
grant execute on function public.form30_list(text) to anon, authenticated;

-- Hejarop: högst ett per avsändare, mottagare och dag.
create table if not exists public.form30_cheer_log (
  from_id uuid not null references public.form30_participants (id) on delete cascade,
  to_id   uuid not null references public.form30_participants (id) on delete cascade,
  day     date not null default (now() at time zone 'Europe/Stockholm')::date,
  primary key (to_id, day, from_id),
  check (from_id <> to_id)
);
alter table public.form30_cheer_log enable row level security;
revoke all on public.form30_cheer_log from anon, authenticated;

create or replace function public.form30_cheer(p_id uuid, p_secret text, p_to uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.form30_participants p
    where p.id = p_id and p.secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')) then
    raise exception 'Fel nyckel för deltagaren';
  end if;
  insert into public.form30_cheer_log (from_id, to_id) values (p_id, p_to) on conflict do nothing;
end;
$$;

-- Bara mottagaren kan läsa sina hejarop.
create or replace function public.form30_cheers(p_id uuid, p_secret text)
returns table (from_id uuid, name text, day date)
language sql stable security definer set search_path = ''
as $$
  select c.from_id, f.name, c.day
  from public.form30_cheer_log c
  join public.form30_participants f on f.id = c.from_id
  join public.form30_participants t on t.id = c.to_id
  where c.to_id = p_id and t.secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')
    and c.day > current_date - 14
  order by c.day desc, f.name;
$$;

revoke all on function public.form30_cheer(uuid, text, uuid) from public;
revoke all on function public.form30_cheers(uuid, text) from public;
grant execute on function public.form30_cheer(uuid, text, uuid) to anon, authenticated;
grant execute on function public.form30_cheers(uuid, text) to anon, authenticated;

-- Konton. Lösenordet skickas aldrig hit, bara ett bevis som räknas fram ur det i telefonen.
-- Uppgifterna är krypterade med en kod som databasen inte kan läsa. Databasen ser alltså
-- varken vikt eller fystest.
create table if not exists public.form30_backups (
  key_hash   text primary key,
  rev        integer not null default 1,
  payload    text not null check (length(payload) <= 600000),
  updated_at timestamptz not null default now()
);
alter table public.form30_backups enable row level security;
revoke all on public.form30_backups from anon, authenticated;

create table if not exists public.form30_accounts (
  username     text primary key check (char_length(username) between 2 and 30 and username = lower(btrim(username))),
  proof_hash   text not null,
  salt         text not null check (length(salt) between 16 and 100),
  wrapped      text not null check (length(wrapped) <= 500),
  key_hash     text not null unique references public.form30_backups (key_hash) on delete cascade,
  failures     integer not null default 0,
  locked_until timestamptz,
  created_at   timestamptz not null default now()
);
alter table public.form30_accounts enable row level security;
revoke all on public.form30_accounts from anon, authenticated;

create or replace function public.form30_hash(p_text text) returns text
language sql immutable set search_path = ''
as $$ select encode(sha256(convert_to(p_text, 'UTF8')), 'hex'); $$;

-- Högst 100 konton, så att en länk på villovägar inte kan fylla databasen.
create or replace function public.form30_account_create(p_user text, p_proof text, p_salt text, p_wrapped text, p_key text, p_payload text) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if p_key !~ '^[0-9a-f]{64}$' or p_proof !~ '^[0-9a-f]{64}$' then
    raise exception 'Ogiltiga uppgifter';
  end if;
  perform pg_advisory_xact_lock(hashtext('form30_accounts'));
  if exists (select 1 from public.form30_accounts a where a.username = p_user) then
    return 'upptaget';
  end if;
  if (select count(*) from public.form30_accounts) >= 100 then
    return 'fullt';
  end if;
  insert into public.form30_backups (key_hash, payload) values (public.form30_hash(p_key), p_payload);
  insert into public.form30_accounts (username, proof_hash, salt, wrapped, key_hash, leader)
  values (p_user, public.form30_hash(p_proof), p_salt, p_wrapped, public.form30_hash(p_key),
    not exists (select 1 from public.form30_accounts));
  return 'klar';
end;
$$;

-- Den som ansvarar för gruppen: det första kontot som skapas.
alter table public.form30_accounts add column if not exists leader boolean not null default false;

create or replace function public.form30_leader(p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.form30_accounts a where a.key_hash = public.form30_hash(p_key) and a.leader); $$;

-- Nollställer topplistan direkt. Uppgifterna i kontona är krypterade och nollställs av telefonerna.
create or replace function public.form30_restart(p_key text, p_start date) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_round integer;
begin
  if not public.form30_leader(p_key) then
    raise exception 'Bara den som ansvarar för gruppen kan starta om';
  end if;
  if p_start is null or p_start < current_date - 1 or p_start > current_date + 60 then
    raise exception 'Startdagen måste vara i dag eller inom 60 dagar';
  end if;
  update public.form30_round set round = round + 1, start = p_start where id returning round into v_round;
  update public.form30_participants
  set points = 0, passes = 0, streak = 0, streak_date = null, week_steps = '{}', average = 0, week_extras = '{}',
      stats = jsonb_build_object('since', p_start), updated_at = now()
  where true;
  delete from public.form30_cheer_log where true;
  return v_round;
end;
$$;

create or replace function public.form30_account_salt(p_user text) returns text
language sql stable security definer set search_path = ''
as $$ select a.salt from public.form30_accounts a where a.username = p_user; $$;

-- Tio fel i rad låser inloggningen i 15 minuter. Den som redan är inloggad påverkas inte.
create or replace function public.form30_account_login(p_user text, p_proof text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  a public.form30_accounts;
begin
  select * into a from public.form30_accounts where username = p_user for update;
  if not found then
    return jsonb_build_object('status', 'losenord');
  end if;
  if a.locked_until > now() then
    return jsonb_build_object('status', 'last');
  end if;
  if a.proof_hash = public.form30_hash(p_proof) then
    update public.form30_accounts set failures = 0, locked_until = null where username = p_user;
    return jsonb_build_object('status', 'klar', 'wrapped', a.wrapped);
  end if;
  update public.form30_accounts
  set failures = case when a.failures >= 9 then 0 else a.failures + 1 end,
      locked_until = case when a.failures >= 9 then now() + interval '15 minutes' end
  where username = p_user;
  return jsonb_build_object('status', case when a.failures >= 9 then 'last' else 'losenord' end);
end;
$$;

-- Nytt lösenord. Kräver återställningskodens nyckel. Ger användarnamnet, eller null om koden inte finns.
create or replace function public.form30_account_password(p_key text, p_proof text, p_salt text, p_wrapped text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_user text;
begin
  if p_proof !~ '^[0-9a-f]{64}$' then
    raise exception 'Ogiltiga uppgifter';
  end if;
  update public.form30_accounts
  set proof_hash = public.form30_hash(p_proof), salt = p_salt, wrapped = p_wrapped, failures = 0, locked_until = null
  where key_hash = public.form30_hash(p_key)
  returning username into v_user;
  return v_user;
end;
$$;

create or replace function public.form30_account_remove(p_key text) returns void
language sql security definer set search_path = ''
as $$ delete from public.form30_backups where key_hash = public.form30_hash(p_key); $$;

-- Hur ofta appen används: en rad per konto och dag. Räknas när telefonen hämtar kontots uppgifter, vilket även
-- äldre versioner av appen gör varje gång de öppnas. En ny gång räknas efter en halvtimmes uppehåll.
create table if not exists public.form30_visits (
  username text not null references public.form30_accounts (username) on delete cascade,
  day      date not null,
  visits   integer not null default 1,
  last_at  timestamptz not null default now(),
  primary key (username, day)
);
alter table public.form30_visits enable row level security;
revoke all on public.form30_visits from anon, authenticated;

-- Får aldrig hindra att uppgifter sparas eller hämtas, så alla fel ignoreras.
create or replace function public.form30_visit(p_key text, p_opened boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_user text;
  v_day  date := (now() at time zone 'Europe/Stockholm')::date;
begin
  select a.username into v_user from public.form30_accounts a where a.key_hash = public.form30_hash(p_key);
  if v_user is null then
    return;
  end if;
  insert into public.form30_visits as v (username, day) values (v_user, v_day)
  on conflict (username, day) do update
    set visits = v.visits + case when p_opened and v.last_at < now() - interval '30 minutes' then 1 else 0 end, last_at = now();
  delete from public.form30_visits v where v.username = v_user and v.day <= v_day - 30;
exception when others then
  return;
end;
$$;
revoke all on function public.form30_visit(text, boolean) from public, anon, authenticated;

-- Sparar bara om telefonen har sett den senaste versionen. Ger det nya versionsnumret,
-- eller 0 när en annan enhet hann före. Telefonen hämtar då, slår ihop och försöker igen.
create or replace function public.form30_backup_save(p_key text, p_rev integer, p_payload text) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_rev integer;
begin
  update public.form30_backups set payload = p_payload, rev = rev + 1, updated_at = now()
  where key_hash = public.form30_hash(p_key) and rev = p_rev
  returning rev into v_rev;
  if v_rev is not null then
    perform public.form30_visit(p_key, false);
  end if;
  return coalesce(v_rev, 0);
end;
$$;

-- Innehållet skickas bara om det är nyare än det telefonen redan har. Null när kontot saknas.
create or replace function public.form30_backup_load(p_key text, p_known integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.form30_visit(p_key, true);
  return (select jsonb_build_object('rev', b.rev, 'payload', case when b.rev <> p_known then b.payload end)
    from public.form30_backups b where b.key_hash = public.form30_hash(p_key));
end;
$$;

revoke all on function public.form30_hash(text) from public, anon, authenticated;
revoke all on function public.form30_account_create(text, text, text, text, text, text) from public;
revoke all on function public.form30_leader(text) from public;
revoke all on function public.form30_restart(text, date) from public;
grant execute on function public.form30_leader(text) to anon, authenticated;
grant execute on function public.form30_restart(text, date) to anon, authenticated;
revoke all on function public.form30_account_salt(text) from public;
revoke all on function public.form30_account_login(text, text) from public;
revoke all on function public.form30_account_password(text, text, text, text) from public;
revoke all on function public.form30_account_remove(text) from public;
revoke all on function public.form30_backup_save(text, integer, text) from public;
revoke all on function public.form30_backup_load(text, integer) from public;
grant execute on function public.form30_account_create(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.form30_account_salt(text) to anon, authenticated;
grant execute on function public.form30_account_login(text, text) to anon, authenticated;
grant execute on function public.form30_account_password(text, text, text, text) to anon, authenticated;
grant execute on function public.form30_account_remove(text) to anon, authenticated;
grant execute on function public.form30_backup_save(text, integer, text) to anon, authenticated;
grant execute on function public.form30_backup_load(text, integer) to anon, authenticated;

-- Nycklarna till notiserna. Kan bara läsas av utskicket, aldrig från appen.
create table if not exists public.form30_config (name text primary key, value text not null);
alter table public.form30_config enable row level security;
revoke all on public.form30_config from anon, authenticated;
grant select, insert on public.form30_config to service_role;
create or replace function public.form30_config_load() returns jsonb
language sql stable security definer set search_path = ''
as $$ select coalesce(jsonb_object_agg(c.name, c.value), '{}') from public.form30_config c; $$;
revoke all on function public.form30_config_load() from public, anon, authenticated;
grant execute on function public.form30_config_load() to service_role;

-- Pushnotiser. Utskicket görs av supabase/functions/form30-push.
create table if not exists public.form30_push (
  -- Bara de kända pushtjänsterna, så att utskicket inte kan riktas någon annanstans.
  endpoint    text primary key check (
    length(endpoint) <= 1000 and
    endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'),
  participant uuid not null references public.form30_participants (id) on delete cascade,
  p256dh      text not null check (length(p256dh) <= 200),
  auth        text not null check (length(auth) <= 100),
  remind_at   time,
  cheer       boolean not null default true,
  weekly      boolean not null default true,
  reminded    date,
  weekly_sent date
);
alter table public.form30_push enable row level security;
revoke all on public.form30_push from anon, authenticated;
alter table public.form30_cheer_log add column if not exists notified boolean not null default false;

create or replace function public.form30_push_save(p_id uuid, p_secret text, p_endpoint text, p_p256dh text, p_auth text,
  p_settings jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.form30_participants p
    where p.id = p_id and p.secret_hash = encode(sha256(convert_to(p_secret, 'UTF8')), 'hex')) then
    raise exception 'Fel nyckel för deltagaren';
  end if;
  insert into public.form30_push as t (endpoint, participant, p256dh, auth, remind_at, cheer, weekly)
  values (p_endpoint, p_id, p_p256dh, p_auth, (p_settings->>'remind_at')::time,
    coalesce((p_settings->>'cheer')::boolean, false), coalesce((p_settings->>'weekly')::boolean, false))
  on conflict (endpoint) do update
    set participant = excluded.participant, p256dh = excluded.p256dh, auth = excluded.auth,
        remind_at = excluded.remind_at, cheer = excluded.cheer, weekly = excluded.weekly;
end;
$$;

create or replace function public.form30_push_remove(p_endpoint text) returns void
language sql security definer set search_path = ''
as $$ delete from public.form30_push where endpoint = p_endpoint; $$;

revoke all on function public.form30_push_save(uuid, text, text, text, text, jsonb) from public;
revoke all on function public.form30_push_remove(text) from public;
grant execute on function public.form30_push_save(uuid, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.form30_push_remove(text) to anon, authenticated, service_role;

-- Veckans poäng ur den insända statistiken. Annat än tal räknas som 0.
create or replace function public.form30_week_points(p_stats jsonb, p_week text) returns integer
language sql immutable set search_path = ''
as $$
  select case when jsonb_typeof(p_stats->'weeks'->p_week->'points') = 'number'
    then least(greatest((p_stats->'weeks'->p_week->>'points')::numeric, 0), 1050)::integer else 0 end;
$$;

-- Hämtar de notiser som ska skickas nu och markerar dem som skickade.
create or replace function public.form30_push_due(p_now timestamptz default now())
returns table (endpoint text, p256dh text, auth text, title text, body text, tag text)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_local timestamp := p_now at time zone 'Europe/Stockholm';
  v_today date := v_local::date;
  v_time  time := v_local::time;
  v_week  text := to_char(v_local::date - 7, 'IYYY"-W"IW');
  v_top   integer;
  v_names text;
begin
  -- Påminnelse: passet är inte gjort och ingen sjukdag är markerad.
  return query
    with due as (
      update public.form30_push s set reminded = v_today
      from public.form30_participants p
      where p.id = s.participant and s.remind_at is not null
        and s.remind_at <= v_time and v_time - s.remind_at < interval '2 hours'
        and s.reminded is distinct from v_today
        and (p.streak_date is null or p.streak_date < v_today)
        and coalesce(p.stats->>'since', '9999') <= v_today::text
      returning s.endpoint, s.p256dh, s.auth, p.streak
    )
    select d.endpoint, d.p256dh, d.auth, 'Dagens pass väntar'::text,
      case when d.streak > 1 then 'Du har ' || d.streak || ' dagar i rad. Fortsätt idag.' else 'Öppna appen och sätt igång.' end,
      'paminnelse'::text
    from due d;

  -- Hejarop sedan senaste utskicket.
  return query
    with fresh as (
      update public.form30_cheer_log c set notified = true
      where not c.notified and c.day >= v_today - 1
      returning c.from_id, c.to_id
    ), grouped as (
      select f.to_id, string_agg(p.name, ', ' order by p.name) as names, count(*) as n
      from fresh f join public.form30_participants p on p.id = f.from_id group by f.to_id
    )
    select s.endpoint, s.p256dh, s.auth, 'Hejarop'::text, g.names || ' hejar på dig.', 'hejarop'::text
    from grouped g join public.form30_push s on s.participant = g.to_id and s.cheer;

  -- Ny feedback till den som ansvarar för gruppen.
  return query
    with fresh as (
      update public.form30_feedback f set notified = true
      where not f.notified
      returning f.id, f.username, f.kind, regexp_replace(f.body, '\s+', ' ', 'g') as words
    )
    select s.endpoint, s.p256dh, s.auth, 'Feedback från ' || initcap(f.username),
      case f.kind when 'fel' then 'Fel: ' when 'forslag' then 'Förslag: ' else '' end
        || case when length(f.words) > 140 then left(f.words, 139) || '…' else f.words end,
      'feedback-' || f.id
    from fresh f cross join public.form30_push s where s.feedback;

  -- Svaret när något i inkorgen är åtgärdat.
  return query
    with answered as (
      update public.form30_feedback f set answered = true
      where f.done and f.reply <> '' and not f.answered
      returning f.id, f.reply
    )
    select s.endpoint, s.p256dh, s.auth, 'Feedback nr ' || a.id || ' är åtgärdad', a.reply, 'feedback-svar-' || a.id
    from answered a cross join public.form30_push s where s.feedback;

  -- Veckosummering på måndag mitt på dagen, så att söndagens steg hinner fyllas i först.
  if extract(isodow from v_local) = 1 and v_time between '12:00' and '16:00' then
    select max(public.form30_week_points(p.stats, v_week)) into v_top from public.form30_participants p;
    if coalesce(v_top, 0) > 0 then
      -- Vid lika poäng vinner den med flest steg, precis som i topplistan.
      select string_agg(x.name, ' och ' order by x.name) into v_names
      from (
        select p.name, rank() over (order by case when jsonb_typeof(p.week_steps->v_week) = 'number'
          then (p.week_steps->>v_week)::numeric else 0 end desc) as place
        from public.form30_participants p where public.form30_week_points(p.stats, v_week) = v_top
      ) x where x.place = 1;
      return query
        with due as (
          update public.form30_push s set weekly_sent = v_today
          from public.form30_participants p
          where p.id = s.participant and s.weekly and s.weekly_sent is distinct from v_today
          returning s.endpoint, s.p256dh, s.auth, public.form30_week_points(p.stats, v_week) as points
        )
        select d.endpoint, d.p256dh, d.auth, 'Veckan som gick'::text,
          'Flest poäng: ' || v_names || ', ' || v_top || ' p. Du fick ' || d.points || ' p.', 'vecka'::text
        from due d;
    end if;
  end if;
end;
$$;
revoke all on function public.form30_push_due(timestamptz) from public, anon, authenticated;
grant execute on function public.form30_push_due(timestamptz) to service_role;

-- Feedback från deltagarna, med högst tre skärmbilder. Bara den som ansvarar för gruppen kan läsa.
-- Raderas ett konto försvinner även personens feedback.
create table if not exists public.form30_feedback (
  id         bigint generated always as identity primary key,
  username   text not null references public.form30_accounts (username) on delete cascade,
  kind       text not null check (kind in ('fel', 'forslag', 'annat')),
  body       text not null check (char_length(body) between 1 and 4000),
  images     jsonb not null default '[]' check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 3),
  info       text not null default '' check (char_length(info) <= 300),
  done       boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.form30_feedback enable row level security;
revoke all on public.form30_feedback from anon, authenticated;

create or replace function public.form30_feedback_send(p_key text, p_kind text, p_text text, p_images jsonb, p_info text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_user text;
begin
  select a.username into v_user from public.form30_accounts a where a.key_hash = public.form30_hash(p_key);
  if v_user is null then
    raise exception 'Kontot finns inte';
  end if;
  if (select count(*) from public.form30_feedback f where f.username = v_user and f.created_at > now() - interval '1 day') >= 30 then
    return 'fullt';
  end if;
  if exists (select 1 from jsonb_array_elements_text(p_images) i
    where length(i) > 900000 or i !~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ogiltig bild';
  end if;
  insert into public.form30_feedback (username, kind, body, images, info)
  values (v_user, p_kind, btrim(p_text), p_images, coalesce(p_info, ''));
  return 'klar';
end;
$$;

-- Listan skickas utan bilder. De hämtas en post i taget.
create or replace function public.form30_feedback_list(p_key text)
returns table (id bigint, username text, kind text, body text, images integer, info text, done boolean, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select f.id, f.username, f.kind, f.body, jsonb_array_length(f.images), f.info, f.done, f.created_at
  from public.form30_feedback f
  where public.form30_leader(p_key)
  order by f.done, f.created_at desc
  limit 200;
$$;

create or replace function public.form30_feedback_images(p_key text, p_id bigint) returns jsonb
language sql stable security definer set search_path = ''
as $$ select f.images from public.form30_feedback f where f.id = p_id and public.form30_leader(p_key); $$;

create or replace function public.form30_feedback_done(p_key text, p_id bigint, p_done boolean) returns void
language sql security definer set search_path = ''
as $$ update public.form30_feedback set done = p_done where id = p_id and public.form30_leader(p_key); $$;

revoke all on function public.form30_feedback_send(text, text, text, jsonb, text) from public;
revoke all on function public.form30_feedback_list(text) from public;
revoke all on function public.form30_feedback_images(text, bigint) from public;
revoke all on function public.form30_feedback_done(text, bigint, boolean) from public;
grant execute on function public.form30_feedback_send(text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.form30_feedback_list(text) to anon, authenticated;
grant execute on function public.form30_feedback_images(text, bigint) to anon, authenticated;
grant execute on function public.form30_feedback_done(text, bigint, boolean) to anon, authenticated;

-- Notis vid ny feedback. Bara telefoner där den som ansvarar för gruppen är inloggad kan slå på den.
alter table public.form30_push add column if not exists feedback boolean not null default false;
alter table public.form30_feedback add column if not exists notified boolean not null default false;

create or replace function public.form30_push_feedback(p_key text, p_endpoint text, p_on boolean) returns void
language sql security definer set search_path = ''
as $$ update public.form30_push set feedback = p_on where endpoint = p_endpoint and public.form30_leader(p_key); $$;

revoke all on function public.form30_push_feedback(text, text, boolean) from public;
grant execute on function public.form30_push_feedback(text, text, boolean) to anon, authenticated;

-- Åtgärder. Den som ansvarar för gruppen markerar vad som ska göras, med en egen kommentar. Svaret skrivs när det är gjort.
alter table public.form30_feedback add column if not exists todo boolean not null default false;
alter table public.form30_feedback add column if not exists note text not null default '' check (char_length(note) <= 1000);
alter table public.form30_feedback add column if not exists reply text not null default '' check (char_length(reply) <= 1000);

-- Ersätter form30_feedback_list, som ligger kvar för telefoner med en äldre version.
alter table public.form30_feedback add column if not exists working boolean not null default false;
alter table public.form30_feedback add column if not exists answered boolean not null default false;

create or replace function public.form30_feedback_inbox(p_key text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.done, x.todo, x.created_at desc), '[]')
  from (
    select f.id, f.username, f.kind, f.body, jsonb_array_length(f.images) as images, f.info, f.done, f.todo, f.working, f.note, f.reply, f.created_at
    from public.form30_feedback f where public.form30_leader(p_key) order by f.done, f.created_at desc limit 200
  ) x;
$$;

create or replace function public.form30_feedback_mark(p_key text, p_id bigint, p_status text, p_note text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_status not in ('ny', 'atgarda', 'klar') or not public.form30_leader(p_key) then
    raise exception 'Nekad';
  end if;
  update public.form30_feedback set todo = p_status = 'atgarda', done = p_status = 'klar',
    working = working and p_status = 'atgarda', answered = answered and p_status = 'klar',
    reply = case when p_status = 'klar' then reply else '' end, note = left(btrim(coalesce(p_note, '')), 1000)
  where id = p_id;
end;
$$;

revoke all on function public.form30_feedback_inbox(text) from public;
revoke all on function public.form30_feedback_mark(text, bigint, text, text) from public;
grant execute on function public.form30_feedback_inbox(text) to anon, authenticated;
grant execute on function public.form30_feedback_mark(text, bigint, text, text) to anon, authenticated;

-- Adressen till ledarens chatt med Claude. Raden CLAUDE_URL i form30_config läggs in för hand och lämnas bara ut till ledaren.
create or replace function public.form30_claude_link(p_key text) returns text
language sql stable security definer set search_path = ''
as $$ select c.value from public.form30_config c where c.name = 'CLAUDE_URL' and public.form30_leader(p_key); $$;
revoke all on function public.form30_claude_link(text) from public;
grant execute on function public.form30_claude_link(text) to anon, authenticated;

-- För- och efternamn. Lämnas bara ut till kontot självt och till den som ansvarar för gruppen, och raderas med kontot.
-- Konton från äldre versioner saknar namnet. Då frågar appen efter det.
alter table public.form30_accounts add column if not exists full_name text check (char_length(full_name) between 3 and 60);

-- Sparar namnet om ett skickas med. Ger det som är sparat, eller null.
create or replace function public.form30_account_name(p_key text, p_name text) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  if p_name is not null then
    update public.form30_accounts set full_name = regexp_replace(btrim(p_name), '\s+', ' ', 'g')
    where key_hash = public.form30_hash(p_key);
  end if;
  return (select a.full_name from public.form30_accounts a where a.key_hash = public.form30_hash(p_key));
end;
$$;

-- Nytt konto med för- och efternamn. form30_account_create finns kvar för telefoner med en äldre version.
create or replace function public.form30_signup(p_user text, p_proof text, p_salt text, p_wrapped text, p_key text, p_payload text, p_full text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_result text := public.form30_account_create(p_user, p_proof, p_salt, p_wrapped, p_key, p_payload);
begin
  if v_result = 'klar' then
    perform public.form30_account_name(p_key, p_full);
  end if;
  return v_result;
end;
$$;

revoke all on function public.form30_account_name(text, text) from public;
revoke all on function public.form30_signup(text, text, text, text, text, text, text) from public;
grant execute on function public.form30_account_name(text, text) to anon, authenticated;
grant execute on function public.form30_signup(text, text, text, text, text, text, text) to anon, authenticated;

-- Radera en deltagare. Raden i topplistan har ett eget nummer, så kontot får veta vilken rad som är dess.
-- Fylls i av form30_save. Telefoner med en äldre version saknar kopplingen, och då gäller raden med kontots namn.
alter table public.form30_accounts add column if not exists participant uuid references public.form30_participants (id) on delete set null;

create or replace function public.form30_member_rows(p_user text) returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
  from public.form30_accounts a
  join public.form30_participants p on p.id = a.participant
    or (a.participant is null and lower(regexp_replace(btrim(p.name), '\s+', ' ', 'g')) = a.username
        and not exists (select 1 from public.form30_accounts o where o.participant = p.id))
  where a.username = p_user;
$$;

-- Bara den som ansvarar för gruppen ser vilka konton som finns.
create or replace function public.form30_members(p_key text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.leader desc, x.username), '[]')
  from (
    select a.username, a.full_name, a.leader, b.updated_at as saved_at,
      coalesce((select min(p.name) from public.form30_participants p where p.id in (select public.form30_member_rows(a.username))), a.username) as name
    from public.form30_accounts a join public.form30_backups b on b.key_hash = a.key_hash
    where public.form30_leader(p_key)
  ) x;
$$;

-- Vem som använder appen och hur ofta de senaste sju dagarna. Innan räkningen började gäller när kontot senast sparades.
create or replace function public.form30_usage(p_key text) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.last_at desc, x.username), '[]')
  from (
    select a.username, a.full_name,
      coalesce((select min(p.name) from public.form30_participants p where p.id in (select public.form30_member_rows(a.username))), a.username) as name,
      greatest(b.updated_at, (select max(v.last_at) from public.form30_visits v where v.username = a.username)) as last_at,
      coalesce((select jsonb_agg(jsonb_build_object('day', v.day, 'visits', v.visits) order by v.day desc)
        from public.form30_visits v where v.username = a.username and v.day > current_date - 8), '[]') as days
    from public.form30_accounts a join public.form30_backups b on b.key_hash = a.key_hash
    where public.form30_leader(p_key)
  ) x;
$$;
revoke all on function public.form30_usage(text) from public;
grant execute on function public.form30_usage(text) to anon, authenticated;

-- Tar bort kontot, den sparade kopian, raden i topplistan, hejarop, notiser och personens feedback.
create or replace function public.form30_member_remove(p_key text, p_user text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.form30_leader(p_key) then
    raise exception 'Bara den som ansvarar för gruppen kan radera andra';
  end if;
  if exists (select 1 from public.form30_accounts a where a.username = p_user and a.leader) then
    raise exception 'Det egna kontot raderas under Konto';
  end if;
  delete from public.form30_participants p where p.id in (select public.form30_member_rows(p_user));
  delete from public.form30_backups b where b.key_hash = (select a.key_hash from public.form30_accounts a where a.username = p_user);
end;
$$;

revoke all on function public.form30_member_rows(text) from public, anon, authenticated;
revoke all on function public.form30_members(text) from public;
revoke all on function public.form30_member_remove(text, text) from public;
grant execute on function public.form30_members(text) to anon, authenticated;
grant execute on function public.form30_member_remove(text, text) to anon, authenticated;
