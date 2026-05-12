-- =====================================================================
-- Advisor-driven hardening pass.
--
-- 1. Pin search_path on purge_expired_alert_events  (lint 0011).
-- 2. Revoke SECURITY DEFINER helpers from anon + authenticated so they
--    cannot be reached via /rest/v1/rpc (lints 0028, 0029).
-- 3. Rewrite users RLS policy with (select auth.uid()) so the planner
--    initplans the call once per query (lint 0003).
-- 4. Add covering indexes for foreign keys (lint 0001).
-- 5. Split detection_policies write policy out of SELECT so only one
--    permissive policy runs for SELECT (lint 0006).
-- =====================================================================

-- 1) Pin search_path on remaining mutable function.
create or replace function public.purge_expired_alert_events() returns void
  language plpgsql security definer
  set search_path = public as $$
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

-- 2) Take SECURITY DEFINER helpers off the PostgREST surface.
revoke execute on function public.handle_new_auth_user()       from anon, authenticated;
revoke execute on function public.purge_expired_alert_events() from anon, authenticated;

-- 3) Wrap auth.uid() with (select ...) so RLS evaluates it once per query.
drop policy if exists "users_update_self_or_admin" on public.users;
create policy "users_update_self_or_admin" on public.users
  for update to authenticated
  using (
    id = (select auth.uid())
    or (org_id = public.current_org_id() and public.current_is_admin())
  )
  with check (org_id = public.current_org_id());

-- 4) Indexes covering foreign keys flagged by lint 0001.
create index if not exists alert_events_reviewed_by_idx
  on public.alert_events(reviewed_by) where reviewed_by is not null;
create index if not exists audit_log_actor_id_idx
  on public.audit_log(actor_id) where actor_id is not null;
create index if not exists honeytokens_alert_event_id_idx
  on public.honeytokens(alert_event_id) where alert_event_id is not null;
create index if not exists honeytokens_user_id_idx
  on public.honeytokens(user_id) where user_id is not null;
create index if not exists shadow_ai_visits_user_id_idx
  on public.shadow_ai_visits(user_id) where user_id is not null;

-- 5) Replace the FOR ALL admin policy with action-specific writes so the
--    SELECT path has exactly one permissive policy (lint 0006).
drop policy if exists "policies_write_admin" on public.detection_policies;

create policy "policies_insert_admin" on public.detection_policies
  for insert to authenticated
  with check (org_id = public.current_org_id() and public.current_is_admin());

create policy "policies_update_admin" on public.detection_policies
  for update to authenticated
  using (org_id = public.current_org_id() and public.current_is_admin())
  with check (org_id = public.current_org_id());

create policy "policies_delete_admin" on public.detection_policies
  for delete to authenticated
  using (org_id = public.current_org_id() and public.current_is_admin());
