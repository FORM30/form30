-- Startar utskicket av pushnotiser var femte minut. Kör efter att raderna i form30_config finns.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('form30-push', '*/5 * * * *', $$
  select net.http_post(
    url := (select value from public.form30_config where name = 'FUNCTION_URL'),
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select value from public.form30_config where name = 'CRON_SECRET')),
    body := '{}'::jsonb
  );
$$);

-- Ny feedback skickas direkt, utan att vänta på nästa körning.
create or replace function public.form30_push_now() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := (select value from public.form30_config where name = 'FUNCTION_URL'),
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select value from public.form30_config where name = 'CRON_SECRET')),
    body := '{}'::jsonb
  );
  return null;
exception when others then
  return null; -- Feedbacken sparas ändå. Notisen skickas vid nästa körning.
end;
$$;
revoke all on function public.form30_push_now() from public, anon, authenticated;
drop trigger if exists form30_feedback_push on public.form30_feedback;
create trigger form30_feedback_push after insert on public.form30_feedback
  for each statement execute function public.form30_push_now();

-- Gruppens dag 1. Natten till måndag 4 januari 2027 nollställs allt som är gjort på prov, för alla. Det är samma
-- nollställning som form30_restart. Tiden är i UTC: 23 är midnatt i Sverige. Jobbet tar bort sig självt när det är gjort.
-- Går det inte av någon anledning försöker det igen var femte minut. Har den ansvarige valt en senare dag händer inget.
select cron.schedule('form30-nystart', '*/5 23 3 1 *', $nystart$
  update public.form30_round set round = round + 1, start = '2027-01-04'
  where id and (start is null or start <= '2027-01-04');
  update public.form30_participants
  set points = 0, passes = 0, streak = 0, streak_date = null, week_steps = '{}', average = 0, week_extras = '{}',
      stats = '{"since": "2027-01-04"}', updated_at = now()
  where (select start from public.form30_round) = '2027-01-04';
  delete from public.form30_cheer_log where (select start from public.form30_round) = '2027-01-04';
  select cron.unschedule('form30-nystart');
$nystart$);
