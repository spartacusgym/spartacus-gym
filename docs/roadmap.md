# Roadmap — Spartacus Gym

Versión 1.1 · 28 de octubre de 2026 · Basado en el [PRD v1.3](prd.md)

## Criterios de orden

1. **Cargar la realidad primero:** login e importador van antes para que el gimnasio vea sus socios en la app desde el primer día.
2. **Cada fase termina en algo usable**, con un criterio de "listo" verificable.
3. **Reglas de negocio en `domain/` con pruebas** antes de conectarlas a pantallas.
4. **La asistencia no bloquea nada:** ninguna fase depende de una fuente de asistencia; hoy es el documento en `/ingreso` (PRD 4.1).

## Lineamientos visuales (todas las fases)

Los de la sección 2 del PRD: tema oscuro negro `#141414` / carbón `#222421`, amarillo Spartacus `#EFDB02` solo para la acción principal y el foco, negro sobre amarillo, títulos en Oswald mayúscula, textos en Inter, estados con color + texto, mobile-first. Los tokens viven una sola vez en `src/app/globals.css`.

Imagen principal del sitio (portada de M1): `public/brand/spartacus-landing.jpeg`.

## Fases

| Fase | Módulos | Estado | Listo cuando |
| --- | --- | --- | --- |
| 0. Marca y esqueleto | — | **Hecha** (falta revisión del dueño en su celular) | El look se revisa en el celular |
| 1. Acceso, socios e importador | M3, M4, M5 | **Construida** (falta cargar la planilla real) | Los ~160 socios cargados; recepción no puede importar ni ver usuarios |
| 2. MVP: sitio, planes, membresías y pagos | M1, M2, M6, M7, M8, M9, M10, M11 | **Construida** (falta probar con la planilla real y desplegar) | Un socio nuevo llega por la web, se registra, paga y recibe su bienvenida |
| 3. Mensajes automáticos y reportes | M12, M15 | Pendiente | Los recordatorios salen solos una semana sin duplicados |
| 4. Pasarela de pagos | M13 | Por definir | Un pago con link o QR queda registrado sin intervención |
| 5. Asistencia con huellero | M14 | **Opcional** (el ingreso por documento ya cubre la asistencia) | ≥ 90 % de ingresos de una semana llegan del huellero |
| 6. Piloto | — | Pendiente | Dos semanas sin planilla paralela |

## Fase 1 — detalle

- [x] Migración base: `perfiles`, `socios`, `medidas`, `planes`, `membresias`, `membresia_socios` (reemplazada en la fase 2), `importaciones`, `configuracion`, RLS por rol.
- [x] Login (`/ingresar`) y cierre de sesión; proxy que protege todas las rutas.
- [x] Listado de socios con búsqueda; alta y edición con validación (teléfono colombiano, RH).
- [x] Desactivar socio (solo administrador).
- [x] Importador: plantilla descargable, lectura en servidor, mapeo con sinónimos, vista previa, duplicados, Excel de errores, bitácora.
- [x] Usuarios internos: crear recepcionista/administrador, activar/desactivar, restablecer contraseña.
- [x] Inicio con conteo por estado y lista «Por cobrar» (se rehace en la fase 2 sobre `socios_estado`).
- [x] Prueba de punta a punta en local (login, importación `.xlsx`/`.xls`, duplicados, alta manual, usuarios, permisos).
- [ ] Probar con la planilla real del gimnasio y ajustar sinónimos.
- [ ] Crear el proyecto Supabase en la nube y desplegar en Vercel.

## Fase 2 — detalle

Cambios de modelo respecto a la fase 1: planes con frecuencia (todos los días / X por semana / horario) y visibilidad pública o especial; membresías con precio acordado y cancelación con fecha y motivo; pagos con periodo; tabla `sitio`; vista `socios_estado`. El importador se adapta (membresía activa + pago de migración en 0).

- [x] Migraciones: `planes`, `plan_horarios`, `sitio`, `membresias` (titular, acompañante, precio acordado, cancelación), `pagos`, `mensajes`, `plantillas_mensaje`, vista `socios_estado` y funciones `asignar_membresia`, `registrar_pago`, `cancelar_membresia`, `anular_pago`.
- [x] Reglas puras en `domain/` con pruebas: periodos de pago, validación de acompañante y cancelación, mensaje de bienvenida. El estado del socio se calcula solo en la vista `socios_estado` (una única fuente) y se verificó contra la base.
- [x] M6 Planes (`/panel/planes`) y M2 Sitio (`/panel/sitio`).
- [x] M7 Membresías, M8 Pagos y M9 Seguimiento del socio (`/panel/socios/[id]`).
- [x] M10 Bienvenida por `wa.me` (con plantilla editable en `/panel/sitio`) y M11 Inicio sobre `socios_estado`.
- [x] M1 Sitio público en `/` (portada con la imagen de marca) y panel en `/panel`.
- [x] Adaptar el importador (M5) al nuevo modelo: membresía activa con pago de migración (monto 0).
- [x] Cambio de precio de las membresías activas (solo administrador): «Cambiar precio» por socio y «Precio a socios» masivo por plan (`/panel/planes/[id]/precio`) con revisión previa, exclusiones y opción de actualizar el catálogo; historial de precios por membresía (`precios_membresia`) y cobro con el precio vigente al inicio del periodo.
- [x] Ingreso por documento (`/ingreso`, pública): el socio escribe su documento (campo enmascarado) y la base decide si entra (sin registro, sin membresía, pago pendiente, ya registrado hoy, límite de días por semana lunes–domingo) y registra el ingreso en `asistencias`. Incluye el documento en la ficha (obligatorio al crear), en la búsqueda, en el importador, el aviso «sin documento» en el inicio y el límite de intentos por cliente.
- [x] Asistencia visible para el personal: en la ficha, última visita con «hace N días», días de la semana (X de N en planes por días), ingresos del mes y total; en el listado, columna «Última visita», orden por visita y filtro «Sin venir hace 7+ días» (solo socios con membresía activa y ingresos registrados; sin datos no cuenta como inactivo); en el inicio, «Ingresos de hoy». Los conteos salen de la vista `asistencia_resumen` y comparten con `registrar_ingreso` la semana lunes–domingo en hora de Colombia (`inicio_semana_bogota()`).
- [x] Lista «Sin venir» (`/panel/inactivos`): socios con membresía y 7+ días sin ingresar (misma definición del filtro del listado), del que lleva más tiempo al que lleva menos, con estado de pago, «Último contacto» y botón de WhatsApp (`wa.me`) con la plantilla `reactivacion`, editable por el administrador en `/panel/sitio`. Cada envío queda en `mensajes`; con contacto en los últimos 7 días el botón pasa a «Reenviar» y el filtro «Sin contactar» lo oculta. Sin datos de asistencia no cuenta como inactivo. El inicio muestra cuántos socios están sin venir.
- [x] Recordatorios de pago por WhatsApp (`wa.me`): botón «Recordar pago» en la lista «Por cobrar» del inicio (por vencer, vencido y pendiente, del más vencido al más próximo) y en la ficha del socio. La plantilla se elige por estado (`recordatorio_por_vencer` o `recordatorio_vencido`, con `{nombre}`, `{plan}`, `{monto}` y `{fecha}`), ambas editables por el administrador en `/panel/sitio`. Cada envío queda en `mensajes`; con un recordatorio en los últimos 3 días el botón pasa a «Reenviar» y se muestra «Último recordatorio». Quien no autorizó WhatsApp lleva una insignia, pero el botón sigue disponible (mensaje manual uno a uno).
- [x] SPEC-001: `error_servidor` del kiosco diagnosticado y corregido en local; 248 tests, pantalla verificada y evidencia en `docs/specs/SPEC-001-ingreso-documento/`.
- [ ] Repetir SPEC-001 en producción (variables de Vercel, migraciones/grants y prueba del kiosco) antes de cerrar el issue #1 — diferido por el usuario.
- [ ] Probar la fase 2 con la planilla real, completar el contenido del sitio en la nube y desplegar.
