# Arquitectura — Spartacus Gym

Documento vivo. Fuente: recorrido del código a 26 de noviembre de 2026. Si el código cambia, este documento se actualiza en el cierre de la spec correspondiente.

## 1. Qué es

Aplicación para un gimnasio colombiano con tres superficies:

| Superficie | Ruta | Audiencia |
| --- | --- | --- |
| Sitio público | `/`, `/politica-de-datos`, `robots.txt`, `sitemap.xml` | Visitantes |
| Panel interno | `/panel/**` | Personal (`admin`, `recepcion`) |
| Kiosco de ingreso | `/ingreso` | Socios (sin login) |
| Login | `/ingresar` | Personal |

El socio es una fila en `public.socios`, **no un usuario de Auth**. Solo el personal tiene cuenta en Supabase Auth.

## 2. Stack

Next.js 16 (App Router + Server Actions) · React 19 · Tailwind 4 · componentes estilo shadcn/ui · Supabase (Postgres 17 + Auth + RLS) · Zod · Vitest · SheetJS (`@e965/xlsx`) · Vercel.

## 3. Capas

```
src/
  app/                       rutas (route groups: (public), (auth); panel/; ingreso/)
  features/<modulo>/
    domain/                  reglas puras + esquemas Zod + *.test.ts
    server/                  queries.ts (lecturas), actions.ts (entrypoints) y lógica inyectable de acciones (p. ej. register-check-in.ts)
    components/              UI cliente
  shared/
    supabase/                server.ts, public.ts, admin.ts, proxy.ts, env.ts, database.types.ts
    lib/                     action-state.ts, db-errors.ts, format.ts, site-url.ts, ...
    layout/                  app-shell.tsx, main-nav.tsx, nav-items.ts
    ui/                      botones, tablas, cards, etc.
supabase/migrations/         12 migraciones versionadas
docs/                        PRD, roadmap, esta arquitectura, runbook, specs, decisiones
```

Patrón de escritura:

```
Componente cliente → Server Action → sesión/rol → Zod → RPC/tabla → revalidatePath → ActionState → toast
```

## 4. Clientes Supabase

| Cliente | Uso | RLS |
| --- | --- | --- |
| `createServerSupabase()` | Panel, queries y actions | Sí, como usuario |
| `createPublicSupabase()` | Sitio público, sin cookies, prerenderizable | Sí, como `anon` |
| `createAdminSupabase()` | `auth.admin` y RPC `registrar_ingreso` | No, service role |
| Cliente en `proxy.ts` | Refresco de sesión (`getClaims`) | No aplica |

Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`; opcional `NEXT_PUBLIC_SITE_URL`.

`database.types.ts` es manual: `npm run db:types` lo sobrescribe y destruye los alias.

## 5. Roles y permisos

Roles: `admin` y `recepcion`. No existe rol `socio` en Auth.

| Acción | Recepción | Admin |
| --- | --- | --- |
| Socios, ficha, tablero, "Sin venir" | Sí | Sí |
| Alta/edición de socio, membresías, pagos, mensajes | Sí | Sí |
| Desactivar socio, anular pago, cambiar precios | No | Sí |
| Importar Excel, planes, sitio, plantillas, usuarios | No | Sí |

Tres capas de control:

1. `src/proxy.ts`: solo refresca sesión y bloquea anónimos; **no revisa rol**.
2. `getSession()` / `requirePageAccess()` / `getAdminSession()`: leen rol desde `perfiles`.
3. RLS + `es_staff()` / `es_admin()` + triggers (`proteger_activo_socio`, `proteger_propio_perfil`, `validar_membresia`).

Rutas admin-only: `/panel/socios/importar`, `/panel/usuarios`, `/panel/planes`, `/panel/sitio` (y sus hijas).

## 6. Flujos principales

### Login
`/ingresar` → Zod clasifica correo o usuario → `emailForUsername()` resuelve usuario a correo vía service role → `signInWithPassword` (usuario inexistente usa correo falso para igualar respuestas) → `getSession()` exige perfil activo → `/panel`.

### Socio y membresía
Alta de socio (`createMember`) → documento obligatorio, teléfono `+57`, peso opcional en `medidas`.
Asignar membresía → RPC `asignar_membresia` valida plan activo, cupo (1 o 2), pareja, precio acordado y pago inicial.
Registrar pago → RPC `registrar_pago` calcula el periodo en BD: desde `fecha_inicio` o día siguiente al último periodo, nunca en el pasado; cubre `duracion_meses`.
Cancelar → guarda fecha y motivo; no reactiva. Cambio de precio → historial en `precios_membresia`; `precio_en()` da el precio vigente en la fecha del periodo.

Estado del socio: **calculado**, no guardado. Vive en `socios_estado`: `sin_membresia`, `pendiente_pago`, `vencido`, `por_vencer`, `al_dia`.

### Importador
Subir → mapear → vista previa → confirmar. 5 MB / 2000 filas. Validación en navegador y de nuevo en servidor. RPC `importar_socios` transaccional: duplicados por teléfono, membresía migrada activa + pago `migracion` por 0. Genera Excel de rechazos y bitácora.

### Kiosco `/ingreso`
Documento → `normalizeDocument` → validar `SUPABASE_SECRET_KEY` y URL **antes** de construir el cliente → HMAC de IP → RPC `registrar_ingreso` vía service role → la BD decide `ok`, `invalido`, `no_encontrado`, `sin_membresia`, `pago_pendiente`, `ya_registrado`, `limite_semanal`, `demasiados` → respuesta validada con Zod → pantalla con nombre, plan, próximo pago y días usados. La IP nunca se persiste ni se loguea; los fallos de configuración, RPC y validación se clasifican en logs sin exponer datos (SPEC-001). Resultado se limpia a los 8 s.

### Mensajes
Ninguno se envía por API: se abre `wa.me` y se registra en `mensajes` como `whatsapp_manual`. Tipos: bienvenida, reactivación (7+ días sin ingreso), recordatorio por vencer/vencido. Plantillas editables solo por admin en `/panel/sitio`.

## 7. Base de datos

12 migraciones (`20261027…` → `20261102…`). Resumen evolutivo: puente `membresia_socios` → pagos por periodo → documento e ingreso → historial de precios → retirada de huella → usuario de login.

Tablas: `perfiles`, `socios`, `medidas`, `planes`, `plan_horarios`, `sitio`, `membresias`, `pagos`, `precios_membresia`, `mensajes`, `plantillas_mensaje`, `importaciones`, `configuracion`, `asistencias`, `intentos_ingreso`.

Vistas: `socios_estado`, `asistencia_resumen`, `ingresos_hoy`, `mensajes_ultimo` (todas `security_invoker = true`).

RPCs: `asignar_membresia`, `registrar_pago`, `cancelar_membresia`, `anular_pago`, `cambiar_precio_membresia`, `aplicar_precio_plan`, `guardar_plan`, `importar_socios`, `registrar_ingreso`, `precio_en`, `nombres_staff`, `es_staff`, `es_admin`, `hoy_bogota`, `inicio_semana_bogota`, `inicio_mes_bogota`.

Nota: `registrar_ingreso` tiene `revoke ... from public, anon, authenticated` y `grant ... to service_role` (`20261030120000_ingreso_por_documento.sql:232-233`).

## 8. Deuda conocida

1. Sin prueba con la planilla real (~160 socios), contenido del sitio en cloud y deploy confirmado.
2. Sin CI; pipeline manual.
3. Tests de dominio y de la Server Action del kiosco (SPEC-001); faltan tests del resto de Server Actions, RPC/RLS y E2E automatizado del kiosco.
4. Rate limit basado en `x-forwarded-for` sin normalizar en el borde.
5. `duracion_dias = duracion_meses * 30` no coincide con periodos calendario reales.
6. Regla de `dias_por_semana` solo en SQL, sin espejo en `domain/`.
7. Listas de rutas admin duplicadas en `route-access.ts`, `nav-items.ts` y páginas/actions.
8. `getSession()` lanza si falla la consulta de perfil → error boundary genérico.
9. Sin recuperación de contraseña self-service; `listStaff` topa en 200 usuarios Auth.
10. ~~Documentación del PRD/README desactualizada respecto al ingreso por documento~~ — corregida en esta rama.
11. Aviso de seguridad de Next.js detectado en `npm run build`; pendiente de `next upgrade --agent=security`.
12. SPEC-001 validada solo en local; falta repetir kiosco y revisar variables/grants en cloud.

Ver `docs/specs/INDEX.md` para el estado de corrección de cada punto.
