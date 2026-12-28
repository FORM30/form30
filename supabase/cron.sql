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
