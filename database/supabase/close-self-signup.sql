-- Cierra el registro libre. Para reabrirlo, volver a ejecutar self-service-trainer-signup.sql.
drop policy if exists gymos_users_insert_own_self_service on public.gymos_users;
