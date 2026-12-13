-- Alta solo con código: el entrenador genera un código de un solo uso.
create table public.access_codes (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
alter table public.access_codes enable row level security;
revoke all on public.access_codes from anon, authenticated;

create function public.create_access_code()
returns table(code text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(10);
  plain text := '';
  i int;
  until_at timestamptz := pg_catalog.now() + interval '7 days';
begin
  if not exists (
    select 1 from public.gymos_users u
    where u.user_id = auth.uid() and u.status = 'active' and u.role in ('trainer', 'admin')
      and (u.expires_at is null or u.expires_at > pg_catalog.now())
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;
  for i in 0..9 loop
    plain := plain || pg_catalog.substr(alphabet, (pg_catalog.get_byte(bytes, i) % 32) + 1, 1);
  end loop;
  insert into public.access_codes (code_hash, created_by, expires_at)
  values (pg_catalog.encode(extensions.digest(plain, 'sha256'), 'hex'), auth.uid(), until_at);
  return query select pg_catalog.substr(plain, 1, 5) || '-' || pg_catalog.substr(plain, 6, 5), until_at;
end $$;

create function public.redeem_access_code(p_code text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  plain text := pg_catalog.upper(pg_catalog.regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  inviter uuid;
  code_id uuid;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if exists (select 1 from public.gymos_users u where u.user_id = uid) then
    raise exception 'already_registered' using errcode = '23505';
  end if;
  update public.access_codes c
     set used_by = uid, used_at = pg_catalog.now()
   where c.code_hash = pg_catalog.encode(extensions.digest(plain, 'sha256'), 'hex')
     and c.used_by is null and c.used_at is null and c.expires_at > pg_catalog.now()
     and exists (select 1 from public.gymos_users u
                  where u.user_id = c.created_by and u.status = 'active' and u.role in ('trainer', 'admin'))
  returning c.id, c.created_by into code_id, inviter;
  if code_id is null then
    raise exception 'invalid_code' using errcode = 'P0002';
  end if;
  insert into public.gymos_users (user_id, email, status, plan, role)
  select a.id, a.email, 'active', 'free', 'user' from auth.users a where a.id = uid;
  insert into public.trainer_athletes (trainer_id, athlete_id) values (inviter, uid)
  on conflict do nothing;
  insert into public.trainer_athlete_permissions (trainer_id, athlete_id, domain)
  select inviter, uid, d from pg_catalog.unnest(array['strength','running','swimming','cycling']) d
  on conflict do nothing;
end $$;

revoke execute on function public.create_access_code() from public, anon;
revoke execute on function public.redeem_access_code(text) from public, anon;
grant execute on function public.create_access_code() to authenticated;
grant execute on function public.redeem_access_code(text) to authenticated;
