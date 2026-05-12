-- =====================================================================
-- DEV-ONLY: demo org + permissive anon read policies scoped to it.
--
-- Lets the Next.js dashboard render without going through Supabase Auth
-- while we are still building the UI. Only org_id
--   00000000-0000-0000-0000-000000000001 ("Demo Org")
-- is exposed to the anon role; every other org remains fully RLS-protected.
--
-- TO REMOVE FOR PRODUCTION: drop the policies below and delete the demo
-- org row. Nothing else in the schema depends on this.
-- =====================================================================

insert into public.organizations (id, name, domain, plan)
values ('00000000-0000-0000-0000-000000000001', 'Demo Org', 'demo.mantle.local', 'enterprise')
on conflict (id) do nothing;

insert into public.detection_policies (org_id, name, description)
select '00000000-0000-0000-0000-000000000001'::uuid,
       'Default policy',
       'Starter detection policy: blocks credentials and PII, warns on source code.'
where not exists (
  select 1 from public.detection_policies
  where org_id = '00000000-0000-0000-0000-000000000001'
);

drop policy if exists "dev_demo_anon_org_select" on public.organizations;
create policy "dev_demo_anon_org_select" on public.organizations
  for select to anon
  using (id = '00000000-0000-0000-0000-000000000001');

drop policy if exists "dev_demo_anon_alerts_select" on public.alert_events;
create policy "dev_demo_anon_alerts_select" on public.alert_events
  for select to anon
  using (org_id = '00000000-0000-0000-0000-000000000001');

drop policy if exists "dev_demo_anon_policies_select" on public.detection_policies;
create policy "dev_demo_anon_policies_select" on public.detection_policies
  for select to anon
  using (org_id = '00000000-0000-0000-0000-000000000001');

drop policy if exists "dev_demo_anon_honey_select" on public.honeytokens;
create policy "dev_demo_anon_honey_select" on public.honeytokens
  for select to anon
  using (org_id = '00000000-0000-0000-0000-000000000001');

drop policy if exists "dev_demo_anon_shadow_select" on public.shadow_ai_visits;
create policy "dev_demo_anon_shadow_select" on public.shadow_ai_visits
  for select to anon
  using (org_id = '00000000-0000-0000-0000-000000000001');

drop policy if exists "dev_demo_anon_users_select" on public.users;
create policy "dev_demo_anon_users_select" on public.users
  for select to anon
  using (org_id = '00000000-0000-0000-0000-000000000001');
