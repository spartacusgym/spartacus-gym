-- Spartacus Gym · Nombres del personal para el seguimiento del socio (PRD M9): la lista de pagos y de mensajes
-- muestra quién los registró. Recepción no puede leer los perfiles de otros (RLS de `perfiles`), así que esta
-- función devuelve únicamente el nombre de los ids pedidos, y solo a personal activo.

create or replace function public.nombres_staff(p_ids uuid[])
returns table (id uuid, nombre text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.nombre
  from public.perfiles p
  where p.id = any (p_ids) and (select public.es_staff())
$$;

revoke execute on function public.nombres_staff(uuid[]) from anon, public;
grant execute on function public.nombres_staff(uuid[]) to authenticated;
