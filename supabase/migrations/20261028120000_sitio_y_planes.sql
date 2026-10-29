-- Spartacus Gym · Fase 2 (sitio público y planes): catálogo de planes con frecuencia y visibilidad,
-- franjas de horario y contenido editable del sitio. Ver docs/prd.md secciones 4 (M1, M2, M6) y 6.

-- ─── Planes: frecuencia, visibilidad y contenido para la web ─────────────────

create type public.plan_frecuencia as enum ('todos_los_dias', 'dias_por_semana', 'horario');

alter table public.planes
  add column duracion_meses smallint not null default 1 check (duracion_meses between 1 and 12),
  add column frecuencia public.plan_frecuencia not null default 'todos_los_dias',
  add column descripcion text check (char_length(descripcion) <= 300),
  add column beneficios text[] not null default '{}' check (cardinality(beneficios) <= 8),
  add column publico boolean not null default false,
  add column destacado boolean not null default false;

-- El límite semanal pasa a ser parte de la frecuencia del plan (1 a 6 días).
alter table public.planes rename column max_ingresos_semana to dias_por_semana;
alter table public.planes drop constraint planes_max_ingresos_semana_check;
alter table public.planes add constraint planes_dias_por_semana_check check (dias_por_semana between 1 and 6);

update public.planes set frecuencia = 'dias_por_semana' where dias_por_semana is not null;
update public.planes set duracion_meses = greatest(1, round(duracion_dias / 30.0)::int);

-- La duración se define en meses; los días quedan derivados para el importador y las vistas existentes.
alter table public.planes drop column duracion_dias;
alter table public.planes add column duracion_dias integer generated always as (duracion_meses * 30) stored;

alter table public.planes add constraint planes_frecuencia_dias_check check (
  case frecuencia
    when 'dias_por_semana' then dias_por_semana is not null
    when 'todos_los_dias' then dias_por_semana is null
    else true
  end
);
alter table public.planes add constraint planes_destacado_visible_check check (not destacado or (publico and activo));
create unique index planes_un_destacado_idx on public.planes (destacado) where destacado;

-- Catálogo inicial: tres planes públicos y dos especiales (solo se asignan desde el panel).
update public.planes set publico = true, descripcion = 'Entra cualquier día dentro del horario del gimnasio.'
  where nombre = 'Plan Full';
update public.planes set publico = true, descripcion = 'Tú eliges tus 3 días de la semana.'
  where nombre = 'Plan 3 veces por semana';
update public.planes set publico = true, descripcion = 'Dos personas, una sola membresía y una misma fecha de pago.'
  where nombre = 'Plan Pareja';

create policy "planes: público lee los visibles" on public.planes
  for select to anon, authenticated using (publico and activo);

-- ─── Franjas de horario de los planes con horario especial ───────────────────

create table public.plan_horarios (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.planes (id) on delete cascade,
  -- 1 = lunes … 7 = domingo.
  dias smallint[] not null check (cardinality(dias) between 1 and 7 and dias <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  hora_inicio time not null,
  hora_fin time not null,
  check (hora_fin > hora_inicio)
);

create index plan_horarios_plan_idx on public.plan_horarios (plan_id);

alter table public.plan_horarios enable row level security;

create policy "plan_horarios: staff lee" on public.plan_horarios
  for select to authenticated using ((select public.es_staff()));
create policy "plan_horarios: público lee los de planes visibles" on public.plan_horarios
  for select to anon, authenticated
  using (exists (select 1 from public.planes p where p.id = plan_id and p.publico and p.activo));
create policy "plan_horarios: admin crea" on public.plan_horarios
  for insert to authenticated with check ((select public.es_admin()));
create policy "plan_horarios: admin edita" on public.plan_horarios
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
create policy "plan_horarios: admin borra" on public.plan_horarios
  for delete to authenticated using ((select public.es_admin()));

-- Guarda un plan y sus franjas en una sola transacción (crear si p_id es nulo, editar si no).
-- p_plan: nombre, precio, duracion_meses, cupo_personas, frecuencia, dias_por_semana, descripcion,
--         beneficios (arreglo), publico, destacado, activo, orden
-- p_horarios: arreglo de { dias: [1..7], hora_inicio: "HH:MM", hora_fin: "HH:MM" }
-- Un solo plan destacado: al destacar uno se quita la marca a los demás.
create or replace function public.guardar_plan(p_id uuid, p_plan jsonb, p_horarios jsonb default '[]')
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_frecuencia public.plan_frecuencia := (p_plan->>'frecuencia')::public.plan_frecuencia;
  v_destacado boolean := coalesce((p_plan->>'destacado')::boolean, false);
  v_beneficios text[] := coalesce(array(select jsonb_array_elements_text(p_plan->'beneficios')), '{}');
  franja jsonb;
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador gestiona los planes' using errcode = '42501';
  end if;
  if jsonb_typeof(p_horarios) <> 'array' then
    raise exception 'Se esperaba un arreglo de franjas' using errcode = 'P0001';
  end if;
  if v_frecuencia = 'horario' and jsonb_array_length(p_horarios) = 0 then
    raise exception 'Un plan con horario especial necesita al menos una franja' using errcode = 'P0001';
  end if;

  if v_destacado then
    update public.planes set destacado = false where destacado and id is distinct from p_id;
  end if;

  if p_id is null then
    insert into public.planes (
      nombre, precio, duracion_meses, cupo_personas, frecuencia, dias_por_semana,
      descripcion, beneficios, publico, destacado, activo, orden
    ) values (
      p_plan->>'nombre',
      (p_plan->>'precio')::integer,
      (p_plan->>'duracion_meses')::smallint,
      (p_plan->>'cupo_personas')::smallint,
      v_frecuencia,
      (p_plan->>'dias_por_semana')::smallint,
      p_plan->>'descripcion',
      v_beneficios,
      (p_plan->>'publico')::boolean,
      v_destacado,
      (p_plan->>'activo')::boolean,
      (p_plan->>'orden')::smallint
    )
    returning id into v_id;
  else
    update public.planes set
      nombre = p_plan->>'nombre',
      precio = (p_plan->>'precio')::integer,
      duracion_meses = (p_plan->>'duracion_meses')::smallint,
      cupo_personas = (p_plan->>'cupo_personas')::smallint,
      frecuencia = v_frecuencia,
      dias_por_semana = (p_plan->>'dias_por_semana')::smallint,
      descripcion = p_plan->>'descripcion',
      beneficios = v_beneficios,
      publico = (p_plan->>'publico')::boolean,
      destacado = v_destacado,
      activo = (p_plan->>'activo')::boolean,
      orden = (p_plan->>'orden')::smallint
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'El plan no existe' using errcode = 'P0001';
    end if;
  end if;

  delete from public.plan_horarios where plan_id = v_id;
  for franja in select value from jsonb_array_elements(p_horarios)
  loop
    insert into public.plan_horarios (plan_id, dias, hora_inicio, hora_fin) values (
      v_id,
      array(select jsonb_array_elements_text(franja->'dias')::smallint order by 1),
      (franja->>'hora_inicio')::time,
      (franja->>'hora_fin')::time
    );
  end loop;

  return v_id;
end;
$$;

revoke execute on function public.guardar_plan(uuid, jsonb, jsonb) from anon, public;
grant execute on function public.guardar_plan(uuid, jsonb, jsonb) to authenticated;

-- ─── Contenido del sitio (una sola fila, lectura pública) ────────────────────

create table public.sitio (
  id boolean primary key default true check (id),
  whatsapp text check (whatsapp ~ '^\+57[0-9]{10}$'),
  eslogan text check (char_length(eslogan) <= 120),
  sobre_nosotros text check (char_length(sobre_nosotros) <= 1000),
  horario text check (char_length(horario) <= 400),
  direccion text check (char_length(direccion) <= 200),
  mapa_url text check (mapa_url ~ '^https://' and char_length(mapa_url) <= 500),
  instagram text check (instagram ~ '^https://' and char_length(instagram) <= 200),
  facebook text check (facebook ~ '^https://' and char_length(facebook) <= 200),
  actualizado_en timestamptz not null default now()
);

create trigger sitio_actualizado_en before update on public.sitio
  for each row execute function public.tocar_actualizado_en();

alter table public.sitio enable row level security;

create policy "sitio: lectura pública" on public.sitio
  for select to anon, authenticated using (true);
create policy "sitio: admin edita" on public.sitio
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));
-- Sin políticas de insert ni delete: la fila única se crea aquí y solo se edita.

insert into public.sitio (id) values (true);
