# Roadmap — Spartacus Gym hasta el MVP

Versión 1.0 · 27 de octubre de 2026 · Basado en [PRD v1.1](prd.md)

## Criterios de orden

1. **Primero cargar la realidad:** login e importador van en la fase 1 para que el gimnasio vea sus propios socios en la app desde el primer día.
2. **Cada fase termina en algo usable en recepción**, con un criterio de "listo" verificable.
3. **Reglas de negocio en `domain/` con pruebas** antes de conectarlas a pantallas.

## Lineamientos visuales (todas las fases)

Los de la sección 2 del PRD: tema oscuro negro `#141414` / carbón `#222421`, amarillo Spartacus `#EFDB02` solo para la acción principal y el foco, negro sobre amarillo, títulos en Oswald mayúscula, textos en Inter, estados con color + texto, mobile-first. Los tokens viven una sola vez en `src/app/globals.css`.

## Fases

| Fase | Entrega | Estado | Listo cuando |
| --- | --- | --- | --- |
| 0. Esqueleto y marca | Next.js 16 + Tailwind 4 + shadcn/ui, tokens Spartacus, logo e ícono, layout con barra lateral y navegación inferior en celular | **Hecha** (falta revisión del dueño en su celular) | El look se revisa en el celular |
| 1. Acceso y socios | Supabase (esquema base + RLS), login con roles, usuarios internos, listado/alta/edición/desactivación de socios, importador `.xlsx`/`.xls`/`.csv` con plantilla, mapeo, vista previa, duplicados y Excel de errores | **Construida** (falta cargar la planilla real) | Los ~160 socios cargados desde Excel; un recepcionista no puede importar ni ver usuarios |
| 2. Planes, pagos y vencimientos | Catálogo de planes editable, asignar plan, pagos, renovación, estados, vista `socios_estado`, dashboard de vencimientos | Pendiente | Recepción cobra y renueva desde la app |
| 3. Asistencia | Endpoint del huellero (o puente), asistencia manual con motivo, antirrebote de 5 min, días sin asistir, pendientes por vincular | Pendiente | ≥ 90 % de ingresos de una semana llegan del huellero |
| 4. Mensajería | Plantillas editables, cron diario 8:00 a. m., proveedor WhatsApp o `wa.me`, historial, exportación | Pendiente | Los 4 mensajes salen solos una semana sin duplicados |
| 5. Piloto | Uso real, ajustes y capacitación | Pendiente | Dos semanas sin planilla paralela |

## Fase 1 — detalle

- [x] Migración base: `perfiles`, `socios`, `medidas`, `planes` (con los 5 planes), `membresias`, `membresia_socios`, `importaciones`, `configuracion`, RLS por rol.
- [x] Login (`/ingresar`) y cierre de sesión; proxy que protege todas las rutas.
- [x] Listado de socios con búsqueda; alta y edición con validación (teléfono colombiano, RH).
- [x] Desactivar socio (solo administrador).
- [x] Importador: plantilla descargable, lectura en servidor, mapeo con sinónimos, vista previa, duplicados, Excel de errores, bitácora.
- [x] Usuarios internos: crear recepcionista/administrador, activar/desactivar (también bloquea en Auth), restablecer contraseña.
- [x] Inicio con conteo por estado y lista «Por cobrar» (adelanto de la fase 2, con datos importados).
- [x] Prueba de punta a punta: login, importación `.xlsx` y `.xls`, duplicados, alta manual, usuarios y permisos de recepción.
- [ ] Probar con la planilla real del gimnasio y ajustar sinónimos.
- [ ] Crear el proyecto Supabase en la nube y desplegar en Vercel.
