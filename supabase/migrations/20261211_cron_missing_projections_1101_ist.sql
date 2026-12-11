-- Schedule daily 11:01 AM IST (= 05:31 UTC) Monday–Saturday WhatsApp & Push check
-- Notifies Sharju Thoudam (+918974053214) and Surchand Singh (+918118925964, +918974053213)
-- with each missing branch and its corresponding Branch Head / State Head.

create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  perform cron.unschedule('siroi-missing-projections-1101-ist');
exception when others then
  null;
end $$;

select cron.schedule(
  'siroi-missing-projections-1101-ist',
  '31 5 * * 1-6',
  $$
  select net.http_post(
    url := current_setting('app.settings.supabase_url', true) || '/functions/v1/cron-missing-projections',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key', true)
    ),
    body := '{}'::jsonb
  );
  $$
);
