-- Seed data for local development. Run after migrations.
-- Creates a single demo org "Acme Corp", a demo admin, and a few
-- representative alert events so the dashboard is not empty on first
-- launch.
--
-- NOTE: in production you MUST NOT run this file. Seeding is for the
-- local Supabase CLI workflow only.

insert into public.organizations (id, name, domain, plan)
values ('11111111-1111-1111-1111-111111111111', 'Acme Corp', 'acme.example', 'enterprise')
on conflict (id) do nothing;

-- Demo policy.
insert into public.detection_policies (org_id, name, description)
values (
  '11111111-1111-1111-1111-111111111111',
  'Default policy',
  'Starter detection policy: blocks credentials and PII, warns on source code.'
) on conflict do nothing;
