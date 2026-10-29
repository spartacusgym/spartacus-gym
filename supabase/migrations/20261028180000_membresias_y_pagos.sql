-- Spartacus Gym · Fase 2 (membresías, pagos y bienvenida): la membresía pasa a ser un plan asignado a un socio
-- (titular y, en el Plan Pareja, acompañante), con precio acordado y cancelación; los pagos cubren periodos y el
-- estado del socio se deriva del último periodo pagado. Ver docs/prd.md secciones 4 (M7–M11) y 6.
--
-- Todas las escrituras de membresías y pagos pasan por funciones security definer: las fechas de los periodos las
-- calcula la base y nadie puede insertar un pago con un periodo arbitrario desde la API.

drop view public.socios_estado;

-- ─── Membresías ──────────────────────────────────────────────────────────────

alter table public.membresias
  add column socio_id uuid references public.socios (id),
  add column socio_pareja_id uuid references public.socios (id),
  add column precio integer check (precio >= 0),
  add column estado text not null default 'activa' check (estado in ('activa', 'cancelada')),
  add column fecha_cancelacion date,
  add column motivo_cancelacion text check (motivo_cancelacion in ('dejo_de_asistir', 'cambio_de_plan', 'viaje', 'salud', 'precio', 'otro')),
  add column notas text check (char_length(notas) <= 500);

-- Datos de la fase 1: el primer socio de la tabla puente es el titular y el segundo, el acompañante.
update public.membresias m set
  socio_id = (select ms.socio_id from public.membresia_socios ms where ms.membresia_id = m.id order by ms.socio_id limit 1),
  socio_pareja_id = (select ms.socio_id from public.membresia_socios ms where ms.membresia_id = m.id order by ms.socio_id offset 1 limit 1),
  precio = (select p.precio from public.planes p where p.id = m.plan_id);

-- Una sola membresía activa por socio: si la fase 1 dejó varias, se queda la de vencimiento más lejano.
update public.membresias m set
  estado = 'cancelada',
  fecha_cancelacion = least(m.fecha_vencimiento, public.hoy_bogota()),
  motivo_cancelacion = 'cambio_de_plan'
where m.id in (
  select id from (
    select id, row_number() over (partition by socio_id order by fecha_vencimiento desc, creado_en desc) as posicion
    from public.membresias
  ) ranked
  where posicion > 1
);

alter table public.membresias
  alter column socio_id set not null,
  alter column precio set not null,
  add constraint membresias_pareja_distinta_check check (socio_pareja_id is null or socio_pareja_id <> socio_id),
  add constraint membresias_cancelacion_check check (
    (estado = 'activa' and fecha_cancelacion is null and motivo_cancelacion is null)
    or (estado = 'cancelada' and fecha_cancelacion is not null and motivo_cancelacion is not null and fecha_cancelacion >= fecha_inicio)
  );

create unique index membresias_una_activa_titular_idx on public.membresias (socio_id) where estado = 'activa';
create unique index membresias_una_activa_pareja_idx on public.membresias (socio_pareja_id) where estado = 'activa' and socio_pareja_id is not null;
create index membresias_socio_idx on public.membresias (socio_id, fecha_inicio desc);
create index membresias_pareja_idx on public.membresias (socio_pareja_id) where socio_pareja_id is not null;

-- ─── Pagos ───────────────────────────────────────────────────────────────────

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  membresia_id uuid not null references public.membresias (id),
  monto integer not null check (monto >= 0),
  metodo text not null check (metodo in ('efectivo', 'transferencia', 'bre_b', 'datafono', 'otro', 'migracion')),
  referencia text check (char_length(referencia) <= 60),
  fecha_pago date not null default public.hoy_bogota(),
  periodo_desde date not null,
  periodo_hasta date not null,
  anulado boolean not null default false,
  anulado_por uuid references public.perfiles (id) on delete set null,
  anulado_en timestamptz,
  motivo_anulacion text check (char_length(motivo_anulacion) <= 200),
  registrado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  check (periodo_hasta >= periodo_desde)
);

create index pagos_membresia_idx on public.pagos (membresia_id, periodo_hasta desc);
create index pagos_fecha_idx on public.pagos (fecha_pago) where not anulado;

alter table public.pagos enable row level security;

create policy "pagos: staff lee" on public.pagos
  for select to authenticated using ((select public.es_staff()));
-- Sin políticas de escritura: se registra con registrar_pago y se anula con anular_pago (solo administrador).

-- Cada membresía de la fase 1 queda con un pago de migración (monto 0) que cubre hasta su vencimiento anterior.
insert into public.pagos (membresia_id, monto, metodo, fecha_pago, periodo_desde, periodo_hasta, registrado_por)
select m.id, 0, 'migracion', m.fecha_inicio, m.fecha_inicio, m.fecha_vencimiento, m.creado_por
from public.membresias m
where m.estado_pago <> 'pendiente';

alter table public.membresias drop column fecha_vencimiento;
alter table public.membresias drop column estado_pago;
drop table public.membresia_socios;

drop policy "membresias: staff crea" on public.membresias;
-- Queda solo la lectura para el personal; las escrituras van por las funciones de abajo.

-- ─── Reglas de la membresía (un socio, una activa; el acompañante solo en planes de 2) ──

create or replace function public.validar_membresia()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_cupo smallint;
begin
  if tg_op = 'UPDATE' and old.estado = 'cancelada' and new.estado = 'activa' then
    raise exception 'Una membresía cancelada no se reactiva: asigna una nueva' using errcode = 'P0001';
  end if;
  if new.estado <> 'activa' then
    return new;
  end if;

  select cupo_personas into v_cupo from public.planes where id = new.plan_id;
  if new.socio_pareja_id is not null and v_cupo <> 2 then
    raise exception 'Este plan no admite acompañante' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.membresias o
    where o.estado = 'activa'
      and o.id <> new.id
      and (o.socio_id in (new.socio_id, new.socio_pareja_id) or o.socio_pareja_id in (new.socio_id, new.socio_pareja_id))
  ) then
    raise exception 'El socio ya tiene una membresía activa. Cancélala primero.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger membresias_validar before insert or update on public.membresias
  for each row execute function public.validar_membresia();

-- ─── Mensajes y plantillas ───────────────────────────────────────────────────

create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.socios (id) on delete cascade,
  tipo text not null check (tipo in ('bienvenida')),
  canal text not null default 'whatsapp_manual' check (canal in ('whatsapp_manual')),
  texto text not null check (char_length(texto) <= 1000),
  enviado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);

create index mensajes_socio_idx on public.mensajes (socio_id, creado_en desc);

alter table public.mensajes enable row level security;

create policy "mensajes: staff lee" on public.mensajes
  for select to authenticated using ((select public.es_staff()));
create policy "mensajes: staff registra los suyos" on public.mensajes
  for insert to authenticated with check ((select public.es_staff()) and enviado_por = (select auth.uid()));

create table public.plantillas_mensaje (
  tipo text primary key check (tipo in ('bienvenida')),
  texto text not null check (char_length(trim(texto)) between 10 and 600),
  activa boolean not null default true,
  actualizado_en timestamptz not null default now()
);

create trigger plantillas_mensaje_actualizado_en before update on public.plantillas_mensaje
  for each row execute function public.tocar_actualizado_en();

alter table public.plantillas_mensaje enable row level security;

create policy "plantillas_mensaje: staff lee" on public.plantillas_mensaje
  for select to authenticated using ((select public.es_staff()));
create policy "plantillas_mensaje: admin edita" on public.plantillas_mensaje
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

insert into public.plantillas_mensaje (tipo, texto) values (
  'bienvenida',
  '¡Hola {nombre}! Bienvenido(a) a Spartacus Gym 💪 Tu plan {plan} ya está activo. Tu próxima fecha de pago es el {proximo_pago}. ¡Nos vemos entrenando, guerrero(a)!'
);

-- ─── Estado del socio (calculado, no guardado; PRD M8) ───────────────────────
-- Al día · Por vencer (0 a N días para el próximo pago) · Vencido (el próximo pago ya pasó) ·
-- Pendiente de pago (membresía activa sin pagos) · Sin membresía.

create view public.socios_estado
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
    m.precio,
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

-- ─── Funciones de negocio ────────────────────────────────────────────────────

-- Registra un pago y calcula el periodo que cubre (PRD M8 regla 1):
--   · el primer pago cubre desde la fecha de inicio;
--   · los siguientes empiezan el día después del último periodo pagado;
--   · si el socio ya está vencido, el periodo empieza el día del pago.
-- Cada pago cubre la duración del plan en meses calendario.
create or replace function public.registrar_pago(
  p_membresia uuid,
  p_monto integer,
  p_metodo text,
  p_referencia text default null
)
returns public.pagos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membresia public.membresias%rowtype;
  v_meses smallint;
  v_hoy date := public.hoy_bogota();
  v_ultimo date;
  v_desde date;
  v_hasta date;
  resultado public.pagos;
begin
  if not public.es_staff() then
    raise exception 'No tienes permiso para registrar pagos' using errcode = '42501';
  end if;
  if p_metodo not in ('efectivo', 'transferencia', 'bre_b', 'datafono', 'otro') then
    raise exception 'Método de pago inválido' using errcode = 'P0001';
  end if;
  if p_monto is null or p_monto < 0 then
    raise exception 'El monto no es válido' using errcode = 'P0001';
  end if;

  select * into v_membresia from public.membresias where id = p_membresia for update;
  if not found then
    raise exception 'La membresía no existe' using errcode = 'P0001';
  end if;
  if v_membresia.estado <> 'activa' then
    raise exception 'No se puede registrar un pago en una membresía cancelada' using errcode = 'P0001';
  end if;

  select duracion_meses into v_meses from public.planes where id = v_membresia.plan_id;
  select max(periodo_hasta) into v_ultimo from public.pagos where membresia_id = p_membresia and not anulado;

  v_desde := case
    when v_ultimo is null then v_membresia.fecha_inicio
    when v_ultimo + 1 < v_hoy then v_hoy
    else v_ultimo + 1
  end;
  v_hasta := (v_desde + make_interval(months => v_meses))::date - 1;

  insert into public.pagos (membresia_id, monto, metodo, referencia, fecha_pago, periodo_desde, periodo_hasta, registrado_por)
  values (p_membresia, p_monto, p_metodo, nullif(trim(p_referencia), ''), v_hoy, v_desde, v_hasta, (select auth.uid()))
  returning * into resultado;

  return resultado;
end;
$$;

-- Asigna un plan a un socio (PRD M7). Con p_pago ({monto, metodo, referencia}) registra el primer pago en el mismo paso.
create or replace function public.asignar_membresia(
  p_socio uuid,
  p_plan uuid,
  p_precio integer,
  p_fecha_inicio date,
  p_pareja uuid default null,
  p_notas text default null,
  p_pago jsonb default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.planes%rowtype;
  v_id uuid;
begin
  if not public.es_staff() then
    raise exception 'No tienes permiso para asignar membresías' using errcode = '42501';
  end if;
  if p_precio is null or p_precio < 0 then
    raise exception 'El precio no es válido' using errcode = 'P0001';
  end if;
  if p_fecha_inicio is null then
    raise exception 'Falta la fecha de inicio' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.socios where id = p_socio and activo) then
    raise exception 'El socio no existe o está desactivado' using errcode = 'P0001';
  end if;
  select * into v_plan from public.planes where id = p_plan and activo;
  if not found then
    raise exception 'El plan no existe o está inactivo' using errcode = 'P0001';
  end if;

  if v_plan.cupo_personas = 2 and p_pareja is null then
    raise exception 'El Plan Pareja necesita al acompañante' using errcode = 'P0001';
  end if;
  if p_pareja is not null then
    if v_plan.cupo_personas <> 2 then
      raise exception 'Este plan no admite acompañante' using errcode = 'P0001';
    end if;
    if p_pareja = p_socio then
      raise exception 'El acompañante debe ser otra persona' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.socios where id = p_pareja and activo) then
      raise exception 'El acompañante no existe o está desactivado' using errcode = 'P0001';
    end if;
  end if;

  insert into public.membresias (socio_id, socio_pareja_id, plan_id, precio, fecha_inicio, notas, origen, creado_por)
  values (p_socio, p_pareja, p_plan, p_precio, p_fecha_inicio, nullif(trim(p_notas), ''), 'manual', (select auth.uid()))
  returning id into v_id;

  if p_pago is not null then
    perform public.registrar_pago(v_id, (p_pago->>'monto')::integer, p_pago->>'metodo', p_pago->>'referencia');
  end if;

  return v_id;
end;
$$;

-- Cancela una membresía con fecha y motivo (PRD M7 regla 2). No se reactiva: se asigna una nueva.
create or replace function public.cancelar_membresia(p_membresia uuid, p_fecha date, p_motivo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_membresia public.membresias%rowtype;
begin
  if not public.es_staff() then
    raise exception 'No tienes permiso para cancelar membresías' using errcode = '42501';
  end if;
  if p_motivo not in ('dejo_de_asistir', 'cambio_de_plan', 'viaje', 'salud', 'precio', 'otro') then
    raise exception 'Motivo de cancelación inválido' using errcode = 'P0001';
  end if;

  select * into v_membresia from public.membresias where id = p_membresia for update;
  if not found then
    raise exception 'La membresía no existe' using errcode = 'P0001';
  end if;
  if v_membresia.estado <> 'activa' then
    raise exception 'La membresía ya está cancelada' using errcode = 'P0001';
  end if;
  if p_fecha is null or p_fecha < v_membresia.fecha_inicio then
    raise exception 'La fecha de cancelación no puede ser anterior al inicio de la membresía' using errcode = 'P0001';
  end if;
  if p_fecha > public.hoy_bogota() then
    raise exception 'La fecha de cancelación no puede ser futura' using errcode = 'P0001';
  end if;

  update public.membresias
  set estado = 'cancelada', fecha_cancelacion = p_fecha, motivo_cancelacion = p_motivo
  where id = p_membresia;
end;
$$;

-- Anula un pago mal registrado (PRD M8 regla 5): queda la traza y deja de contar en el periodo y en los ingresos.
create or replace function public.anular_pago(p_pago uuid, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede anular pagos' using errcode = '42501';
  end if;

  update public.pagos
  set anulado = true,
      anulado_por = (select auth.uid()),
      anulado_en = now(),
      motivo_anulacion = nullif(trim(p_motivo), '')
  where id = p_pago and not anulado;

  if not found then
    raise exception 'El pago no existe o ya está anulado' using errcode = 'P0001';
  end if;
end;
$$;

revoke execute on function public.registrar_pago(uuid, integer, text, text) from anon, public;
revoke execute on function public.asignar_membresia(uuid, uuid, integer, date, uuid, text, jsonb) from anon, public;
revoke execute on function public.cancelar_membresia(uuid, date, text) from anon, public;
revoke execute on function public.anular_pago(uuid, text) from anon, public;
grant execute on function public.registrar_pago(uuid, integer, text, text) to authenticated;
grant execute on function public.asignar_membresia(uuid, uuid, integer, date, uuid, text, jsonb) to authenticated;
grant execute on function public.cancelar_membresia(uuid, date, text) to authenticated;
grant execute on function public.anular_pago(uuid, text) to authenticated;

-- ─── Importador: la membresía migrada queda activa, con un pago de migración (monto 0) hasta su vencimiento ─────
-- Ahora es security definer (las tablas de membresías y pagos ya no aceptan escrituras directas); sigue limitado
-- al administrador y valida el modo de duplicados igual que antes.
create or replace function public.importar_socios(
  p_archivo text,
  p_filas jsonb,
  p_duplicados text default 'omitir',
  p_con_error integer default 0
)
returns public.importaciones
language plpgsql
security definer
set search_path = ''
as $$
declare
  fila jsonb;
  existente public.socios%rowtype;
  v_socio uuid;
  nueva_membresia uuid;
  v_creados integer := 0;
  v_actualizados integer := 0;
  v_omitidos integer := 0;
  v_peso numeric;
  v_plan uuid;
  v_inicio date;
  v_vence date;
  resultado public.importaciones;
begin
  if not public.es_admin() then
    raise exception 'Solo el administrador puede importar socios' using errcode = '42501';
  end if;
  if p_duplicados not in ('omitir', 'actualizar') then
    raise exception 'Modo de duplicados inválido: %', p_duplicados;
  end if;
  if jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) > 2000 then
    raise exception 'Se esperaba un arreglo de hasta 2000 filas';
  end if;

  for fila in select value from jsonb_array_elements(p_filas)
  loop
    select * into existente from public.socios where telefono = fila->>'telefono';

    if found then
      if p_duplicados = 'omitir' then
        v_omitidos := v_omitidos + 1;
        continue;
      end if;

      -- Nunca se sobrescribe un dato con un vacío: solo se completan los campos que faltan.
      update public.socios set
        rh = coalesce(rh, fila->>'rh'),
        eps = coalesce(eps, fila->>'eps'),
        edad = coalesce(edad, (fila->>'edad')::smallint),
        id_huella = coalesce(id_huella, fila->>'id_huella'),
        notas = coalesce(notas, fila->>'notas'),
        convenio = convenio or coalesce((fila->>'convenio')::boolean, false),
        autoriza_whatsapp = autoriza_whatsapp or coalesce((fila->>'autoriza_whatsapp')::boolean, false),
        autoriza_datos = autoriza_datos or coalesce((fila->>'autoriza_datos')::boolean, false),
        autoriza_datos_fecha = case
          when not autoriza_datos and coalesce((fila->>'autoriza_datos')::boolean, false) then now()
          else autoriza_datos_fecha
        end
      where id = existente.id;
      v_socio := existente.id;
      v_actualizados := v_actualizados + 1;
    else
      insert into public.socios (
        nombre, telefono, rh, eps, edad, convenio, id_huella, notas,
        autoriza_datos, autoriza_datos_fecha, autoriza_whatsapp, origen, creado_por
      ) values (
        fila->>'nombre',
        fila->>'telefono',
        fila->>'rh',
        fila->>'eps',
        (fila->>'edad')::smallint,
        coalesce((fila->>'convenio')::boolean, false),
        fila->>'id_huella',
        fila->>'notas',
        coalesce((fila->>'autoriza_datos')::boolean, false),
        case when coalesce((fila->>'autoriza_datos')::boolean, false) then now() end,
        coalesce((fila->>'autoriza_whatsapp')::boolean, false),
        'importacion',
        (select auth.uid())
      )
      returning id into v_socio;
      v_creados := v_creados + 1;
    end if;

    -- Peso: nuevo registro solo si cambia frente al último (reimportar no duplica el historial).
    v_peso := (fila->>'peso_kg')::numeric;
    if v_peso is not null and v_peso is distinct from (
      select md.peso_kg from public.medidas md
      where md.socio_id = v_socio
      order by md.fecha desc, md.creado_en desc
      limit 1
    ) then
      insert into public.medidas (socio_id, peso_kg, creado_por) values (v_socio, v_peso, (select auth.uid()));
    end if;

    -- Membresía migrada (PRD M5): activa, con precio del catálogo y un pago de migración (monto 0) que cubre
    -- hasta la fecha de vencimiento de la planilla; no cuenta como ingreso. Si el socio ya tiene una activa, no se toca.
    v_plan := (fila->>'plan_id')::uuid;
    v_inicio := (fila->>'fecha_inicio')::date;
    v_vence := (fila->>'fecha_vencimiento')::date;
    if v_plan is not null and v_vence is not null then
      if not exists (
        select 1 from public.membresias m
        where m.estado = 'activa' and (m.socio_id = v_socio or m.socio_pareja_id = v_socio)
      ) then
        v_inicio := least(coalesce(v_inicio, v_vence), v_vence);
        insert into public.membresias (socio_id, plan_id, precio, fecha_inicio, origen, creado_por)
        values (v_socio, v_plan, (select precio from public.planes where id = v_plan), v_inicio, 'importacion', (select auth.uid()))
        returning id into nueva_membresia;
        insert into public.pagos (membresia_id, monto, metodo, fecha_pago, periodo_desde, periodo_hasta, registrado_por)
        values (nueva_membresia, 0, 'migracion', public.hoy_bogota(), v_inicio, v_vence, (select auth.uid()));
      end if;
    end if;
  end loop;

  insert into public.importaciones (archivo, filas_total, creados, actualizados, omitidos, con_error, realizado_por)
  values (
    p_archivo,
    jsonb_array_length(p_filas) + coalesce(p_con_error, 0),
    v_creados,
    v_actualizados,
    v_omitidos,
    coalesce(p_con_error, 0),
    (select auth.uid())
  )
  returning * into resultado;

  return resultado;
end;
$$;

revoke execute on function public.importar_socios(text, jsonb, text, integer) from anon, public;
grant execute on function public.importar_socios(text, jsonb, text, integer) to authenticated;
