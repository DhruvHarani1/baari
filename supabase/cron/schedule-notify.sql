-- Run once per Supabase project, in the SQL editor (NOT a migration: it holds a project URL and
-- reads the secret from Vault). Calls the notification worker every 5 seconds.
-- Before running: Vault → add secrets "project_url" (https://<ref>.supabase.co) and
-- "notify_cron_secret" (same value as the NOTIFY_CRON_SECRET Edge Function secret).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'baari-notify',
  '5 seconds',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
           || '/functions/v1/notify',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-baari-cron-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'notify_cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- Housekeeping (docs/PLAN.md §9.4): drop sent notifications after 30 days, nightly at 03:17 IST.
select cron.schedule(
  'baari-outbox-cleanup',
  '47 21 * * *',
  $$ delete from public.notification_outbox
     where status in ('sent', 'failed') and created_at < now() - interval '30 days' $$
);
