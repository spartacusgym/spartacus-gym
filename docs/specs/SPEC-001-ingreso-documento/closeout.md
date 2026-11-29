---
id: SPEC-001
estado: validada
fecha_cierre: 2026-11-26
---

# Cierre — SPEC-001

> Alcance de este cierre: **local**. La validación en producción quedó diferida por petición expresa del usuario; no se cambió nada en Vercel ni en Supabase Cloud.

## Criterios de aceptación

| # | Criterio | Cumplido | Evidencia |
| --- | --- | --- | --- |
| 1 | Ingreso válido confirma y crea asistencia | ✅ en local | `verify.md` §Prueba manual, casos 1–2 y 6–7 |
| 2 | Documento inválido no llama a Supabase | ✅ | `verify.md` §Cobertura automatizada; test con `rpc` no llamado |
| 3 | Error de RPC se identifica en logs | ✅ | test `PGRST202`; `safeCode()` descarta texto con datos |
| 4 | Respuesta inválida se rechaza | ✅ | test `dias_usados: "tres"` → `respuesta inválida` |
| 5 | Variable faltante se reporta sin excepción | ✅ | servidor 3101: pantalla genérica + log `configuración incompleta: SUPABASE_SECRET_KEY` |
| 6 | Cuatro caminos cubiertos por tests | ✅ | 9 tests nuevos; `npm test` → 248 OK |
| 7 | Prueba manual reproducible | ✅ | `docs/runbook.md` §5 + `verify.md` §Prueba manual |

## Causa raíz

El flujo depende de `SUPABASE_SECRET_KEY` para dos cosas: construir el cliente service role y calcular el HMAC del rate limit. El código anterior construía ese cliente antes de validar la configuración, así que una variable ausente o vacía lanzaba una excepción que caía en un `catch` genérico. El único rastro era `[ingreso] unexpected failure Error`, indistinguible de un fallo de red, de la RPC o de Zod. La pantalla mostraba `error_servidor` en todos esos casos.

Con el entorno local correcto la RPC `registrar_ingreso` responde `ok` / `no_encontrado` según corresponda; al vaciar únicamente `SUPABASE_SECRET_KEY` en otro servidor local se reproduce exactamente el mensaje del issue. Por tanto la causa del error es **configuración incompleta del secreto en el entorno de ejecución**, y el defecto de código era que esa causa no se podía ver.

No hicieron falta migraciones: la función, los grants y los tipos ya están correctos en local (`service_role` tiene `EXECUTE`; `anon` y `authenticated`, no).

## Cambios realizados

| Archivo | Qué se hizo | Por qué |
| --- | --- | --- |
| `src/features/attendance/server/register-check-in.ts` | Nuevo orquestador con dependencias inyectadas (`secretKey`, `url`, `createRpc`, `log`). Valida antes de construir el cliente, clasifica configuración / RPC / respuesta / excepción y sanea los datos permitidos en logs. | Antes todos los fallos convergían en un `catch` sin causa. Ahora cada camino deja una línea identificable sin documento ni IP. |
| `src/features/attendance/server/actions.ts` | Queda como Server Action delgada: lee `headers()` y env, y crea el cliente admin de forma diferida. | Separa la entrypoint de Next de la lógica probable con mocks; el cliente solo se construye si la configuración pasó. |
| `src/features/attendance/server/register-check-in.test.ts` | 9 tests de los cuatro caminos de error, HMAC y respuesta válida. | Cubre la regla en `domain`/servidor antes de conectarla a la pantalla. |
| `supabase/config.toml` | `[inbucket]` → `[local_smtp]`. | Supabase CLI v3.4.0 no acepta la clave antigua y `supabase start` fallaba. |
| `.gitignore` | Se ignora `supabase/.branches/`. | Es artefacto local del CLI (`_current_branch`), no código fuente. |
| `docs/specs/SPEC-001-ingreso-documento/{spec,plan,verify,closeout}.md`, `docs/specs/INDEX.md`, `docs/architecture.md`, `docs/runbook.md`, `docs/roadmap.md` | Se actualizó estado y evidencia. | La spec debe quedar auditable y el runbook reproducible. |

## Cómo se solucionó

Se extrajo la lógica de `registerCheckIn()` a `registerCheckInWith()` con dependencias inyectables. El orden ahora es: normalizar documento → validar `SUPABASE_SECRET_KEY` y `NEXT_PUBLIC_SUPABASE_URL` → construir cliente → RPC → validar respuesta Zod. Cada salida fallida escribe un mensaje fijo y devuelve `error_servidor`; el mensaje al usuario no cambió (decisión D1). El comentario en el punto exacto explica qué fallaba y por qué la solución.

La causa operativa en local era la variable vacía; con `.env.local` completo el kiosco funciona. La corrección de código no «arregla» un entorno ajeno: lo hace **diagnosticable** y evita que un error de configuración se disfrace de problema de conexión.

## Prueba manual del usuario

Guion: `docs/runbook.md` §5. Resultado real en `verify.md` §Prueba manual:

1. `npm run build` y `npm start -- -p 3100` con `.env.local` completo.
2. Abrir `http://127.0.0.1:3100/ingreso` en el celular o navegador.
3. Documento de prueba `87654321` → `HOLA, BETO. BIENVENIDO ... Plan 3 veces por semana ... 26 de diciembre de 2026`.
4. Repetir → `YA REGISTRASTE TU INGRESO HOY.`; `123` → mensaje de dígitos; `99999999` → `NO ENCONTRAMOS TU DOCUMENTO.`
5. En otro servidor con `SUPABASE_SECRET_KEY=` se ve el mensaje genérico, pero el log dice `[ingreso] configuración incompleta: SUPABASE_SECRET_KEY`.

Ese es el cambio que el usuario puede comprobar: antes, cualquier fallo daba el mismo texto y un log inútil; ahora el texto de error sigue siendo privado y la causa aparece en la consola del servidor.

## Métrica / resultado

Antes: `error_servidor` sin causa en logs; 239 tests. Después: causa identificada en logs, 248 tests OK, tipecheck/lint/build OK y cinco escenarios de pantalla verificados en local.

## Deuda restante

- Validar la configuración de Vercel y Supabase Cloud y repetir el guion contra producción **antes de cerrar el issue #1**. Diferido por el usuario.
- Aviso de seguridad de Next.js: `npm run build` se detuvo una vez con `SecurityFatalError`; el aviso pide ejecutar `next upgrade --agent=security --internal-nudge-id=de39a86b-efe4-487e-8436-f6ca3fbea58a` desde el directorio de la app. No se ejecutó.
- Normalizar `x-forwarded-for` en el borde para el rate limit (ya estaba en el backlog).
- E2E automatizado del kiosco con Playwright; la prueba manual de esta spec se hizo con un script temporal fuera del repo.
- No se ejecutó `npm run db:types`: `database.types.ts` es manual.

## Documentos actualizados

- [x] `docs/specs/INDEX.md` (estado y verificación)
- [x] `docs/architecture.md` (flujo del kiosco y deuda)
- [x] `docs/runbook.md` (entorno instalado, logs y guion)
- [x] `docs/prd.md` / `docs/roadmap.md` (documento en vez de huella; cierre local de SPEC-001)
- [ ] Issue #1 cerrado con referencia al PR — pendiente de la validación en producción
