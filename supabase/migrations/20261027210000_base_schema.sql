-- Spartacus Gym · Esquema base (fase 1): perfiles y roles, socios, medidas, planes, membresías,
-- importaciones y configuración. Todas las tablas con RLS. Ver docs/prd.md secciones 5, 6, 7 y 9.

-- ─── Utilidades ──────────────────────────────────────────────────────────────

create type public.rol_usuario as enum ('admin', 'recepcion');

-- Fecha de hoy en Colombia: todas las reglas de negocio usan hora de Bogotá (PRD §13).
create or replace function public.hoy_bogota()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Bogota')::date $$;

create or replace function public.tocar_actualizado_en()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- ─── Perfiles (usuarios internos) ────────────────────────────────────────────

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (char_length(trim(nombre)) between 2 and 80),
  rol public.rol_usuario not null default 'recepcion',
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create trigger perfiles_actualizado_en before update on public.perfiles
  for each row execute function public.tocar_actualizado_en();

-- Security definer para que las políticas puedan consultar perfiles sin recursión de RLS.
create or replace function public.es_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and activo)
$$;

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and activo and rol = 'admin')
$$;

revoke execute on function public.es_staff() from anon;
revoke execute on function public.es_admin() from anon;

alter table public.perfiles enable row level security;

create policy "perfiles: cada quien ve el suyo, admin ve todos" on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.es_admin()));

create policy "perfiles: solo admin edita" on public.perfiles
  for update to authenticated
  using ((select public.es_admin()))
  with check ((select public.es_admin()));
-- Las altas de usuarios se hacen con la clave de servicio tras verificar que quien llama es admin.

-- Un admin no puede quitarse a sí mismo el rol ni desactivarse (evita quedarse sin administrador).
create or replace function public.proteger_propio_perfil()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id = (select auth.uid()) and (new.rol <> old.rol or new.activo <> old.activo) then
    raise exception 'No puedes cambiar tu propio rol ni desactivarte' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger perfiles_proteger_propio before update on public.perfiles
  for each row execute function public.proteger_propio_perfil();

-- ─── Socios ──────────────────────────────────────────────────────────────────

create table public.socios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(trim(nombre)) between 2 and 120),
  -- Formato internacional colombiano: +57 y 10 dígitos.
  telefono text not null unique check (telefono ~ '^\+57[0-9]{10}$'),
  rh text check (rh in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  eps text check (char_length(eps) <= 80),
  edad smallint check (edad between 10 and 100),
  convenio boolean not null default false,
  id_huella text unique check (char_length(id_huella) <= 40),
  activo boolean not null default true,
  autoriza_datos boolean not null default false,
  autoriza_datos_fecha timestamptz,
  autoriza_whatsapp boolean not null default false,
  notas text check (char_length(notas) <= 500),
  origen text not null default 'manual' check (origen in ('manual', 'importacion')),
  creado_por uuid references public.perfiles (id) on delete set null,
  fecha_registro timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create index socios_nombre_idx on public.socios (lower(nombre));

create trigger socios_actualizado_en before update on public.socios
  for each row execute function public.tocar_actualizado_en();

-- Solo el administrador desactiva o reactiva socios (PRD §6).
create or replace function public.proteger_activo_socio()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.activo <> old.activo and not public.es_admin() then
    raise exception 'Solo el administrador puede desactivar socios' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger socios_proteger_activo before update on public.socios
  for each row execute function public.proteger_activo_socio();

alter table public.socios enable row level security;

create policy "socios: staff lee" on public.socios
  for select to authenticated using ((select public.es_staff()));
create policy "socios: staff crea" on public.socios
  for insert to authenticated with check ((select public.es_staff()));
create policy "socios: staff edita" on public.socios
  for update to authenticated using ((select public.es_staff())) with check ((select public.es_staff()));
-- Sin política de delete: los socios se desactivan, no se borran.

-- ─── Medidas (historial de peso) ─────────────────────────────────────────────

create table public.medidas (
  id uuid primary key default gen_random_uuid(),
  socio_id uuid not null references public.socios (id) on delete cascade,
  peso_kg numeric(5, 2) not null check (peso_kg > 20 and peso_kg < 350),
  fecha date not null default public.hoy_bogota(),
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now()
);

create index medidas_socio_fecha_idx on public.medidas (socio_id, fecha desc, creado_en desc);

alter table public.medidas enable row level security;

create policy "medidas: staff lee" on public.medidas
  for select to authenticated using ((select public.es_staff()));
create policy "medidas: staff crea" on public.medidas
  for insert to authenticated with check ((select public.es_staff()));

-- ─── Planes ──────────────────────────────────────────────────────────────────

create table public.planes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique check (char_length(trim(nombre)) between 2 and 60),
  precio integer not null check (precio >= 0),
  duracion_dias integer not null check (duracion_dias between 1 and 366),
  cupo_personas smallint not null default 1 check (cupo_personas between 1 and 2),
  max_ingresos_semana smallint check (max_ingresos_semana between 1 and 7),
  activo boolean not null default true,
  orden smallint not null default 0,
  creado_en timestamptz not null default now()
);

alter table public.planes enable row level security;

create policy "planes: staff lee" on public.planes
  for select to authenticated using ((select public.es_staff()));
create policy "planes: admin crea" on public.planes
  for insert to authenticated with check ((select public.es_admin()));
create policy "planes: admin edita" on public.planes
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

-- Catálogo inicial (PRD §5). Editable desde la app en la fase 2.
insert into public.planes (nombre, precio, duracion_dias, cupo_personas, max_ingresos_semana, orden) values
  ('Plan Full', 90000, 30, 1, null, 1),
  ('Plan 3 veces por semana', 75000, 30, 1, 3, 2),
  ('Entrenamiento personalizado', 350000, 30, 1, null, 3),
  ('Convenio Gran Caldas', 80000, 30, 1, null, 4),
  ('Plan Pareja', 150000, 30, 2, null, 5);

-- ─── Membresías ──────────────────────────────────────────────────────────────

create table public.membresias (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.planes (id),
  fecha_inicio date not null,
  fecha_vencimiento date not null,
  estado_pago text not null default 'pagado' check (estado_pago in ('pagado', 'pendiente', 'migrada')),
  origen text not null default 'manual' check (origen in ('manual', 'importacion')),
  creado_por uuid references public.perfiles (id) on delete set null,
  creado_en timestamptz not null default now(),
  check (fecha_vencimiento >= fecha_inicio)
);

create table public.membresia_socios (
  membresia_id uuid not null references public.membresias (id) on delete cascade,
  socio_id uuid not null references public.socios (id) on delete cascade,
  primary key (membresia_id, socio_id)
);

create index membresia_socios_socio_idx on public.membresia_socios (socio_id);

alter table public.membresias enable row level security;
alter table public.membresia_socios enable row level security;

create policy "membresias: staff lee" on public.membresias
  for select to authenticated using ((select public.es_staff()));
create policy "membresias: staff crea" on public.membresias
  for insert to authenticated with check ((select public.es_staff()));
create policy "membresia_socios: staff lee" on public.membresia_socios
  for select to authenticated using ((select public.es_staff()));
create policy "membresia_socios: staff crea" on public.membresia_socios
  for insert to authenticated with check ((select public.es_staff()));

-- ─── Configuración ───────────────────────────────────────────────────────────

create table public.configuracion (
  clave text primary key,
  valor jsonb not null,
  actualizado_en timestamptz not null default now()
);

alter table public.configuracion enable row level security;

create policy "configuracion: staff lee" on public.configuracion
  for select to authenticated using ((select public.es_staff()));
create policy "configuracion: admin edita" on public.configuracion
  for update to authenticated using ((select public.es_admin())) with check ((select public.es_admin()));

insert into public.configuracion (clave, valor) values
  ('dias_por_vencer', '3'),
  ('dias_inactividad', '3');

-- ─── Estado calculado del socio (PRD §5 reglas 2 y §9) ───────────────────────
-- El estado no se guarda: se deriva de la membresía con vencimiento más lejano.

create or replace view public.socios_estado
with (security_invoker = true)
as
with vigente as (
  select distinct on (ms.socio_id)
    ms.socio_id,
    m.id as membresia_id,
    m.fecha_inicio,
    m.fecha_vencimiento,
    p.nombre as plan_nombre
  from public.membresia_socios ms
  join public.membresias m on m.id = ms.membresia_id
  join public.planes p on p.id = m.plan_id
  order by ms.socio_id, m.fecha_vencimiento desc, m.creado_en desc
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
  v.plan_nombre,
  v.fecha_inicio,
  v.fecha_vencimiento,
  case
    when v.fecha_vencimiento is null then 'sin_plan'
    when v.fecha_vencimiento < public.hoy_bogota() then 'vencido'
    when v.fecha_vencimiento - public.hoy_bogota() <= (select dias from umbral) then 'por_vencer'
    else 'activo'
  end as estado,
  (v.fecha_vencimiento - public.hoy_bogota()) as dias_para_vencer
from public.socios s
left join vigente v on v.socio_id = s.id
left join ultimo_peso up on up.socio_id = s.id;

-- ─── Importaciones (bitácora del importador, PRD §7) ─────────────────────────

create table public.importaciones (
  id uuid primary key default gen_random_uuid(),
  archivo text not null check (char_length(archivo) <= 200),
  filas_total integer not null default 0,
  creados integer not null default 0,
  actualizados integer not null default 0,
  omitidos integer not null default 0,
  con_error integer not null default 0,
  realizado_por uuid references public.perfiles (id) on delete set null,
  fecha timestamptz not null default now()
);

alter table public.importaciones enable row level security;

create policy "importaciones: admin lee" on public.importaciones
  for select to authenticated using ((select public.es_admin()));
create policy "importaciones: admin registra" on public.importaciones
  for insert to authenticated with check ((select public.es_admin()));

-- Importa un lote de socios ya validado y normalizado en el servidor de la app.
-- Todo o nada: corre en una sola transacción. Security invoker: RLS sigue aplicando.
--
-- p_filas: arreglo JSON de objetos con las claves
--   nombre, telefono (+57XXXXXXXXXX), rh, eps, edad, peso_kg, convenio, id_huella, notas,
--   autoriza_datos, autoriza_whatsapp, plan_id, fecha_inicio, fecha_vencimiento
-- p_duplicados: 'omitir' | 'actualizar' (completa solo los datos vacíos del socio existente)
-- p_con_error: filas rechazadas por la validación de la app (solo para la bitácora)
create or replace function public.importar_socios(
  p_archivo text,
  p_filas jsonb,
  p_duplicados text default 'omitir',
  p_con_error integer default 0
)
returns public.importaciones
language plpgsql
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

    -- Membresía migrada (PRD §5 regla 8): sin pago asociado, no cuenta como ingreso.
    v_plan := (fila->>'plan_id')::uuid;
    v_inicio := (fila->>'fecha_inicio')::date;
    v_vence := (fila->>'fecha_vencimiento')::date;
    if v_plan is not null and v_vence is not null then
      if not exists (
        select 1 from public.membresia_socios ms
        join public.membresias m on m.id = ms.membresia_id
        where ms.socio_id = v_socio and m.fecha_vencimiento >= v_vence
      ) then
        insert into public.membresias (plan_id, fecha_inicio, fecha_vencimiento, estado_pago, origen, creado_por)
        values (v_plan, coalesce(v_inicio, v_vence), v_vence, 'migrada', 'importacion', (select auth.uid()))
        returning id into nueva_membresia;
        insert into public.membresia_socios (membresia_id, socio_id) values (nueva_membresia, v_socio);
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
