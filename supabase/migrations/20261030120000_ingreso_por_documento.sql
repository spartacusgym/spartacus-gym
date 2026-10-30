-- Spartacus Gym · Registro de ingreso por documento (reemplaza al huellero como fuente de asistencia).
-- El socio escribe su documento en /ingreso; la base decide si entra y deja el ingreso registrado. El documento
-- debe estar guardado de antemano en la ficha del socio.

-- ─── Documento del socio ─────────────────────────────────────────────────────
-- Opcional en la base para no romper a los socios que ya existen; la ficha lo exige solo al crear.

alter table public.socios
  add column documento text check (documento ~ '^[0-9]{5,12}$');

create unique index socios_documento_key on public.socios (documento) where documento is not null;

-- ─── Asistencias ─────────────────────────────────────────────────────────────
-- Una fila por ingreso. `fecha` es el día en Colombia; un mismo socio cuenta un solo ingreso por documento al día.
-- Solo se escribe desde registrar_ingreso (service role): ninguna política de escritura.

create table public.asistencias (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.socios (id) on delete cascade,
  fecha_hora timestamptz not null default now(),
  fecha date generated always as ((fecha_hora at time zone 'America/Bogota')::date) stored,
  origen text not null check (origen in ('documento', 'manual', 'huella'))
);

create unique index asistencias_documento_dia_key on public.asistencias (socio_id, fecha) where origen = 'documento';
create index asistencias_socio_idx on public.asistencias (socio_id, fecha_hora desc);

alter table public.asistencias enable row level security;
create policy "asistencias: staff lee" on public.asistencias
  for select to authenticated using ((select public.es_staff()));

revoke all on public.asistencias from anon;
revoke insert, update, delete on public.asistencias from authenticated;

-- ─── Intentos de ingreso (límite de velocidad y bitácora) ────────────────────
-- Sin documento ni IP en claro: solo una clave derivada del cliente (HMAC calculado en el servidor) y el resultado.
-- Nadie la lee desde la API; solo la función de más abajo.

create table public.intentos_ingreso (
  id bigint generated always as identity primary key,
  clave text not null,
  resultado text not null,
  creado_en timestamptz not null default now()
);

create index intentos_ingreso_clave_idx on public.intentos_ingreso (clave, creado_en desc);

alter table public.intentos_ingreso enable row level security;
revoke all on public.intentos_ingreso from anon, authenticated;

-- ─── Estado del socio: ahora `ultima_asistencia` es real ─────────────────────
-- Misma vista de la fase 2 (precio vigente, pareja, umbral «por vencer»); solo cambia de dónde sale la última visita.
-- `s.*` ahora trae `documento`, así que la vista se recrea.

drop view public.socios_estado;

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
ultima_visita as (
  select socio_id, max(fecha_hora) as fecha_hora
  from public.asistencias
  group by socio_id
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
  -- Vacío mientras el socio no tenga ingresos: la app lo muestra como «Sin datos de asistencia», nunca como inactivo.
  uv.fecha_hora as ultima_asistencia
from public.socios s
left join vigente v on v.socio_id = s.id
left join ultimo_peso up on up.socio_id = s.id
left join ultima_visita uv on uv.socio_id = s.id;

-- ─── registrar_ingreso ───────────────────────────────────────────────────────
-- Evalúa en este orden y se detiene en la primera regla que no se cumple:
--   1 documento no encontrado (o socio inactivo) · 2 sin membresía activa · 3 pago pendiente o vencido
--   4 ya registró hoy · 5 superó los días por semana de su plan (semana lunes–domingo, hora de Colombia) · 6 registra.
-- Solo la llama el servidor con la service role: anon y authenticated no pueden ejecutarla.
-- Devuelve únicamente lo que la pantalla puede mostrar: primer nombre, plan, próxima fecha de pago y días usados.

create or replace function public.registrar_ingreso(p_documento text, p_clave text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clave text := coalesce(nullif(p_clave, ''), 'sin-clave');
  v_hoy date := public.hoy_bogota();
  v_lunes date := date_trunc('week', public.hoy_bogota()::timestamp)::date;
  v_socio public.socios%rowtype;
  v_estado public.socios_estado%rowtype;
  v_plan public.planes%rowtype;
  v_total integer;
  v_fallidos integer;
  v_usados integer := 0;
  v_nuevo uuid;
  v_semanal boolean := false;
  v_out jsonb;
begin
  -- Límite de velocidad por cliente: 10 intentos por minuto, y 5 fallidos (documento inválido o inexistente) por minuto.
  select count(*), count(*) filter (where resultado in ('no_encontrado', 'invalido'))
    into v_total, v_fallidos
  from public.intentos_ingreso
  where clave = v_clave and creado_en > now() - interval '1 minute';

  if v_total >= 10 or v_fallidos >= 5 then
    return jsonb_build_object('resultado', 'demasiados');
  end if;

  if random() < 0.02 then
    delete from public.intentos_ingreso where creado_en < now() - interval '1 day';
  end if;

  <<evaluar>>
  begin
    if p_documento is null or p_documento !~ '^[0-9]{5,12}$' then
      v_out := jsonb_build_object('resultado', 'invalido');
      exit evaluar;
    end if;

    select * into v_socio from public.socios where documento = p_documento and activo;
    if not found then
      v_out := jsonb_build_object('resultado', 'no_encontrado');
      exit evaluar;
    end if;

    -- Dos lecturas simultáneas del mismo socio se atienden una tras otra.
    perform pg_advisory_xact_lock(hashtextextended(v_socio.id::text, 0));

    select * into v_estado from public.socios_estado where id = v_socio.id;
    if v_estado.membresia_id is null then
      v_out := jsonb_build_object('resultado', 'sin_membresia');
      exit evaluar;
    end if;
    if v_estado.estado in ('vencido', 'pendiente_pago') then
      v_out := jsonb_build_object('resultado', 'pago_pendiente');
      exit evaluar;
    end if;

    if exists (select 1 from public.asistencias where socio_id = v_socio.id and fecha = v_hoy) then
      v_out := jsonb_build_object('resultado', 'ya_registrado');
      exit evaluar;
    end if;

    select * into v_plan from public.planes where id = v_estado.plan_id;
    v_semanal := v_plan.frecuencia = 'dias_por_semana';
    if v_semanal then
      select count(distinct fecha) into v_usados
      from public.asistencias
      where socio_id = v_socio.id and fecha between v_lunes and v_lunes + 6;
      if v_usados >= v_plan.dias_por_semana then
        v_out := jsonb_build_object('resultado', 'limite_semanal');
        exit evaluar;
      end if;
    end if;

    insert into public.asistencias (socio_id, origen) values (v_socio.id, 'documento')
    on conflict (socio_id, fecha) where origen = 'documento' do nothing
    returning id into v_nuevo;
    if v_nuevo is null then
      v_out := jsonb_build_object('resultado', 'ya_registrado');
      exit evaluar;
    end if;

    v_out := jsonb_build_object(
      'resultado', 'ok',
      'nombre', split_part(v_socio.nombre, ' ', 1),
      'plan', v_estado.plan_nombre,
      'proximo_pago', v_estado.proximo_pago,
      'estado', v_estado.estado,
      'dias_usados', case when v_semanal then v_usados + 1 end,
      'dias_plan', case when v_semanal then v_plan.dias_por_semana end
    );
  end evaluar;

  insert into public.intentos_ingreso (clave, resultado) values (v_clave, v_out->>'resultado');
  return v_out;
end;
$$;

revoke execute on function public.registrar_ingreso(text, text) from public, anon, authenticated;
grant execute on function public.registrar_ingreso(text, text) to service_role;

-- ─── Importador: ahora también trae el documento ─────────────────────────────
-- Igual que antes, salvo `documento`: al crear se guarda; al actualizar solo se completa si el socio no lo tenía.
-- El servidor ya descartó las filas cuyo documento pertenece a otro socio.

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
        documento = coalesce(documento, fila->>'documento'),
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
        nombre, telefono, documento, rh, eps, edad, convenio, id_huella, notas,
        autoriza_datos, autoriza_datos_fecha, autoriza_whatsapp, origen, creado_por
      ) values (
        fila->>'nombre',
        fila->>'telefono',
        fila->>'documento',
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
