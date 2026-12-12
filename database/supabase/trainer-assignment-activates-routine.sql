-- La rutina que asigna el entrenador queda activa para el atleta.
-- Hasta ahora se creaba, pero la app no ofrecía ninguna forma de activarla.
-- Para deshacerlo: drop trigger trainer_assignment_activates on public.trainer_routine_assignments;

create or replace function public.activate_assigned_routine()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.active_routines (user_id, discipline, routine_id, activated_at, updated_at)
  values (new.athlete_id, new.discipline, new.routine_id, now(), now())
  on conflict (user_id, discipline)
  do update set routine_id = excluded.routine_id, activated_at = now(), updated_at = now();
  return new;
end;
$$;

revoke all on function public.activate_assigned_routine() from public, anon, authenticated;

drop trigger if exists trainer_assignment_activates on public.trainer_routine_assignments;
create trigger trainer_assignment_activates
after insert on public.trainer_routine_assignments
for each row execute function public.activate_assigned_routine();
