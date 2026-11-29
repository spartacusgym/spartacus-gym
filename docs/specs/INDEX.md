# Índice de specs

Tabla viva. Estado: `propuesta | aprobada | en_curso | validada | cerrada | bloqueada`.

| ID | Título | Módulo | Issue / fuente | Rama | Estado | Verificación |
| --- | --- | --- | --- | --- | --- | --- |
| [SPEC-001](SPEC-001-ingreso-documento/spec.md) | Corregir `error_servidor` en el kiosco `/ingreso` | `attendance` | [#1](https://github.com/spartacusgym/spartacus-gym/issues/1) | `Cgomez2107/fix-ingreso-documento` | `validada` en local | [verify.md](SPEC-001-ingreso-documento/verify.md) · [closeout.md](SPEC-001-ingreso-documento/closeout.md) — producción diferida |

SPEC-001 dejó de estar `en_curso`: los siete criterios están comprobados en local con evidencia real. No se marca `cerrada` ni se cierra el issue hasta repetir la prueba en producción, que el usuario pidió posponer.

## Backlog detectado en el recorrido (sin spec abierta todavía)

| Prioridad | Tema | Módulo |
| --- | --- | --- |
| Alta | Validar variables de Vercel, migraciones/grants en Supabase Cloud y repetir el kiosco en producción | `attendance`, deploy |
| Alta | Probar importador con la planilla real (~160 socios) | `member-import` |
| Alta | Completar contenido del sitio en Supabase Cloud y desplegar | `site` / deploy |
| ~~Alta~~ | ~~Tests de la Server Action del kiosco~~ — hechos en SPEC-001 (9 tests) | `attendance` |
| Media | Ampliar tests de Server Actions a membresías, pagos e importador | `memberships`, `members`, `member-import` |
| Media | E2E automatizado del kiosco con Playwright | `attendance` |
| ~~Media~~ | ~~Corregir documentación huellero → documento en `README.md` y `prd.md`~~ — hecho en esta rama | docs |
| Media | Normalizar `x-forwarded-for` en el borde para el rate limit | `attendance` |
| Media | Actualizar Next.js por el aviso de seguridad de `npm run build` | tooling / deploy |
| Baja | Recuperación de contraseña self-service | `auth` |
| Baja | Evitar que `npm run db:types` sobrescriba los tipos manuales | tooling |

Regla: antes de abrir una spec nueva, marcar aquí su ID y su rama. Al cerrarla, marcar `cerrada` y enlazar el `closeout.md`.
