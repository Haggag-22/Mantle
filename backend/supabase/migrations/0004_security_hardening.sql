-- Prevent PostgREST from exposing SECURITY DEFINER Mantle helpers as public RPC.
revoke execute on function public.handle_new_auth_user() from public;
revoke execute on function public.purge_expired_alert_events() from public;

-- Tighten search_path on RLS helper functions (advisor lint 0011).
create or replace function public.current_org_id() returns uuid
  language sql stable
  set search_path = public
as $$
  select org_id from public.users where id = auth.uid()
$$;

create or replace function public.current_is_admin() returns boolean
  language sql stable
  set search_path = public
as $$
  select coalesce(
    (select role in ('owner','admin') from public.users where id = auth.uid()),
    false
  )
$$;
