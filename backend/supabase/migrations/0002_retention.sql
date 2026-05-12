-- =====================================================================
-- Retention policy - default 90 days for alert_events.
-- Implemented as a Postgres job via pg_cron. Orgs can override
-- per-tenant via organizations.settings->>'retention_days'.
-- =====================================================================

create extension if not exists pg_cron;

create or replace function public.purge_expired_alert_events() returns void
  language plpgsql security definer as $$
  declare
    default_retention_days int := 90;
  begin
    delete from public.alert_events ae
    using public.organizations o
    where ae.org_id = o.id
      and ae.event_timestamp <
          now() - make_interval(
            days => coalesce((o.settings->>'retention_days')::int, default_retention_days)
          );
  end;
$$;

-- Run daily at 03:17 UTC (off-peak, jittered minute).
select cron.schedule(
  'mantle-purge-alert-events',
  '17 3 * * *',
  $$select public.purge_expired_alert_events();$$
);
