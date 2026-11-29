# Runbook — Spartacus Gym

Procedimientos operativos. Estado: **entorno local instalado y verificado** (SPEC-001). La sección 6 sigue pendiente por decisión del usuario.

## 1. Requisitos

- Node 24.x y npm 11.x (verificados en la máquina de desarrollo).
- Docker en ejecución (Supabase local corre en contenedores; Docker 29.5.2 disponible).
- Supabase CLI instalado: `supabase --version` → `3.4.0`. En `config.toml` la sección se llama `[local_smtp]` (antes `[inbucket]`).
- Acceso a Supabase Cloud y Vercel para comparar con producción (sección 6; no usado en esta rama).

## 2. Arranque local (primera vez)

```bash
cd C:/Users/carli/Desktop/Work/Leo/spartacus-gym
npm install
npm i -g supabase            # o el gestor que prefieras; verificar con `supabase --version`
supabase start               # aplica las 12 migraciones; puertos 563xx
cp .env.local.example .env.local
supabase status              # pegar API URL, publishable key y secret key en .env.local
npm run seed:admin -- --email <email> --usuario spartacus_gym --nombre "Spartacus Gym"
npm run dev                  # http://localhost:3000
```

Puertos (`supabase/config.toml`): API `56321`, DB `56322`, shadow `56320`, Studio `56323`, Inbucket `56324`. Postgres 17.

`supabase/seed.sql` está vacío: planes, `sitio`, plantillas y `configuracion` se crean en las migraciones.

## 3. Variables de entorno

| Variable | Uso | Dónde se lee |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto | `src/shared/supabase/env.ts`, `scripts/create-admin.mjs` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Clave pública (antes anon key) | `src/shared/supabase/env.ts` |
| `SUPABASE_SECRET_KEY` | Service role + HMAC del rate limit | `src/shared/supabase/admin.ts`, `attendance/server/actions.ts`, `scripts/create-admin.mjs` |
| `NEXT_PUBLIC_SITE_URL` | Canónicos, sitemap, OG (opcional) | `src/shared/lib/site-url.ts` |

`.env.local` está ignorado por Git. **Nunca** pegar secretos en issues, PRs ni documentación. Rotar `SUPABASE_SECRET_KEY` invalida los buckets de `intentos_ingreso`.

## 4. Comandos de verificación

```bash
npm test           # Vitest: reglas puras en domain/
npm run typecheck  # tsc --noEmit
npm run lint       # ESLint
npm run build      # Next.js build de producción; si aparece el aviso de seguridad de Next, repetir el mismo comando para continuar
```

Última ejecución real: `npm test` → 21 archivos / 248 tests OK; `typecheck` y `lint` sin salida; `build` OK en el segundo intento.

No ejecutar `npm run db:types` sobre `src/shared/supabase/database.types.ts`: el archivo es manual y contiene alias (`SocioRow`, `PlanRow`, ...) usados por la app.

## 5. Prueba manual del kiosco `/ingreso`

Precondición: socio activo con membresía activa al día, documento cargado y sin ingreso registrado hoy.

| # | Paso | Resultado esperado |
| --- | --- | --- |
| 1 | Abrir `/ingreso` en el celular | Logo, campo enmascarado, botón "Registrar ingreso" |
| 2 | Escribir documento de 5–12 dígitos | Solo dígitos; se puede mantener presionado el ojo para verificar |
| 3 | Pulsar "Registrar ingreso" | "Verificando…" y luego `Hola, <nombre>. Bienvenido` con plan y próximo pago |
| 4 | Repetir el mismo documento | `Ya registraste tu ingreso hoy.` |
| 5 | Escribir `123` | `Escribe solo los números de tu documento.` |
| 6 | Escribir un documento inexistente | `No encontramos tu documento.` + `Acércate a recepción.` |
| 7 | Socio sin membresía | `No tienes una membresía activa.` |
| 8 | Socio vencido o sin pago | `Tienes un pago pendiente o aún no has cancelado tu membresía.` |
| 9 | Verificar en Studio | Una fila nueva en `asistencias` con `origen='documento'` y `fecha=hoy_bogota()`; fila en `intentos_ingreso` con `resultado='ok'` |
| 10 | **No debe aparecer** | `No pudimos registrar tu ingreso.` (ese texto es `error_servidor`, un fallo de configuración/RPC) |

Si aparece `error_servidor`, revisar logs del servidor: la causa debe quedar identificada sin que se loguee documento ni IP. Los mensajes posibles son:

- `[ingreso] configuración incompleta: SUPABASE_SECRET_KEY` o `... NEXT_PUBLIC_SUPABASE_URL` → falta de variable; el cliente admin ni se construye.
- `[ingreso] rpc registrar_ingreso: <código>` → fallo de la RPC; solo se aceptan códigos reales (por ejemplo `PGRST202`).
- `[ingreso] respuesta inválida` → la respuesta no pasó `parseCheckInResult()`.
- `[ingreso] fallo inesperado: <nombre del error>` → excepción; nunca se escribe su mensaje.

Para reproducir el caso de configuración sin tocar `.env.local`:

```bash
SUPABASE_SECRET_KEY= npm start -- -p 3101
# en otro terminal: abrir http://127.0.0.1:3101/ingreso y enviar un documento válido
```

Debe mostrarse el mensaje genérico y el log debe decir `configuración incompleta: SUPABASE_SECRET_KEY`. En el puerto 3100 con `.env.local` completo, el mismo documento confirma el ingreso.

## 6. Verificación en cloud (diferida)

- Vercel → Settings → Environment Variables: las tres variables obligatorias presentes en Production.
- Supabase Cloud → las 12 migraciones aplicadas, en particular el `grant execute on function public.registrar_ingreso(text,text) to service_role`.
- Repetir la tabla anterior contra `https://spartacus-gym.vercel.app/ingreso`.
- Confirmar en Supabase Cloud que se creó la asistencia.

Estos pasos **no se ejecutaron en esta rama**: el usuario pidió resolver y validar primero solo en local. SPEC-001 queda `validada` en local y sin cerrar el issue hasta completarlos.

## 7. Problemas frecuentes

| Síntoma | Causa probable | Acción |
| --- | --- | --- |
| `error_servidor` apenas se envía | Falta `SUPABASE_SECRET_KEY` o URL | Log: `configuración incompleta: ...`; revisar env local/Vercel |
| `error_servidor` tras "Verificando…" con log `rpc registrar_ingreso: <código>` | RPC no aplicada o sin grant | Aplicar migraciones / revisar grants |
| `error_servidor` con log `respuesta inválida` | Contrato de la RPC distinto de `checkInResultSchema` | Revisar forma de la respuesta sin loguear datos |
| `supabase start` falla por `[inbucket]` | CLI v3.4.0 cambió el nombre de la sección | Usar `[local_smtp]` en `config.toml` |
| `No encontramos tu documento.` | Documento no cargado o socio inactivo | Revisar `socios.documento` y `activo` |
| `Demasiados intentos.` | ≥120 intentos/min o ≥20 fallidos por HMAC (los ingresos válidos no cuentan) | Esperar un minuto (no es el bug del issue #1) |
| `supabase start` falla | Docker apagado | Iniciar Docker y repetir |

## 8. Ramas y specs

- Prefijo: `Cgomez2107/<feature-en-kebab-case>`.
- Crear desde `main` actualizado; PR a `main`.
- Cada spec en `docs/specs/SPEC-NNN-slug/`: `spec.md`, `plan.md`, `verify.md`, `closeout.md`.
- El cierre de una spec actualiza `INDEX.md` y, si aplica, `architecture.md`, `prd.md` y `roadmap.md`.
