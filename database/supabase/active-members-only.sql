-- Solo una cuenta con acceso activo puede leer o escribir datos.
-- Antes bastaba con tener sesión (auth.uid() = user_id), aunque la cuenta
-- no tuviera código de acceso o estuviera suspendida o caducada.

create or replace function public.is_active_aptus_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.gymos_users u
    where u.user_id = (select auth.uid())
      and u.status = 'active'
      and (u.expires_at is null or u.expires_at > pg_catalog.now())
  );
$$;
revoke all on function public.is_active_aptus_member() from public, anon;
grant execute on function public.is_active_aptus_member() to authenticated;

-- Política restrictiva en todas las tablas con políticas propias.
-- gymos_users queda fuera: cada persona debe poder ver su propio estado.
do $$
declare t record;
begin
  for t in
    select distinct p.tablename
    from pg_policies p
    where p.schemaname = 'public' and p.tablename <> 'gymos_users'
  loop
    execute format('drop policy if exists aptus_active_member_only on public.%I', t.tablename);
    execute format(
      'create policy aptus_active_member_only on public.%I as restrictive for all to authenticated '
      'using ((select public.is_active_aptus_member())) '
      'with check ((select public.is_active_aptus_member()))',
      t.tablename);
  end loop;
end $$;

-- Las funciones con privilegios se saltan las políticas: comprueban lo mismo.
do $$
declare
  f record;
  body text;
begin
  for f in
    select p.oid from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('gymos_sync_compare_and_swap', 'record_app_event',
                        'consume_ai_daily_quota', 'complete_gymos_onboarding')
  loop
    body := pg_get_functiondef(f.oid);
    if position('is_active_aptus_member' in body) = 0 then
      body := regexp_replace(body, '\mbegin\M',
        E'begin\n  if not public.is_active_aptus_member() then\n'
        '    raise exception ''access_not_active'' using errcode = ''42501'';\n'
        '  end if;\n', 'i');
      execute body;
    end if;
  end loop;
end $$;

create or replace function public.upsert_my_running_session(p_session jsonb)
returns setof public.running_sessions
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_active_aptus_member() then
    raise exception 'access_not_active' using errcode = '42501';
  end if;
  return query select * from aptus_private.upsert_my_running_session(p_session);
end;
$$;

-- Función antigua que la aplicación ya no usa.
revoke execute on function public.complete_gymos_onboarding(jsonb, jsonb) from authenticated;

-- Privilegios que la aplicación no usa.
revoke all on all tables in schema public from anon;
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public
  revoke truncate, references, trigger on tables from authenticated;
