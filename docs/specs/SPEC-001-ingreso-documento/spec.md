---
id: SPEC-001
titulo: Corregir error_servidor en el kiosco /ingreso
modulo: attendance
fuente: https://github.com/spartacusgym/spartacus-gym/issues/1
rama: Cgomez2107/fix-ingreso-documento
estado: validada
fecha: 2026-11-26
---

# SPEC-001 — Corregir `error_servidor` en el kiosco `/ingreso`

## 1. Objetivo

Que una persona con documento válido pueda registrar su ingreso en el kiosco `/ingreso` y recibir la confirmación con su nombre, plan y próximo pago; y que, si falla algo de configuración o de base de datos, el error sea diagnosticable sin exponer sus datos. La repetición en `https://spartacus-gym.vercel.app/ingreso` queda diferida por decisión del usuario.

## 2. Contexto y problema

El issue [#1](https://github.com/spartacusgym/spartacus-gym/issues/1) reporta que, al escribir un documento en la página de ingreso, aparece:

> No pudimos registrar tu ingreso.<br>
> Revisa tu conexión e inténtalo de nuevo, o acércate a recepción.

Ese texto es exactamente `MESSAGES.error_servidor` en `src/features/attendance/domain/check-in.ts:47-51`. No es un mensaje de negocio: significa que la Server Action no pudo completar la llamada o no pudo validar la respuesta.

`registerCheckIn()` (`src/features/attendance/server/actions.ts`) devuelve `error_servidor` en tres caminos:

1. `rateLimitKey()` lanza porque falta `SUPABASE_SECRET_KEY` (líneas 11-14).
2. La RPC `registrar_ingreso` devuelve `error` (líneas 27-31): función no aplicada, permisos insuficientes, URL/key incorrectos o error SQL.
3. La respuesta no pasa `parseCheckInResult()` o la acción lanza una excepción (líneas 33-37).

El mensaje alternativo `demasiados` es distinto, así que el rate limit **no** es la causa del reporte.

Estado del entorno al escribir esta spec: sin dependencias instaladas. Durante la ejecución se instalaron dependencias y CLI, se levantó la base local y se creó `.env.local`; la evidencia real está en `verify.md`.

## 3. Alcance

**Sí incluye**

- Instrumentación segura del error en `registerCheckIn()`: distinguir configuración faltante, error de RPC y respuesta inválida.
- Revisión y corrección de la causa reproducible en local: validación de variables antes de construir el cliente service role. La revisión de variables/grants en cloud quedó diferida por el usuario.
- Tests de la Server Action con Supabase simulado para los cuatro caminos de error.
- Guion de prueba manual (local) ya ejecutado; el paso de producción queda documentado para cuando se autorice.
- Explicación del cambio en comentarios de código y en `closeout.md`.

**No incluye**

- Cambiar los mensajes de negocio (`no_encontrado`, `pago_pendiente`, etc.).
- Automatizar WhatsApp, pasarela de pagos ni reportes.
- Modificar el modelo de datos salvo que la causa raíz lo exija (en ese caso, nueva migración dentro de esta spec).

## 4. Reglas de negocio / requisitos

- El documento y la IP **nunca** se loguean. Solo códigos de error o mensajes saneados.
- La causa del fallo debe quedar identificable en logs (`variable faltante`, `rpc: <código>`, `respuesta inválida`).
- La pantalla sigue mostrando el mismo texto genérico al usuario, para no filtrar detalles internos.
- Todo cambio lleva un comentario que explique **qué fallaba y por qué esta es la solución**.
- No se marca como resuelto sin evidencia en `verify.md`.

## 5. Criterios de aceptación

1. **Dado** un socio activo con membresía al día, documento cargado y sin ingreso registrado hoy, **cuando** se envía su documento en `/ingreso`, **entonces** aparece `Hola, <nombre>. Bienvenido` con plan y próximo pago, y se crea una fila en `asistencias` con `origen='documento'`.
2. **Dado** un documento inválido, **cuando** se envía, **entonces** aparece `Escribe solo los números de tu documento.` y **no** se llama a Supabase.
3. **Dado** un error de RPC, **cuando** se produce, **entonces** el log identifica el código de error y la pantalla muestra `error_servidor` sin filtrar el error crudo.
4. **Dado** una respuesta con forma inválida, **cuando** llega, **entonces** `parseCheckInResult` la rechaza y el log dice `respuesta inválida`.
5. **Dado** un entorno sin `SUPABASE_SECRET_KEY`, **cuando** se envía un documento válido, **entonces** el log dice `configuración incompleta` y la pantalla muestra `error_servidor` (no una excepción sin control).
6. Los cuatro caminos anteriores están cubiertos por tests automatizados.
7. La prueba manual se puede repetir siguiendo `docs/runbook.md` §5 y registrando el resultado en `verify.md`.

## 6. Hipótesis y decisiones

| # | Hipótesis | Cómo se valida |
| --- | --- | --- |
| H1 | Falta `SUPABASE_SECRET_KEY` en el entorno de ejecución | Reproducido en local sin la variable; revisar Environment Variables en Production sigue pendiente |
| H2 | Las migraciones no están aplicadas en Supabase Cloud o falta el `grant` de `registrar_ingreso` a `service_role` | Consultar `pg_proc`/`information_schema.role_routine_grants` en cloud |
| H3 | URL o publishable key incorrectos en cloud | Comparar con Project Settings → API y con `supabase status` local |
| H4 | La respuesta de la RPC no coincide con `checkInResultSchema` | Loggear la forma saneada de la respuesta (sin documento) y validar con Zod en test |
| D1 | Mantener el mensaje genérico al usuario | Es información interna; no debe filtrarse |

## 7. Dependencias

- `src/features/attendance/server/actions.ts`
- `src/features/attendance/domain/check-in.ts`
- `src/shared/supabase/admin.ts`
- `src/features/members/domain/normalize.ts`
- `supabase/migrations/20261030120000_ingreso_por_documento.sql` (RPC y grants)
- Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`
- `docs/runbook.md` (prueba manual)

## 8. Plan de verificación

Ver `verify.md`. Resumen ejecutado: instalar entorno → reproducir en local → instrumentar → corregir → `npm test`/`typecheck`/`lint`/`build` → probar manualmente los pasos del runbook → llenar evidencia. Repetir en producción está pendiente de autorización.

## 9. Riesgos y rollback

- **Riesgo:** cambiar logging puede exponer datos si se loguea el payload completo. **Mitigación:** solo códigos y mensajes saneados; test que verifica que no aparece el documento.
- **Riesgo:** aplicar migraciones en cloud afecta datos reales. **Mitigación:** solo si falta la función/grant, y con migración aditiva.
- **Rollback:** revertir el commit de la rama y, si se creó una migración, restaurar grants previos. No hay borrado de datos.

## 10. Definición de terminado

Esta spec se cierra solo cuando `verify.md` tenga evidencia real y `closeout.md` marque los siete criterios.
