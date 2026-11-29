---
id: SPEC-001
estado: validada
---

# Plan — SPEC-001

## Orden de ejecución

1. [x] Crear rama `Cgomez2107/fix-ingreso-documento` desde `main` actualizado.
2. [x] Crear documentación base y esta spec (sin dependencias).
3. [x] Instalar dependencias y Supabase CLI; levantar base local y crear `.env.local`.
4. [x] Reproducir el flujo en local con socios de prueba.
5. [x] Escribir tests de `registerCheckInWith()` con Supabase simulado (rojo → verde).
6. [x] Refactorizar `registerCheckIn()` para clasificar errores y loguear de forma segura.
7. [ ] Verificar entorno cloud: variables y migraciones/grants de `registrar_ingreso` — **diferido por el usuario**.
8. [x] Corregir la causa raíz en el código: distinguir configuración faltante antes de construir el cliente (sin cambios de BD).
9. [x] Ejecutar `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.
10. [x] Prueba manual local según `docs/runbook.md` §5. [ ] Repetir en producción (§6) — diferido.
11. [x] Llenar `verify.md` y `closeout.md`; actualizar `INDEX.md`, `architecture.md`, `runbook.md` y `roadmap.md`. [ ] PR y cierre del issue #1 — pendiente de producción.

## Archivos tocados

| Archivo | Cambio realizado |
| --- | --- |
| `src/features/attendance/server/register-check-in.ts` | Nuevo orquestador inyectable con logging seguro |
| `src/features/attendance/server/actions.ts` | Server Action delgada; cliente admin diferido |
| `src/features/attendance/server/register-check-in.test.ts` | Nuevo: 9 tests de errores, HMAC y respuesta válida |
| `supabase/config.toml` | `[inbucket]` → `[local_smtp]` para CLI v3.4.0 |
| `.gitignore` | Ignora `supabase/.branches/` |
| `docs/specs/SPEC-001-ingreso-documento/*` | spec, plan, verify y closeout actualizados |
| `docs/specs/INDEX.md`, `docs/architecture.md`, `docs/runbook.md`, `docs/roadmap.md` | Estado, deuda y guion reproducibles |
| `supabase/migrations/...` | Sin cambios: los grants y la RPC ya están correctos en local |

## Notas de implementación

- El usuario puede ver y explicar el cambio: comentario en el punto exacto + narrativa en `closeout.md`.
- El entorno local se levantó por completo; no se dejó ninguna verificación como «pendiente de entorno».
- El paso 7 y la parte cloud del 10 se dejaron explícitamente pendientes porque el usuario pidió no trabajar en producción todavía.
