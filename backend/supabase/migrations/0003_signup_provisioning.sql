-- Auto-provision org + public.users + default policy on Supabase Auth signup.
-- Uses a security definer trigger so RLS does not block inserts.

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  org_name text;
begin
  if exists (select 1 from public.users where id = new.id) then
    return new;
  end if;

  org_name := coalesce(nullif(trim(new.raw_user_meta_data->>'org_name'), ''), null);
  if org_name is null then
    org_name := coalesce(split_part(new.email, '@', 1), 'user') || '''s organization';
  end if;
  if length(org_name) > 200 then
    org_name := left(org_name, 200);
  end if;

  insert into public.organizations (name, plan)
  values (org_name, 'free')
  returning id into new_org_id;

  insert into public.users (id, org_id, email, role)
  values (new.id, new_org_id, coalesce(new.email, ''), 'owner');

  insert into public.detection_policies (org_id, name, description)
  values (
    new_org_id,
    'Default policy',
    'Starter detection policy: blocks credentials and PII, warns on source code.'
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_auth_user();
