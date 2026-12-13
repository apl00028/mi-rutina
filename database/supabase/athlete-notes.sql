-- Notas que el deportista envía a su entrenador.
-- Requiere antes: trainer-athletes.sql y active-members-only.sql.
begin;

create table if not exists public.athlete_notes (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists athlete_notes_athlete_created_idx
  on public.athlete_notes(athlete_id, created_at desc);

alter table public.athlete_notes enable row level security;

revoke all on public.athlete_notes from public, anon, authenticated;
grant select on public.athlete_notes to authenticated;
-- Solo el texto: autor y fecha los pone la base de datos.
grant insert (body) on public.athlete_notes to authenticated;

create policy "Athletes read their own notes" on public.athlete_notes
  for select to authenticated
  using ((select auth.uid()) = athlete_id);

create policy "Athletes send their own notes" on public.athlete_notes
  for insert to authenticated
  with check ((select auth.uid()) = athlete_id);

create policy "Trainers read notes from active athletes" on public.athlete_notes
  for select to authenticated
  using (exists (
    select 1 from public.trainer_athletes relation
    where relation.athlete_id = athlete_notes.athlete_id
      and relation.trainer_id = (select auth.uid())
      and relation.status = 'active'
  ));

create policy aptus_active_member_only on public.athlete_notes
  as restrictive for all to authenticated
  using ((select public.is_active_aptus_member()))
  with check ((select public.is_active_aptus_member()));

notify pgrst, 'reload schema';

commit;
