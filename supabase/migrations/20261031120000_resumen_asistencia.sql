-- Visibilidad de asistencia para el personal: cuántos ingresos lleva cada socio y quién entró hoy.
-- Solo lectura sobre `asistencias`. Las reglas de calendario (hora de Colombia, semana lunes–domingo) viven aquí,
-- en dos funciones que usan también `registrar_ingreso`, para que el límite semanal y lo que ve el personal nunca difieran.

-- ─── Calendario en hora de Bogotá ────────────────────────────────────────────

create or replace function public.inicio_semana_bogota()
returns date
language sql
stable
set search_path = ''
as $$ select date_trunc('week', public.hoy_bogota()::timestamp)::date $$;

create or replace function public.inicio_mes_bogota()
returns date
language sql
stable
set search_path = ''
as $$ select date_trunc('month', public.hoy_bogota()::timestamp)::date $$;

-- ─── registrar_ingreso: la semana sale de inicio_semana_bogota() ─────────────
-- Mismo cuerpo de la migración de ingreso por documento; solo cambia de dónde sale el lunes. Los permisos se conservan.

CREATE OR REPLACE FUNCTION public.registrar_ingreso(p_documento text, p_clave text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_clave text := coalesce(nullif(p_clave, ''), 'sin-clave');
  v_hoy date := public.hoy_bogota();
  v_lunes date := public.inicio_semana_bogota();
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
$function$

;

-- ─── Resumen de asistencia por socio ─────────────────────────────────────────
-- Una fila por socio con al menos un ingreso: quien no tiene datos no aparece, y la app lo muestra como
-- «Sin datos de asistencia» (nunca como un cero que parezca inactividad).
-- `dias_semana` cuenta días distintos de la semana actual, igual que el límite de los planes por días a la semana.

create view public.asistencia_resumen
with (security_invoker = true)
as
select
  a.socio_id,
  count(distinct a.fecha) filter (where a.fecha between public.inicio_semana_bogota() and public.inicio_semana_bogota() + 6) as dias_semana,
  count(*) filter (where a.fecha >= public.inicio_mes_bogota() and a.fecha < public.inicio_mes_bogota() + interval '1 month') as ingresos_mes,
  count(*) as ingresos_total,
  max(a.fecha_hora) as ultima_asistencia
from public.asistencias a
group by a.socio_id;

revoke all on public.asistencia_resumen from anon;
grant select on public.asistencia_resumen to authenticated;

-- ─── Ingresos de hoy ─────────────────────────────────────────────────────────

create view public.ingresos_hoy
with (security_invoker = true)
as
select a.id, a.socio_id, s.nombre, a.fecha_hora, a.origen
from public.asistencias a
join public.socios s on s.id = a.socio_id
where a.fecha = public.hoy_bogota();

revoke all on public.ingresos_hoy from anon;
grant select on public.ingresos_hoy to authenticated;
