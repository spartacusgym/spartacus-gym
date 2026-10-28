# PRD MVP – Spartacus Gym · App web de gestión

Versión 1.1 · 27 de octubre de 2026 · Basado en el PRD v1.0 de @SEBASTIAN (27 oct 2026)

**Cambios frente a v1.0**

- El producto se llama **Spartacus Gym** y adopta la identidad visual del logo: amarillo y negro (sección 2).
- El **inicio de sesión** se detalla como módulo propio: correo y contraseña, roles, recuperación y sin registro público (sección 6).
- Se agrega el **importador de socios desde Excel** (`.xlsx` y `.xls`, también `.csv`) como requerimiento P0 de la fase 1, porque es la vía para cargar los ~160 socios actuales (sección 7).
- El modelo de datos agrega `perfiles` (sobre Supabase Auth), `importaciones` y los campos de autorización de datos del socio (sección 9).
- El stack queda alineado con los otros proyectos del desarrollador: Next.js 16, Supabase, shadcn/ui y Vercel (sección 12).
- El roadmap se reorganiza por fases ejecutables, cada una con criterio de "listo" (sección 14).

## 1. Resumen y contexto

Spartacus Gym es una app web para administrar los ~160 socios del gimnasio: saber quién vence, quién dejó de asistir y contactarlo por WhatsApp de forma automática, con asistencia registrada por huellero.

**Problema.** Hoy el control de vencimientos y asistencia no está centralizado, por lo que se pierden pagos a tiempo y no se detecta a quienes están por abandonar el gimnasio. Los datos de los socios viven en planillas de Excel y cuadernos.

**Usuarios.**

- **Administrador (dueño):** ve todo, configura planes, mensajes y usuarios, importa socios y ve reportes.
- **Recepcionista:** registra socios y pagos, marca asistencia manual y consulta estados. Sin acceso a configuración, usuarios ni importación.
- **Socio:** no usa la app en el MVP; solo recibe mensajes y marca con su huella.

**Supuestos.** Un solo gimnasio (una sede), un solo huellero, ~160 socios activos con crecimiento moderado, uso principal desde el computador o el celular de recepción.

## 2. Identidad visual Spartacus

La app debe sentirse como Spartacus: fuerte, de alto contraste y con el amarillo como color de acción. Los colores salen del logo oficial (muestreados del archivo entregado).

| Token | Color | Uso |
| --- | --- | --- |
| Amarillo Spartacus | `#EFDB02` | Botones principales, foco, ítem activo del menú, cifras destacadas, logo |
| Amarillo hover | `#D9C700` | Estado hover/pulsado del amarillo |
| Negro Spartacus | `#141414` | Fondo general de la app |
| Carbón | `#222421` | Fondo de tarjetas, barra lateral y fondo del logo original |
| Carbón claro | `#2E302C` | Bordes, separadores, filas alternas |
| Texto principal | `#F5F5F0` | Texto sobre fondos oscuros |
| Texto secundario | `#A3A39A` | Etiquetas, ayudas, metadatos |
| Texto sobre amarillo | `#141414` | Siempre negro sobre amarillo, nunca blanco |

**Reglas**

- **Tema oscuro por defecto** (negro + amarillo), coherente con el logo. No hay selector de tema en el MVP.
- **El amarillo es escaso:** solo para la acción principal de cada pantalla, el foco y lo que exige atención. No se usa como fondo de grandes superficies.
- **Estados con significado fijo**, siempre con texto o ícono además del color: *Activo* = verde (`#22C55E`), *Por vencer* = amarillo Spartacus, *Vencido* = rojo (`#EF4444`), *Inactivo/sin asistir* = naranja (`#F97316`).
- **Contraste AA mínimo** (4,5:1). Amarillo sobre negro ≈ 13:1 y negro sobre amarillo cumplen; no usar texto gris oscuro sobre carbón.
- **Tipografía:** títulos en una condensada y angular que recuerde el logotipo (Oswald, en mayúsculas, con tracking amplio); textos en Inter. Cifras tabulares en tablas y valores en pesos.
- **Logo:** versión amarilla con fondo transparente (`public/brand/spartacus-logo.png`) centrada en el login y en tamaño pequeño en la barra lateral; el original con fondo negro se conserva para documentos. El ícono de la app (favicon y acceso directo en el celular) es el casco sobre negro.
- **Mobile-first:** recepción registra desde el celular; botones de al menos 44 px y tablas que se convierten en tarjetas bajo 640 px.

## 3. Objetivos y métricas de éxito

El MVP tiene éxito si el dueño deja de revisar cuadernos o planillas y los mensajes salen solos.

| Objetivo | Métrica | Meta a 60 días |
| --- | --- | --- |
| Reducir socios vencidos sin renovar | % de socios que renuevan dentro de 5 días del vencimiento | +15 puntos vs. línea base |
| Recuperar socios inactivos | % de socios con alerta de 3+ días que vuelven en 7 días | ≥ 30 % |
| Centralizar datos | % de los ~160 socios cargados con los 6 datos clave | 100 % |
| Carga inicial rápida | Tiempo para cargar la base actual de socios | < 1 hora, vía importador |
| Automatizar asistencia | % de ingresos registrados por huellero | ≥ 90 % |
| Ahorrar tiempo | Minutos diarios en control manual | < 10 min |

La línea base de renovación se mide el primer mes antes de activar los recordatorios.

## 4. Alcance del MVP

El MVP cubre el ciclo completo: cargar o registrar socio, cobrar plan, marcar asistencia, avisar. Todo lo demás queda para después.

**Dentro del MVP**

- Login con correo y contraseña y roles (administrador y recepcionista).
- Gestión de usuarios internos por el administrador (crear, desactivar, restablecer contraseña).
- Importador de socios desde Excel (`.xlsx`, `.xls`) y `.csv`, con plantilla descargable, vista previa y validación por fila.
- CRUD de socios con nombre, teléfono, RH, EPS, edad y peso.
- Catálogo de planes y asignación al socio (membresías).
- Fecha de vencimiento calculada y estado (activo, por vencer, vencido).
- Registro de pagos manual (efectivo, transferencia).
- Asistencia desde el huellero y registro manual de respaldo.
- Días sin asistir calculados por socio.
- Mensajes automáticos por WhatsApp: bienvenida, motivación, por vencer y vencido.
- Dashboard con vencimientos próximos, inactivos y socios activos.
- Historial de mensajes enviados.

**Fuera del MVP (v2)**

- App o portal para el socio.
- Pagos en línea.
- Rutinas, medición de progreso, contabilidad e inventario.
- Varias sedes, facturación electrónica.
- Inicio de sesión con Google o enlaces mágicos.

## 5. Planes y reglas de negocio

Hay 5 planes con precio fijo en COP; el sistema los guarda como catálogo editable, no escritos en el código.

| Plan | Precio (COP) | Duración | Cupo de personas | Límite de asistencia |
| --- | --- | --- | --- | --- |
| Plan Full | 90.000 | 30 días | 1 | Sin límite |
| Plan 3 veces por semana | 75.000 | 30 días | 1 | 3 ingresos por semana |
| Entrenamiento personalizado | 350.000 | 30 días (supuesto) | 1 | Según acuerdo |
| Convenio Gran Caldas | 80.000 | 30 días (supuesto) | 1 | Sin límite (supuesto) |
| Plan Pareja | 150.000 | 30 días (supuesto) | 2 | Sin límite (supuesto) |

**Reglas de negocio**

1. **Vencimiento** = fecha de inicio + duración del plan. Al renovar antes de vencer, la nueva membresía empieza el día siguiente al vencimiento; si ya venció, empieza el día del pago.
2. **Estados:** *Activo* (vence en más de 3 días), *Por vencer* (vence en 0 a 3 días, configurable), *Vencido* (fecha pasada), *Sin plan* (nunca ha tenido membresía).
3. **Días sin asistir** = hoy menos la fecha de la última asistencia. Se cuenta solo en socios activos o por vencer.
4. **Alerta de inactividad:** 3 o más días sin asistir; se envía una sola vez por racha de inactividad.
5. **Plan Pareja:** una membresía vinculada a dos socios; cada uno marca con su huella y el vencimiento es compartido.
6. **Plan 3 veces por semana:** el sistema avisa a recepción cuando el socio supera 3 ingresos en la semana (no bloquea el acceso en el MVP).
7. **Convenio Gran Caldas:** se marca el socio como convenio; el precio se toma del catálogo.
8. **Membresías migradas:** las que entran por el importador con plan y fechas se guardan con origen `importacion` y sin pago asociado; no cuentan como ingreso del mes.

## 6. Inicio de sesión y roles

El login es la puerta de toda la app: no hay ninguna pantalla interna accesible sin sesión.

**Comportamiento**

- Pantalla de login con el logo Spartacus centrado sobre negro, campos de correo y contraseña y botón amarillo «Ingresar».
- **Sin registro público.** Las cuentas las crea el administrador desde «Usuarios»; el primer administrador se crea con un script de arranque.
- Contraseña de mínimo 8 caracteres; se guarda con hash (Supabase Auth). Mensaje de error genérico («Correo o contraseña incorrectos») para no revelar si el correo existe.
- Límite de intentos por IP y por correo (el de Supabase Auth); tras varios fallos, espera antes de reintentar.
- **Recuperación:** el administrador restablece la contraseña de un recepcionista desde «Usuarios»; el administrador recupera la suya por correo.
- Sesión persistente en el dispositivo de recepción, renovada automáticamente; botón «Salir» visible en el menú.
- Un usuario desactivado no puede ingresar aunque conserve la contraseña.

**Permisos por rol**

| Acción | Administrador | Recepcionista |
| --- | --- | --- |
| Ver dashboard y socios | Sí | Sí |
| Crear y editar socios | Sí | Sí |
| Desactivar socios | Sí | No |
| Registrar pagos y asistencia manual | Sí | Sí |
| Importar socios desde Excel | Sí | No |
| Editar planes, plantillas y umbrales | Sí | No |
| Gestionar usuarios | Sí | No |
| Exportar listados | Sí | No |

Los permisos se aplican tres veces: en el menú (lo que se ve), en las acciones del servidor y en la base de datos con RLS (lo que se puede hacer de verdad).

## 7. Importador de socios desde Excel

La base actual está en planillas; el importador permite cargar los ~160 socios en minutos en lugar de digitarlos uno a uno, y sirve después para cargas masivas puntuales (por ejemplo, un convenio).

**Formatos y límites.** `.xlsx`, `.xls` (Excel 97-2003) y `.csv`. Máximo 5 MB y 2.000 filas por archivo. Se lee la primera hoja (o la que el usuario elija) y la primera fila como encabezados.

**Plantilla descargable** (`plantilla-socios-spartacus.xlsx`) con una hoja de instrucciones y estas columnas:

| Columna | Obligatoria | Formato aceptado |
| --- | --- | --- |
| nombre | Sí | Texto |
| telefono | Sí | 10 dígitos colombianos; acepta `+57`, espacios y guiones |
| rh | No | A+, A-, B+, B-, AB+, AB-, O+, O-; acepta «O positivo», «0+», «o+» |
| eps | No | Texto |
| edad | No | Número entero entre 10 y 100 |
| peso_kg | No | Número; acepta coma decimal |
| plan | No | Nombre del plan del catálogo (sin distinguir mayúsculas ni tildes) |
| fecha_inicio | No | Fecha de Excel o `dd/mm/aaaa` |
| fecha_vencimiento | No | Igual que fecha_inicio; si falta, se calcula con la duración del plan |
| id_huella | No | Número o texto del huellero |
| convenio | No | sí/no |
| autoriza_datos | No | sí/no — autorización de datos sensibles (Ley 1581) |
| autoriza_whatsapp | No | sí/no |
| notas | No | Texto |

**Flujo (4 pasos)**

1. **Subir archivo:** arrastrar o elegir; se valida tipo y tamaño antes de leer.
2. **Mapear columnas:** el sistema reconoce los encabezados de la plantilla y sinónimos comunes («Nombre completo», «Celular», «Tipo de sangre», «Peso»). El usuario corrige lo que no se reconoció y puede ignorar columnas.
3. **Vista previa y validación:** tabla con cada fila marcada como *Lista*, *Con advertencias* (dato opcional inválido que se omitirá) o *Con errores* (no se importará, con el motivo). Contadores arriba y filtro por estado.
4. **Confirmar:** el usuario elige qué hacer con los duplicados y confirma; al terminar ve el resumen (creados, actualizados, omitidos, con error) y puede descargar un Excel con las filas rechazadas y su motivo para corregirlas y reimportar.

**Reglas**

- **Duplicados por teléfono** (dentro del archivo y contra la base): el usuario elige *omitir* (por defecto) o *actualizar los datos vacíos* del socio existente. Nunca se sobrescribe un dato con un vacío.
- El teléfono se normaliza a `+57XXXXXXXXXX`; si no tiene 10 dígitos, la fila tiene error.
- El peso importado crea un registro en `medidas` con la fecha de la importación.
- Si la fila trae plan y fecha, se crea la membresía con origen `importacion` (regla 8). Plan no encontrado = advertencia: el socio se crea sin membresía.
- La importación es **todo o nada por lote**: si falla la escritura, no queda una carga a medias.
- Los mensajes automáticos **no** se disparan por socios importados (no se envía bienvenida a 160 personas el primer día).
- Cada importación queda en `importaciones` con quién la hizo, archivo, fecha y conteos.
- El archivo se procesa en el servidor y no se guarda; solo quedan los datos importados y el resumen.

**HU-07 · Importar socios.** Como administrador quiero subir el Excel con los socios actuales para no digitarlos uno a uno.

- Puedo descargar la plantilla desde la pantalla de importación.
- Veo cuántas filas se importarán y por qué se rechaza cada una antes de confirmar.
- Una fila con teléfono existente no crea un socio duplicado.
- Al terminar, los socios aparecen en el listado con su estado calculado.

## 8. Requerimientos funcionales

Prioridad: **P0** = indispensable para lanzar, **P1** = deseable en el MVP.

| ID | Requerimiento | Prioridad | Fase |
| --- | --- | --- | --- |
| RF-01 | Inicio de sesión con roles administrador y recepcionista | P0 | 1 |
| RF-02 | Crear, editar, buscar y desactivar socios | P0 | 1 |
| RF-13 | Importar socios desde Excel (`.xlsx`, `.xls`) y CSV con plantilla y vista previa | P0 | 1 |
| RF-14 | Gestión de usuarios internos (crear, desactivar, restablecer contraseña) | P0 | 1 |
| RF-03 | Catálogo de planes editable | P0 | 2 |
| RF-04 | Asignar plan y registrar pago | P0 | 2 |
| RF-05 | Calcular vencimiento y estado del socio | P0 | 2 |
| RF-10 | Dashboard de vencimientos e inactivos | P0 | 2 |
| RF-06 | Registrar asistencia por huellero | P0 | 3 |
| RF-07 | Registrar asistencia manual (respaldo) | P0 | 3 |
| RF-08 | Calcular días sin asistir | P0 | 3 |
| RF-09 | Mensajes automáticos por WhatsApp (4 tipos) | P0 | 4 |
| RF-11 | Historial de mensajes y de pagos por socio | P1 | 4 |
| RF-12 | Exportar listado a Excel/CSV | P1 | 4 |

### Historias de usuario y criterios de aceptación

**HU-00 · Ingresar.** Como recepcionista quiero ingresar con mi correo y contraseña para usar la app desde el computador de recepción.

- Sin sesión, cualquier ruta interna lleva al login.
- Con credenciales incorrectas veo un mensaje genérico y sigo en el login.
- Un recepcionista no ve en el menú ni puede abrir por URL las pantallas de configuración, usuarios o importación.

**HU-01 · Registrar socio.** Como recepcionista quiero registrar un socio con nombre, teléfono, RH, EPS, edad y peso para tener su ficha completa.

- Nombre y teléfono son obligatorios; el teléfono se valida con formato colombiano (10 dígitos).
- RH se elige de una lista (A+, A-, B+, B-, AB+, AB-, O+, O-).
- No permite crear dos socios con el mismo teléfono.
- El peso se guarda con fecha para ver su historial.
- Se registra si el socio autorizó el tratamiento de datos sensibles y el envío por WhatsApp.

**HU-02 · Asignar plan y registrar pago.** Como recepcionista quiero asignar un plan y registrar el pago para que el sistema calcule el vencimiento.

- Al elegir plan, el precio y la duración se cargan automáticamente.
- Se puede registrar el método de pago (efectivo, transferencia).
- Tras guardar, el socio aparece como activo con su nueva fecha de vencimiento.

**HU-03 · Ver vencimientos.** Como administrador quiero ver quién vence en los próximos 3 días y quién ya venció para cobrar a tiempo.

- El dashboard lista socios por vencer y vencidos, ordenados por fecha.
- Cada fila muestra nombre, plan, teléfono, fecha de vencimiento y días de atraso.
- Se puede filtrar por plan y por estado.

**HU-04 · Detectar inactivos.** Como administrador quiero ver los socios con 3 o más días sin asistir para motivarlos a volver.

- La lista muestra los días sin asistir de cada socio activo.
- El umbral de 3 días es configurable.
- Un socio que vuelve a marcar sale de la lista el mismo día.

**HU-05 · Marcar asistencia.** Como socio quiero marcar con mi huella al entrar para que mi asistencia quede registrada.

- Si la membresía está vencida, el sistema muestra aviso a recepción pero registra el ingreso.
- Si el huellero falla, recepción puede registrar la asistencia manual con su motivo.
- No se duplican ingresos del mismo socio en menos de 5 minutos.

**HU-06 · Enviar mensajes automáticos.** Como administrador quiero que el sistema envíe mensajes solos para no escribirlos uno a uno.

- Cada tipo de mensaje se envía máximo una vez por evento (ver sección 11).
- Si el envío falla, se reintenta y queda marcado con su error.
- El administrador puede editar el texto de cada plantilla y activarla o desactivarla.

**HU-07 · Importar socios.** Ver sección 7.

## 9. Modelo de datos

Son 12 tablas principales; el estado y los días sin asistir se calculan, no se guardan, para evitar datos desactualizados. Todas tienen RLS.

| Tabla | Campos clave | Notas |
| --- | --- | --- |
| perfiles | id (= auth.users.id), nombre, rol, activo | Rol `admin` o `recepcion`. Credenciales en Supabase Auth. Reemplaza a `usuarios` de v1.0. |
| socios | id, nombre, telefono, rh, eps, edad, convenio, id\_huella, activo, autoriza\_datos, autoriza\_datos\_fecha, autoriza\_whatsapp, notas, origen, creado\_por, fecha\_registro | Teléfono único en formato `+57`. `origen` = manual o importacion. |
| medidas | id, socio\_id, peso\_kg, fecha | Historial de peso; el dato actual es el último registro. |
| planes | id, nombre, precio, duracion\_dias, cupo\_personas, max\_ingresos\_semana, activo | Los 5 planes se cargan como datos iniciales. |
| membresias | id, plan\_id, fecha\_inicio, fecha\_vencimiento, estado\_pago, origen | Una membresía puede tener 1 o 2 socios (plan pareja). |
| membresia\_socios | membresia\_id, socio\_id | Tabla de enlace para el plan pareja. |
| pagos | id, membresia\_id, monto, metodo, fecha, registrado\_por | Base para reportes de ingresos. |
| asistencias | id, socio\_id, fecha\_hora, origen (huella/manual), motivo, dispositivo\_id | Índice por socio y fecha. |
| plantillas\_mensaje | id, tipo, texto, activa | Variables: {nombre}, {fecha\_vencimiento}, {plan}, {dias}. |
| mensajes\_enviados | id, socio\_id, tipo, estado, fecha\_envio, error | Evita duplicados y permite auditoría. |
| importaciones | id, archivo, filas\_total, creados, actualizados, omitidos, con\_error, realizado\_por, fecha | Bitácora del importador. |
| configuracion | clave, valor | Umbrales: días para «por vencer», días de inactividad. |

**Campos calculados:** `dias_sin_asistir` = hoy − max(asistencias.fecha\_hora); `estado` = según fecha\_vencimiento de la membresía vigente (ver sección 5). Se exponen en una vista `socios_estado`.

## 10. Integración con huellero

La decisión técnica que más afecta el MVP es la marca y modelo del huellero, porque define cómo llegan las asistencias a la app. Hay tres caminos:

| Opción | Cómo funciona | Ventaja | Riesgo |
| --- | --- | --- | --- |
| A. Huellero con API o SDK (p. ej. ZKTeco con ADMS/push) | El equipo envía cada marcación por internet a nuestro servidor | Tiempo real, sin PC intermedio | Depende del modelo y firmware |
| B. Software del fabricante + puente local | Un programa en el PC de recepción lee la base del huellero y la sube a la nube cada 1 a 5 minutos | Funciona con casi cualquier marca | Si el PC se apaga, se retrasa la sincronización |
| C. Importación manual de archivo | Recepción sube el Excel/CSV exportado del huellero (reutiliza el motor del importador) | Cero integración, sirve de respaldo | Datos con retraso, trabajo manual |

**Recomendación:** definir la opción A si el equipo la soporta; si no, B. Mantener C como respaldo en ambos casos.

**Reglas de integración**

- El huellero guarda el `id_huella` de cada socio; la app lo vincula al socio al registrarlo o importarlo.
- Cada marcación crea una fila en `asistencias` con origen `huella`; las repetidas en menos de 5 minutos se ignoran.
- Las huellas se enrolan en el equipo; la app **no almacena** imágenes ni plantillas biométricas, solo el identificador.
- Si llega una marcación de un `id_huella` desconocido, queda en una lista de pendientes por vincular.

## 11. Mensajería automática

Hay 4 mensajes automáticos por WhatsApp, evaluados por una tarea programada que corre todos los días a las 8:00 a. m. (hora Colombia) y, para la bienvenida, al crear la membresía de un socio nuevo registrado a mano.

| Mensaje | Se dispara cuando | Frecuencia máxima |
| --- | --- | --- |
| Bienvenida | Se crea la membresía de un socio nuevo (no aplica a importados) | 1 vez por socio |
| Motivación | Socio activo con 3 o más días sin asistir | 1 vez por racha de inactividad |
| Por vencer | Faltan 3 días para el vencimiento (y 1 día antes, opcional) | Máximo 2 por membresía |
| Vencido | Vence hoy y recordatorio a los 3 días de vencido | Máximo 2 por membresía |

**Plantillas iniciales** (editables por el administrador):

- **Bienvenida:** «¡Hola {nombre}! Bienvenido(a) a Spartacus Gym. Tu plan {plan} está activo hasta el {fecha\_vencimiento}. ¡Nos vemos entrenando, guerrero(a)!»
- **Motivación:** «Hola {nombre}, hace {dias} días no te vemos en Spartacus. ¡Te esperamos, retomar es más fácil de lo que crees!»
- **Por vencer:** «Hola {nombre}, tu plan {plan} vence el {fecha\_vencimiento}. Renueva en Spartacus Gym para no perder tu ritmo.»
- **Vencido:** «Hola {nombre}, tu plan venció el {fecha\_vencimiento}. Acércate a recepción de Spartacus Gym y renuévalo para seguir entrenando.»

**Reglas de envío**

- No se envía a socios sin teléfono válido, a socios inactivos ni a quienes no autorizaron WhatsApp.
- Un socio no recibe más de 1 mensaje por día; el de vencimiento tiene prioridad sobre el de motivación.
- Cada envío queda en `mensajes_enviados` con su estado (enviado, fallido, reintentando).

**Canal.** WhatsApp Business API mediante un proveedor (p. ej. Twilio, 360dialog, WATI). Los mensajes iniciados por el negocio requieren plantillas aprobadas por Meta, con costo por conversación; se debe revisar la tarifa vigente antes de decidir. Como alternativa de menor costo para el MVP, se genera un enlace `wa.me` por socio para que recepción envíe con un clic, sin automatización total.

## 12. Arquitectura y stack técnico

Arquitectura simple y administrada, para que un solo desarrollador la mantenga sin servidores propios. Se usa el mismo stack de los otros proyectos del desarrollador para reutilizar patrones.

| Capa | Decisión |
| --- | --- |
| Frontend | Next.js 16 (App Router, Server Components y Server Actions), Tailwind 4 y shadcn/ui, responsive |
| Backend | Server Actions de Next.js; rutas API solo para el huellero y el cron |
| Base de datos | PostgreSQL en Supabase, con RLS en todas las tablas y migraciones versionadas |
| Autenticación | Supabase Auth (correo y contraseña) + tabla `perfiles` con el rol |
| Lectura de Excel | SheetJS (`xlsx`) en el servidor para `.xlsx`, `.xls` y `.csv`; genera también la plantilla y el Excel de errores |
| Validación | Zod, compartida entre formularios e importador |
| Tareas programadas | Vercel Cron (o `pg_cron`) para la evaluación diaria de mensajes |
| Mensajería | Proveedor oficial de WhatsApp Business API; enlaces `wa.me` como respaldo |
| Pruebas | Vitest para reglas de negocio y normalización del importador |
| Hosting | Vercel + Supabase, región más cercana a Colombia |

**Estructura del código:** por funcionalidad (`src/features/<módulo>/{domain,server,components}`), con la lógica de negocio pura en `domain` y probada con Vitest.

## 13. Requisitos no funcionales y privacidad

La app guarda datos de salud (RH, EPS, peso) y apoya un sistema biométrico, por lo que el cumplimiento de la ley colombiana de protección de datos es un requisito del MVP, no un extra. Esto no es asesoría legal; conviene validarlo con un abogado.

**Privacidad (Ley 1581 de 2012 y decretos reglamentarios)**

- Los datos de salud y biométricos son **datos sensibles**: requieren autorización expresa e informada del socio, y el gimnasio no puede condicionar el servicio a entregarlos si no son necesarios.
- Registrar en la app si el socio autorizó y cuándo (campos `autoriza_datos` y `autoriza_datos_fecha`), con el formato firmado en recepción.
- Contar con una política de tratamiento de datos publicada y un canal para consultas y reclamos.
- Guardar solo el identificador de huella en la app (ver sección 10); el equipo del huellero custodia la plantilla biométrica.
- Incluir en la autorización el envío de mensajes por WhatsApp y permitir al socio pedir que no se le escriba.
- Los archivos importados no se almacenan (sección 7).
- Verificar si el gimnasio debe inscribir su base de datos en el Registro Nacional de Bases de Datos de la SIC.

**Requisitos no funcionales**

| Área | Requisito |
| --- | --- |
| Seguridad | HTTPS, contraseñas con hash (Supabase Auth), RLS, roles con permisos mínimos, bitácora de quién cambió qué |
| Disponibilidad | 99 % mensual en horario del gimnasio; el ingreso manual sirve de respaldo |
| Rendimiento | Listados y dashboard en menos de 2 segundos con 500 socios; importar 500 filas en menos de 15 segundos |
| Respaldo | Copia diaria automática de la base de datos, con restauración probada |
| Usabilidad | Uso desde celular; registrar un socio y su pago en menos de 2 minutos |
| Zona horaria | Todo en hora de Colombia (UTC-5) |
| Escalabilidad | Cómodo hasta ~500 socios; sin cambios de arquitectura |
| Marca | Toda pantalla respeta los tokens de la sección 2 |

## 14. Roadmap, riesgos y preguntas abiertas

El MVP se construye por fases; cada fase termina en algo usable en recepción. El detalle de ejecución está en [roadmap.md](roadmap.md).

| Fase | Contenido | Listo cuando |
| --- | --- | --- |
| 0. Definición y marca | Confirmar huellero, proveedor de WhatsApp y reglas de planes; proyecto creado con tokens Spartacus | El dueño aprueba el look amarillo/negro en el celular |
| 1. Acceso y socios | Login con roles, usuarios internos, CRUD de socios e importador Excel | Los ~160 socios están cargados desde Excel y un recepcionista no puede importar |
| 2. Planes, pagos y vencimientos | Catálogo de planes, membresías, pagos, estados y dashboard | Recepción cobra y renueva desde la app y el dashboard muestra vencimientos reales |
| 3. Asistencia | Integración con huellero, asistencia manual y días sin asistir | ≥ 90 % de los ingresos de una semana llegan del huellero |
| 4. Mensajería | Plantillas, tarea diaria, envío por WhatsApp, historial y exportación | Los 4 mensajes salen solos durante una semana sin duplicados |
| 5. Piloto | Uso real en recepción, ajustes y capacitación | Dos semanas sin cuaderno ni planilla paralela |

**Riesgos principales**

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| El huellero no tiene API ni exportación usable | Alto | Confirmar modelo en la fase 0; plan B con puente local o importación de archivo |
| Aprobación de plantillas de WhatsApp tarda o se rechaza | Medio | Iniciar el trámite en la fase 0; mientras tanto usar enlaces `wa.me` |
| Planillas actuales desordenadas (encabezados distintos, teléfonos mal escritos) | Medio | Mapeo de columnas con sinónimos, normalización y Excel de errores para corregir y reimportar |
| Incumplimiento de la ley de datos | Alto | Formato de autorización y política de datos antes del piloto |
| Mensajes percibidos como spam | Medio | Límite de 1 mensaje al día por socio, sin bienvenida a importados y opción de no recibir |

**Preguntas abiertas**

- ¿Qué marca y modelo es el huellero y ya tiene software instalado?
- ¿Los planes de 30 días corren desde el pago o desde la primera asistencia?
- ¿El plan Pareja y el convenio Gran Caldas duran 30 días y tienen ingreso ilimitado?
- ¿El entrenamiento personalizado requiere control de sesiones con un entrenador?
- ¿Se permite ingresar con membresía vencida, o se debe bloquear?
- ¿Hay una línea de WhatsApp Business ya creada para el gimnasio?
- ¿Cuánto puede pagar al mes por hosting y mensajería?
- ¿Cómo es hoy la planilla de socios (columnas, una hoja o varias)? Con una muestra se ajustan los sinónimos del importador.
