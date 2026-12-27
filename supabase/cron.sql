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
