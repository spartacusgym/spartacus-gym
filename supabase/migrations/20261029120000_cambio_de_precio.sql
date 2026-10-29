-- Spartacus Gym · Cambio de precio de las membresías activas (por socio y masivo por plan), con historial.
--
-- El precio de una membresía deja de ser un dato fijo: `precios_membresia` guarda cada precio con la fecha desde la
-- que aplica, y `precio_en(membresia, fecha)` devuelve el que rige en un día. Los pagos ya hechos conservan su monto
-- y nunca se tocan. `membresias.precio` queda como el precio acordado al asignar (primer renglón del historial).
-- Cambiar precios es una decisión del negocio: solo el administrador, siempre por las funciones de abajo.

-- ─── Historial de precios ────────────────────────────────────────────────────

create table public.precios_membresia (
  id uuid primary key default gen_random_uuid(),
  membresia_id uuid not null references public.membresias (id),
  precio integer not null check (precio >= 0),
  vigente_desde date not null,
  -- Motivo de un cambio hecho a mano o masivo; vacío en el precio inicial de la membresía.
  motivo text check (motivo in ('aumento_de_costos', 'descuento', 'acuerdo', 'otro')),
  detalle text check (char_length(detalle) <= 200),
  origen text not null check (origen in ('asignacion', 'importacion', 'manual', 'masivo')),
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);

-- Solo se agrega: si dos renglones comparten fecha, rige el más reciente (precio_en lo resuelve).
create index precios_membresia_vigencia_idx on public.precios_membresia (membresia_id, vigente_desde desc, creado_en desc);

alter table public.precios_membresia enable row level security;

-- Recepción ve el precio vigente (en la ficha y al cobrar) pero no el historial: solo el administrador lo lee.
create policy "precios_membresia: admin lee" on public.precios_membresia
  for select to authenticated using ((select public.es_admin()));
-- Sin políticas de escritura: se cambia con cambiar_precio_membresia y aplicar_precio_plan.

comment on column public.membresias.precio is 'Precio acordado al asignar. El precio vigente en una fecha sale de precios_membresia (public.precio_en).';

-- Cada membresía existente arranca con su precio desde su fecha de inicio.
insert into public.precios_membresia (membresia_id, precio, vigente_desde, origen, creado_por)
select m.id, m.precio, m.fecha_inicio, case when m.origen = 'importacion' then 'importacion' else 'asignacion' end, m.creado_por
from public.membresias m;

-- Toda membresía nueva (asignación manual o importador) deja su precio inicial en el historial.
create or replace function public.registrar_precio_inicial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.precios_membresia (membresia_id, precio, vigente_desde, origen, creado_por)
  values (new.id, new.precio, new.fecha_inicio, case when new.origen = 'importacion' then 'importacion' else 'asignacion' end, new.creado_por);
  return new;
end;
$$;

create trigger membresias_precio_inicial after insert on public.membresias
  for each row execute function public.registrar_precio_inicial();

revoke execute on function public.registrar_precio_inicial() from anon, authenticated, public;

-- ─── Precio vigente en una fecha ─────────────────────────────────────────────
-- Devuelve solo un número, por eso es security definer: recepción lo necesita para cobrar sin leer el historial.

create or replace function public.precio_en(p_membresia uuid, p_fecha date)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_precio integer;
begin
  if not public.es_staff() then
    return null;
  end if;

  select precio into v_precio
  from public.precios_membresia
  where membresia_id = p_membresia and vigente_desde <= p_fecha
  order by vigente_desde desc, creado_en desc
  limit 1;

  -- Una fecha anterior al inicio de la membresía: el precio acordado al asignar.
  if v_precio is null then
    select precio into v_precio from public.membresias where id = p_membresia;
  end if;
  return v_precio;
end;
$$;

revoke execute on function public.precio_en(uuid, date) from anon, public;
grant execute on function public.precio_en(uuid, date) to authenticated;

-- ─── Estado del socio: el precio que muestra es el vigente hoy ───────────────
-- Misma vista de la fase 2; solo cambia de dónde sale `precio`.

create or replace view public.socios_estado
with (security_invoker = true)
as
with miembros as (
  select m.id as membresia_id, m.socio_id from public.membresias m where m.estado = 'activa'
  union all
  select m.id, m.socio_pareja_id from public.membresias m where m.estado = 'activa' and m.socio_pareja_id is not null
),
cobertura as (
  select membresia_id, max(periodo_hasta) as pagado_hasta
  from public.pagos
  where not anulado
  group by membresia_id
),
vigente as (
  select
    mi.socio_id,
    m.id as membresia_id,
    m.plan_id,
    p.nombre as plan_nombre,
    public.precio_en(m.id, public.hoy_bogota()) as precio,
    m.fecha_inicio,
    c.pagado_hasta,
    c.pagado_hasta + 1 as proximo_pago
  from miembros mi
  join public.membresias m on m.id = mi.membresia_id
  join public.planes p on p.id = m.plan_id
  left join cobertura c on c.membresia_id = m.id
),
ultimo_peso as (
  select distinct on (socio_id) socio_id, peso_kg
  from public.medidas
  order by socio_id, fecha desc, creado_en desc
),
umbral as (
  select coalesce((select (valor #>> '{}')::int from public.configuracion where clave = 'dias_por_vencer'), 3) as dias
)
select
  s.*,
  up.peso_kg,
  v.membresia_id,
  v.plan_id,
  v.plan_nombre,
  v.precio,
  v.fecha_inicio,
  v.pagado_hasta,
  v.proximo_pago,
  case
    when v.membresia_id is null then 'sin_membresia'
    when v.pagado_hasta is null then 'pendiente_pago'
    when v.proximo_pago < public.hoy_bogota() then 'vencido'
    when v.proximo_pago - public.hoy_bogota() <= (select dias from umbral) then 'por_vencer'
    else 'al_dia'
  end as estado,
  (v.proximo_pago - public.hoy_bogota()) as dias_para_pago,
  -- Sin fuente de asistencia todavía (fase 5): siempre vacío, y la app lo muestra como «Sin datos de asistencia».
  null::timestamptz as ultima_asistencia
from public.socios s
left join vigente v on v.socio_id = s.id
left join ultimo_peso up on up.socio_id = s.id;

-- ─── Cambio de precio ────────────────────────────────────────────────────────

-- Núcleo compartido por el cambio individual y el masivo. Devuelve false si el precio ya rige en esa fecha (no hace nada).
-- No se expone a la API: solo lo llaman las dos funciones públicas, que ya validaron al administrador.
create or replace function public.fijar_precio_membresia(
  p_membresia uuid,
  p_precio integer,
  p_desde date,
  p_motivo text,
  p_detalle text,
  p_origen text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membresia public.membresias%rowtype;
  v_hoy date := public.hoy_bogota();
  v_desde date;
begin
  select * into v_membresia from public.membresias where id = p_membresia for update;
  if not found then
    raise exception 'La membresía no existe' using errcode = 'P0001';
  end if;
  if v_membresia.estado <> 'activa' then
    raise exception 'Solo se cambia el precio de una membresía activa' using errcode = 'P0001';
  end if;
  -- Los precios no se reescriben hacia atrás: lo ya cobrado queda como se cobró.
  if p_desde < v_hoy then
    raise exception 'El nuevo precio debe aplicar desde hoy o una fecha futura' using errcode = 'P0001';
  end if;
  if p_desde > v_hoy + 366 then
    raise exception 'La fecha de vigencia no puede estar a más de un año' using errcode = 'P0001';
  end if;

  -- Una membresía que aún no empieza toma el precio nuevo desde su primer día.
  v_desde := greatest(p_desde, v_membresia.fecha_inicio);

  if public.precio_en(p_membresia, v_desde) = p_precio then
    return false;
  end if;

  insert into public.precios_membresia (membresia_id, precio, vigente_desde, motivo, detalle, origen, creado_por)
  values (p_membresia, p_precio, v_desde, p_motivo, nullif(trim(p_detalle), ''), p_origen, (select auth.uid()));
  return true;
end;
$$;

revoke execute on function public.fijar_precio_membresia(uuid, integer, date, text, text, text) from anon, authenticated, public;

-- Cambia el precio de una membresía desde una fecha. Devuelve true si cambió algo.
create or replace function public.cambiar_precio_membresia(
  p_membresia uuid,
  p_precio integer,
  p_desde date,
  p_motivo text,
  p_detalle text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede cambiar precios' using errcode = '42501';
  end if;
  if p_precio is null or p_precio < 0 then
    raise exception 'El precio no es válido' using errcode = 'P0001';
  end if;
  if p_desde is null then
    raise exception 'Falta la fecha desde la que aplica el precio' using errcode = 'P0001';
  end if;
  if p_motivo not in ('aumento_de_costos', 'descuento', 'acuerdo', 'otro') then
    raise exception 'Motivo del cambio inválido' using errcode = 'P0001';
  end if;

  return public.fijar_precio_membresia(p_membresia, p_precio, p_desde, p_motivo, p_detalle, 'manual');
end;
$$;

-- Aplica un precio a todas las membresías activas de un plan, salvo las excluidas, en una sola transacción.
-- Con p_actualizar_catalogo también cambia el precio sugerido del plan. Las que ya tienen ese precio se omiten.
create or replace function public.aplicar_precio_plan(
  p_plan uuid,
  p_precio integer,
  p_desde date,
  p_excluir uuid[] default '{}',
  p_actualizar_catalogo boolean default true,
  p_motivo text default 'aumento_de_costos',
  p_detalle text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membresia uuid;
  v_actualizadas integer := 0;
  v_omitidas integer := 0;
  v_catalogo boolean := false;
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede cambiar precios' using errcode = '42501';
  end if;
  if p_precio is null or p_precio < 0 then
    raise exception 'El precio no es válido' using errcode = 'P0001';
  end if;
  if p_desde is null then
    raise exception 'Falta la fecha desde la que aplica el precio' using errcode = 'P0001';
  end if;
  if p_motivo not in ('aumento_de_costos', 'descuento', 'acuerdo', 'otro') then
    raise exception 'Motivo del cambio inválido' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.planes where id = p_plan) then
    raise exception 'El plan no existe' using errcode = 'P0001';
  end if;

  for v_membresia in
    select m.id from public.membresias m
    where m.plan_id = p_plan and m.estado = 'activa' and m.id <> all (coalesce(p_excluir, '{}'))
    order by m.id
  loop
    if public.fijar_precio_membresia(v_membresia, p_precio, p_desde, p_motivo, p_detalle, 'masivo') then
      v_actualizadas := v_actualizadas + 1;
    else
      v_omitidas := v_omitidas + 1;
    end if;
  end loop;

  if p_actualizar_catalogo then
    update public.planes set precio = p_precio where id = p_plan and precio <> p_precio;
    v_catalogo := found;
  end if;

  return jsonb_build_object('actualizadas', v_actualizadas, 'omitidas', v_omitidas, 'catalogo', v_catalogo);
end;
$$;

revoke execute on function public.cambiar_precio_membresia(uuid, integer, date, text, text) from anon, public;
revoke execute on function public.aplicar_precio_plan(uuid, integer, date, uuid[], boolean, text, text) from anon, public;
grant execute on function public.cambiar_precio_membresia(uuid, integer, date, text, text) to authenticated;
grant execute on function public.aplicar_precio_plan(uuid, integer, date, uuid[], boolean, text, text) to authenticated;
