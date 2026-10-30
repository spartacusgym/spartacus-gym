-- The fingerprint reader is not used anymore (self-service check-in by document replaced it), so the
-- socios.id_huella field goes away. Dropping the column also drops its unique constraint and check.
-- socios_estado selects the column, so it is dropped first and recreated without it (same definition and options as
-- 20261030120000_ingreso_por_documento.sql, privileges come from the same defaults as when that migration created it).
-- importar_socios is replaced without the column (create or replace keeps its owner and grants).
-- asistencias.origen keeps the 'huella' value: it is only a label for a source that may exist later.

drop view public.socios_estado;

alter table public.socios drop column id_huella;

create view public.socios_estado
with (security_invoker = true)
as
WITH miembros AS (
         SELECT m.id AS membresia_id,
            m.socio_id
           FROM membresias m
          WHERE m.estado = 'activa'::text
        UNION ALL
         SELECT m.id,
            m.socio_pareja_id
           FROM membresias m
          WHERE m.estado = 'activa'::text AND m.socio_pareja_id IS NOT NULL
        ), cobertura AS (
         SELECT pagos.membresia_id,
            max(pagos.periodo_hasta) AS pagado_hasta
           FROM pagos
          WHERE NOT pagos.anulado
          GROUP BY pagos.membresia_id
        ), vigente AS (
         SELECT mi.socio_id,
            m.id AS membresia_id,
            m.plan_id,
            p.nombre AS plan_nombre,
            precio_en(m.id, hoy_bogota()) AS precio,
            m.fecha_inicio,
            c.pagado_hasta,
            c.pagado_hasta + 1 AS proximo_pago
           FROM miembros mi
             JOIN membresias m ON m.id = mi.membresia_id
             JOIN planes p ON p.id = m.plan_id
             LEFT JOIN cobertura c ON c.membresia_id = m.id
        ), ultimo_peso AS (
         SELECT DISTINCT ON (medidas.socio_id) medidas.socio_id,
            medidas.peso_kg
           FROM medidas
          ORDER BY medidas.socio_id, medidas.fecha DESC, medidas.creado_en DESC
        ), ultima_visita AS (
         SELECT asistencias.socio_id,
            max(asistencias.fecha_hora) AS fecha_hora
           FROM asistencias
          GROUP BY asistencias.socio_id
        ), umbral AS (
         SELECT COALESCE(( SELECT (configuracion.valor #>> '{}'::text[])::integer AS int4
                   FROM configuracion
                  WHERE configuracion.clave = 'dias_por_vencer'::text), 3) AS dias
        )
 SELECT s.id,
    s.nombre,
    s.telefono,
    s.rh,
    s.eps,
    s.edad,
    s.convenio,
    s.activo,
    s.autoriza_datos,
    s.autoriza_datos_fecha,
    s.autoriza_whatsapp,
    s.notas,
    s.origen,
    s.creado_por,
    s.fecha_registro,
    s.actualizado_en,
    s.documento,
    up.peso_kg,
    v.membresia_id,
    v.plan_id,
    v.plan_nombre,
    v.precio,
    v.fecha_inicio,
    v.pagado_hasta,
    v.proximo_pago,
        CASE
            WHEN v.membresia_id IS NULL THEN 'sin_membresia'::text
            WHEN v.pagado_hasta IS NULL THEN 'pendiente_pago'::text
            WHEN v.proximo_pago < hoy_bogota() THEN 'vencido'::text
            WHEN (v.proximo_pago - hoy_bogota()) <= (( SELECT umbral.dias
               FROM umbral)) THEN 'por_vencer'::text
            ELSE 'al_dia'::text
        END AS estado,
    v.proximo_pago - hoy_bogota() AS dias_para_pago,
    uv.fecha_hora AS ultima_asistencia
   FROM socios s
     LEFT JOIN vigente v ON v.socio_id = s.id
     LEFT JOIN ultimo_peso up ON up.socio_id = s.id
     LEFT JOIN ultima_visita uv ON uv.socio_id = s.id;;

CREATE OR REPLACE FUNCTION public.importar_socios(p_archivo text, p_filas jsonb, p_duplicados text DEFAULT 'omitir'::text, p_con_error integer DEFAULT 0)
 RETURNS importaciones
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        nombre, telefono, documento, rh, eps, edad, convenio, notas,
        autoriza_datos, autoriza_datos_fecha, autoriza_whatsapp, origen, creado_por
      ) values (
        fila->>'nombre',
        fila->>'telefono',
        fila->>'documento',
        fila->>'rh',
        fila->>'eps',
        (fila->>'edad')::smallint,
        coalesce((fila->>'convenio')::boolean, false),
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
$function$;
