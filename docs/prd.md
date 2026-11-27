# PRD – Spartacus Gym · Sitio web y panel de gestión

Versión 1.3 · 28 de octubre de 2026 · Reemplaza la v1.2

> **Actualización de estado (26 de noviembre de 2026).** El huellero no llegó a implementarse: la asistencia se registra con documento en `/ingreso` y la columna `socios.id_huella` fue eliminada en la migración `20261102140000_quitar_id_huella.sql`. Las menciones a M14/huella en este documento son diseño diferido, **no código existente**. La fuente de asistencia hoy es `asistencias.origen='documento'`.

**Cambios frente a v1.2**

- **La asistencia no bloquea nada.** Toda la app (web, planes, socios, membresías, pagos, bienvenida y recordatorios de pago) funciona sin datos de asistencia. Hoy la fuente es el documento en `/ingreso`; solo los mensajes de «hace días no vienes» dependen de ella (sección 4.1).
- **Cada plan define su frecuencia:** todos los días, X días por semana o en un horario especial (días y franjas de horas). Se muestra en la web y en el panel (M6).

**Cambios de v1.2 frente a v1.1**

- El producto tiene **dos superficies**: un **sitio web público** (single page: planes, sobre el gimnasio y contacto directo por WhatsApp) y el **panel interno** que ya existe.
- Se separan **planes** (el catálogo) y **membresías** (un plan asignado a un socio). Un socio tiene una sola membresía activa a la vez y un historial de membresías; puede **cancelar** y su fecha de cancelación queda registrada.
- Hay **planes especiales** que se asignan en el panel pero no se muestran en la web.
- Los **pagos** se registran a mano en el MVP y cubren periodos mensuales; la integración con una pasarela (Bold, Wompi, QR o Bre-B) queda **por definir** en una fase propia.
- El **mensaje de bienvenida** se envía en el MVP con un clic por WhatsApp (enlace `wa.me`), sin proveedor de API.
- La **integración con el huellero** pasa a una fase posterior.
- El documento se **desglosa por módulos** (sección 4), cada uno con alcance, reglas y fase.

## 1. Resumen y contexto

Spartacus Gym necesita dos cosas: que la gente de la ciudad encuentre el gimnasio, vea los planes y escriba por WhatsApp para inscribirse; y que el equipo lleve en un solo lugar quiénes son sus ~160 socios, qué membresía tiene cada uno, quién está al día con el pago y quién dejó de venir.

**Problema.** Hoy los planes se explican uno a uno por chat, el control de pagos vive en cuadernos y planillas, y no hay un registro de quién canceló ni cuándo, así que no se sabe con certeza qué fechas de pago mensuales siguen vigentes.

**Usuarios**

| Usuario | Superficie | Qué hace |
| --- | --- | --- |
| Visitante (futuro socio) | Sitio web | Ve planes, conoce el gimnasio y escribe por WhatsApp |
| Administrador (dueño) | Panel | Todo: planes, contenido del sitio, usuarios, importación, reportes |
| Recepción | Panel | Registra socios, asigna membresías, registra pagos, envía bienvenidas |
| Socio | — | No usa la app en el MVP; recibe mensajes por WhatsApp |

**Supuestos.** Una sede, ~160 socios con crecimiento moderado, uso del panel desde el computador o el celular de recepción, sitio web visitado principalmente desde celular.

## 2. Identidad visual Spartacus

Los colores salen del logo oficial. La misma identidad aplica al sitio y al panel.

| Token | Color | Uso |
| --- | --- | --- |
| Amarillo Spartacus | `#EFDB02` | Acción principal, foco, ítem activo, precios destacados, logo |
| Amarillo hover | `#D9C700` | Hover/pulsado del amarillo |
| Negro Spartacus | `#141414` | Fondo general |
| Carbón | `#222421` | Tarjetas, barra lateral, fondo del logo original |
| Carbón claro | `#2E302C` | Bordes y separadores |
| Texto principal / secundario | `#F5F5F0` / `#A3A39A` | Texto sobre fondos oscuros |
| Texto sobre amarillo | `#141414` | Siempre negro sobre amarillo |

- Tema oscuro único. El amarillo es escaso: una acción principal por pantalla.
- Estados siempre con texto o ícono además del color: *Al día* verde `#22C55E`, *Por vencer* amarillo, *Vencido* rojo `#EF4444`, *Cancelada / sin membresía* gris.
- Títulos en Oswald mayúscula con tracking amplio (evoca el logotipo); textos en Inter; cifras tabulares.
- Mobile-first: botones de al menos 44 px; tablas que pasan a tarjetas bajo 640 px.
- El botón de WhatsApp del sitio usa el amarillo de la marca, no el verde de WhatsApp, con el ícono para reconocerlo.

## 3. Objetivos y métricas de éxito

| Objetivo | Métrica | Meta a 60 días |
| --- | --- | --- |
| Convertir visitas en conversaciones | Clics a WhatsApp desde el sitio por semana | Línea base el primer mes, luego +20 % |
| Centralizar datos | % de socios con membresía y fecha de pago registradas en el panel | 100 % |
| Cobrar a tiempo | % de membresías activas pagadas dentro de 5 días de su fecha de pago | +15 puntos vs. línea base |
| Saber quién se fue | Membresías cerradas con fecha y motivo de cancelación | 100 % de las bajas |
| Bienvenida consistente | % de socios nuevos con bienvenida enviada el mismo día | ≥ 90 % |
| Ahorrar tiempo | Minutos diarios en control manual | < 10 min |

## 4. Desglose por módulos

| # | Módulo | Qué resuelve | En el MVP | Fase |
| --- | --- | --- | --- | --- |
| M1 | Sitio web (landing) | Planes públicos, sobre el gimnasio, horario, ubicación y contacto por WhatsApp | Sí | 2 |
| M2 | Contenido del sitio | El admin edita WhatsApp, textos, horario, dirección y redes sin tocar código | Sí | 2 |
| M3 | Acceso y usuarios | Login, roles administrador y recepción, gestión de cuentas | Sí (hecho) | 1 |
| M4 | Socios | Ficha con datos de contacto y salud, búsqueda, desactivación | Sí (hecho) | 1 |
| M5 | Importador Excel | Carga masiva de socios desde `.xlsx`, `.xls` o `.csv` | Sí (hecho; se adapta a membresías) | 1–2 |
| M6 | Planes | Catálogo editable; públicos (en la web) y especiales (solo panel) | Sí | 2 |
| M7 | Membresías | Plan asignado a un socio, con precio acordado, inicio, cancelación e historial | Sí | 2 |
| M8 | Pagos | Registro manual de pagos que cubren periodos; fecha de próximo pago | Sí | 2 |
| M9 | Seguimiento del socio | Una pantalla con estado, membresía, pagos, mensajes e historial | Sí | 2 |
| M10 | Bienvenida por WhatsApp | Mensaje con plantilla, enviado con un clic y registrado | Sí | 2 |
| M11 | Inicio (tablero) | Al día, por vencer, vencidos, por cobrar, ingresos del mes | Sí | 2 |
| M12 | Mensajes automáticos | Recordatorio por vencer, vencido y motivación, con proveedor de WhatsApp API | No | 3 |
| M13 | Pasarela de pagos | Link de pago o QR (Bold, Wompi) o Bre-B, con conciliación automática | No — por definir | 4 |
| M14 | Asistencia (huellero diferido) | Hoy: ingreso por documento en `/ingreso`; días sin asistir y lista «Sin venir» ya funcionan | Parcial — documentación implementada; huella diferida | 5 |
| M15 | Reportes y exportación | Ingresos por mes, bajas y motivos, exportar a Excel | Parcial (ingresos del mes) | 3 |

### 4.1 · Principio: la asistencia es opcional

La asistencia (por documento hoy, o por cualquier otra vía en el futuro) **enriquece** la app, pero ninguna función depende de ella para trabajar.

| Función | ¿Necesita asistencia? |
| --- | --- |
| Sitio web, planes, socios, membresías, pagos | No |
| Estado al día / por vencer / vencido | No: se calcula con las fechas de pago |
| Bienvenida y recordatorios de pago (por vencer, vencido) | No |
| «Última visita» y días sin asistir | Sí: si no hay datos se muestra «Sin datos de asistencia», nunca un error ni un cero |
| Mensaje de motivación por inactividad | Sí: queda apagado hasta que exista una fuente de asistencia y el admin lo active |
| Control del límite de días por semana o del horario del plan | Sí: hasta entonces es solo informativo |

**Reglas**

- El sistema distingue «sin datos» de «no ha venido»: un socio sin registros de asistencia **no** se considera inactivo ni recibe mensajes de motivación.
- Cuando se conecte una fuente de asistencia adicional, la información empieza a usarse desde ese día; no se infiere asistencia hacia atrás.
- Mientras tanto, recepción puede anotar a mano la última visita de un socio si quiere hacerle seguimiento (opcional, ver preguntas abiertas).

### M1 · Sitio web (landing)

Una sola página pública en la raíz del dominio, rápida en celular e indexable por buscadores.

**Secciones, en orden**

1. **Portada:** logo, eslogan, botón principal «Quiero inscribirme» (WhatsApp) y botón secundario «Ver planes».
2. **Sobre el gimnasio:** texto corto editable y tres razones para entrenar ahí.
3. **Planes:** tarjetas con nombre, precio en COP, periodicidad, **frecuencia** («Todos los días», «3 días por semana», «Lun–Vie · 5:00–8:00 a. m.»), descripción y beneficios; un plan puede marcarse como destacado. Cada tarjeta tiene «Me interesa» que abre WhatsApp con el mensaje «Hola, quiero información del {plan}».
4. **Horario y ubicación:** horario, dirección y enlace a Google Maps.
5. **Contacto:** botón grande a WhatsApp y enlaces a redes (Instagram, Facebook) si existen.
6. **Pie:** nombre, enlace discreto «Acceso personal» al login del panel y enlace a la política de datos cuando exista.

**Reglas**

- Solo se muestran planes **activos y públicos**, en el orden que define el admin.
- Todo el contacto va a WhatsApp con `https://wa.me/57XXXXXXXXXX?text=...`; no hay formularios ni se recogen datos en el sitio.
- Si el admin no ha configurado el número de WhatsApp, los botones de contacto no se muestran.
- Un botón flotante de WhatsApp acompaña el scroll en celular.
- Metadatos para compartir (título, descripción, imagen con el logo) y datos estructurados de negocio local cuando haya dirección.

**HU-10 · Ver planes y escribir.** Como visitante quiero ver los planes con su precio y escribir por WhatsApp sobre el que me interesa.

- Veo solo planes públicos y activos, con precio en pesos.
- «Me interesa» abre WhatsApp con el nombre del plan ya escrito.
- La página carga bien en un celular de gama media con datos móviles.

### M2 · Contenido del sitio

El administrador edita desde «Sitio web» en el panel: número de WhatsApp, eslogan, texto «sobre nosotros», horario, dirección, enlace de Google Maps, Instagram y Facebook. Los cambios se ven en el sitio de inmediato. Solo el administrador entra a esta pantalla.

### M3 · Acceso y usuarios (hecho en fase 1)

- Login con correo y contraseña; sin registro público; el administrador crea las cuentas.
- Roles: *Administrador* y *Recepción*. Un usuario desactivado no puede ingresar.
- Permisos aplicados en el menú, en el servidor y en la base de datos (RLS).

| Acción | Administrador | Recepción |
| --- | --- | --- |
| Ver inicio, socios y seguimiento | Sí | Sí |
| Crear y editar socios | Sí | Sí |
| Asignar y cancelar membresías | Sí | Sí |
| Registrar pagos y enviar bienvenidas | Sí | Sí |
| Anular un pago mal registrado | Sí | No |
| Desactivar socios | Sí | No |
| Crear y editar planes | Sí | No |
| Editar el sitio web y las plantillas | Sí | No |
| Importar socios y gestionar usuarios | Sí | No |

### M4 · Socios (hecho en fase 1)

Ficha con nombre, celular y documento (obligatorios), RH, EPS, edad, peso con historial, convenio, notas y autorizaciones (datos sensibles y WhatsApp). El celular y el documento son únicos. Un socio se desactiva, no se borra.

### M5 · Importador Excel (hecho en fase 1, se adapta)

Sin cambios de flujo (subir, asignar columnas, revisar, confirmar). Con el nuevo modelo, una fila con plan y fecha de vencimiento crea una **membresía activa** con un **pago de migración** (monto 0) que cubre hasta esa fecha, para que la fecha de próximo pago quede correcta sin inflar los ingresos.

### M6 · Planes

El plan es el **catálogo**: lo que el gimnasio ofrece. El administrador lo crea y edita; nadie lo borra (se desactiva para conservar el historial).

| Campo | Regla |
| --- | --- |
| Nombre | Único |
| Precio | COP, entero; es el precio sugerido al asignarlo |
| Duración | En meses (1 por defecto); define cuánto cubre cada pago |
| Cupo de personas | 1 o 2 (Plan Pareja) |
| Frecuencia | **Todos los días** (sin límite), **X días por semana** (1 a 6) o **horario especial** (ver abajo) |
| Descripción y beneficios | Se muestran en la web; los beneficios, uno por línea |
| Visible en la web | Sí = **público**; No = **especial** (solo se asigna en el panel) |
| Destacado | Resalta la tarjeta en la web; máximo uno recomendado |
| Activo | Un plan inactivo no se asigna ni se muestra; las membresías existentes siguen |
| Orden | Orden en la web y en los selectores |

**Frecuencia del plan**

| Tipo | Ejemplo | Qué se configura |
| --- | --- | --- |
| Todos los días | Plan Full | Nada más: entra cualquier día dentro del horario del gimnasio |
| X días por semana | Plan 3 veces por semana | Número de días (1 a 6); el socio elige qué días |
| Horario especial | Plan madrugadores, plan mediodía, plan fin de semana | Una o varias franjas: días de la semana + hora de inicio y fin (ej. Lun–Vie 5:00–8:00 a. m.; Sáb 8:00–12:00) |

- Un horario especial puede combinarse con un límite de días (ej. «3 días por semana, solo de 5:00 a 8:00 a. m.»).
- El sistema arma el texto de la frecuencia automáticamente para la web y el panel.
- Mientras no haya asistencia registrada, la frecuencia es **informativa**: se muestra al asignar el plan y en el seguimiento del socio, pero no bloquea ni genera alertas. Con una fuente de asistencia (M14) se podrá avisar a recepción cuando alguien entre fuera de su horario o pase su límite semanal; hoy el límite semanal ya se valida en la RPC `registrar_ingreso` para planes `dias_por_semana`.

**Planes especiales:** convenios, precios para un grupo, cortesías o promociones puntuales. Se crean como cualquier plan con «Visible en la web» apagado.

**HU-11 · Administrar planes.** Como administrador quiero crear y editar planes, y decidir cuáles se ven en la web.

- Al guardar, la web refleja el cambio de inmediato.
- Un plan especial aparece al asignar membresías pero nunca en la web.
- Puedo definir si el plan es para todos los días, X días por semana o un horario especial, y la web lo muestra con un texto claro.
- Cambiar el precio de un plan no cambia el precio de las membresías ya asignadas.

### M7 · Membresías

La membresía es **un plan asignado a un socio**. Guarda su propio precio acordado (que puede diferir del catálogo), la fecha de inicio y, si termina, la fecha y el motivo de cancelación.

**Reglas**

1. **Una membresía activa por socio.** Un socio puede tener muchas membresías en su historial, pero solo una activa. Para cambiar de plan se cancela la actual y se asigna una nueva.
2. **Cancelar** pide fecha (por defecto hoy) y motivo (dejó de asistir, cambio de plan, viaje, salud, precio, otro). La fecha de cancelación queda como dato para revisar qué fechas de pago mensuales dejaron de correr. Una membresía cancelada no se reactiva: se asigna una nueva.
3. **Plan Pareja:** la membresía tiene un titular y un acompañante; ambos comparten la fecha de pago. Ninguno de los dos puede tener otra membresía activa.
4. **Inicio:** la fecha de inicio define el día de pago mensual (por ejemplo, inicio el 10: paga cada 10).
5. Al asignar se puede registrar el primer pago en el mismo paso.

**HU-12 · Asignar membresía.** Como recepción quiero asignar un plan a un socio con el precio acordado y, si paga en el momento, registrar el pago.

- El selector muestra planes públicos y especiales activos, con su precio sugerido.
- El precio se puede ajustar antes de guardar.
- Si el socio ya tiene una membresía activa, el sistema pide cancelarla primero.

**HU-13 · Cancelar membresía.** Como recepción quiero cancelar la membresía de un socio que dejó de venir, con fecha y motivo.

- La membresía pasa al historial con su fecha y motivo.
- El socio queda «Sin membresía» y puede recibir una nueva cuando vuelva.

### M8 · Pagos

Un pago pertenece a una membresía y **cubre un periodo**. En el MVP se registra a mano.

**Reglas**

1. **Periodo cubierto:** cada pago cubre la duración del plan en meses calendario. El primer pago cubre desde la fecha de inicio. Los siguientes empiezan el día después del último periodo pagado. Si el socio está vencido, el nuevo periodo empieza el día del pago.
   - Ejemplo: inicio 10/10 → el pago cubre 10/10 a 09/11; el siguiente cubre 10/11 a 09/12.
2. **Fecha de próximo pago** = día siguiente al último periodo pagado.
3. **Métodos:** efectivo, transferencia, Bre-B, datáfono u otro, con referencia opcional (número de comprobante). `migración` lo usa solo el importador.
4. El monto se precarga con el precio acordado de la membresía y se puede ajustar.
5. Un pago mal registrado lo **anula el administrador** (queda la traza); recepción no puede borrar pagos.
6. Los pagos de migración no cuentan como ingreso.

**Estado del socio** (calculado, no guardado)

| Estado | Condición |
| --- | --- |
| Al día | Membresía activa pagada y faltan más de 3 días para el próximo pago |
| Por vencer | Faltan 0 a 3 días para el próximo pago (umbral configurable) |
| Vencido | El próximo pago ya pasó; se muestran los días de mora |
| Pendiente de pago | Membresía activa sin ningún pago |
| Sin membresía | No tiene membresía activa (nunca tuvo o la canceló) |

**HU-14 · Registrar pago.** Como recepción quiero registrar el pago de un socio y ver hasta cuándo queda cubierto.

- Antes de guardar veo el periodo que cubrirá el pago.
- Tras guardar, el estado y la fecha de próximo pago se actualizan.

### M9 · Seguimiento del socio

Una sola pantalla por socio para entender su situación en segundos:

- **Encabezado:** nombre, celular, estado, días de mora o días para el próximo pago; botones WhatsApp y Bienvenida.
- **Membresía actual:** plan, frecuencia, precio acordado, inicio, pagado hasta, próximo pago; acciones *Registrar pago* y *Cancelar*. Si no tiene: *Asignar membresía*.
- **Pagos:** lista con fecha, periodo, monto, método y quién lo registró.
- **Historial de membresías:** planes anteriores con inicio, cancelación y motivo.
- **Mensajes:** bienvenidas enviadas con fecha y quién las envió.
- **Asistencia:** última visita y días sin venir cuando haya datos; si no, «Sin datos de asistencia».
- **Ficha:** datos personales editables, peso e historial, autorizaciones.

**HU-15 · Ver seguimiento.** Como administrador quiero abrir un socio y ver su membresía, pagos y mensajes en una sola pantalla.

### M10 · Bienvenida por WhatsApp

- Plantilla editable por el administrador. Variables: `{nombre}`, `{plan}`, `{proximo_pago}`.
- Texto inicial: «¡Hola {nombre}! Bienvenido(a) a Spartacus Gym 💪 Tu plan {plan} ya está activo. Tu próxima fecha de pago es el {proximo_pago}. ¡Nos vemos entrenando, guerrero(a)!»
- El botón «Enviar bienvenida» abre WhatsApp (web o app) con el mensaje listo hacia el celular del socio y registra el envío en el historial.
- Tras asignar la primera membresía, el panel sugiere enviar la bienvenida.
- Si el socio no autorizó WhatsApp, el botón avisa antes de abrir.
- No se envía automáticamente en el MVP; la automatización llega con M12.

### M11 · Inicio (tablero)

Conteos de socios al día, por vencer, vencidos y pendientes de pago; lista «Por cobrar» ordenada por fecha de próximo pago; ingresos del mes (pagos sin migración) y altas y bajas del mes.

### M12–M15 · Fases posteriores

- **M12 Mensajes automáticos:** recordatorios por vencer (3 días y 1 día antes) y vencido (día 0 y día 3), que **solo dependen de las fechas de pago** y pueden salir sin una fuente de asistencia; y motivación por inactividad, que **solo se activa cuando exista asistencia registrada** (sección 4.1); máximo 1 mensaje diario por socio; requiere proveedor de WhatsApp Business API con plantillas aprobadas por Meta y costo por conversación.
- **M13 Pasarela de pagos (por definir):** opciones a evaluar: Bold (link de pago y QR), Wompi (link de pago, QR y botón), cobros por Bre-B. Criterios: comisión por transacción, si permite cobros recurrentes o links por socio, webhook de confirmación para registrar el pago solo, tiempo de dispersión y facilidad de vinculación del gimnasio. El modelo de pagos ya deja campos para método y referencia, así que la integración se suma sin rehacer datos.
- **M14 Asistencia con huellero (en espera):** se conserva el diseño de v1.1 (opciones A/B/C de integración, antirrebote de 5 minutos, ID de huella sin plantillas biométricas, pendientes por vincular). Cuando se conecte, habilita última visita, días sin asistir, mensaje de motivación y avisos por frecuencia del plan. Su ausencia no bloquea ninguna otra fase.
- **M15 Reportes:** ingresos por mes y por plan, bajas por motivo, exportación a Excel.

## 5. Alcance del MVP (fase 2)

**Lo que se ve funcionando al cerrar la fase 2**

- El sitio público con planes, sobre el gimnasio, horario, ubicación y contacto por WhatsApp.
- El administrador crea y edita planes (públicos y especiales) y el contenido del sitio.
- Recepción crea socios, les asigna membresía, registra pagos y cancela membresías.
- Cada socio tiene su pantalla de seguimiento.
- Se envía la bienvenida por WhatsApp con un clic y queda registrada.
- El inicio muestra al día, por vencer, vencidos, por cobrar e ingresos del mes.

**Fuera del MVP:** mensajes automáticos, pasarela de pagos, huellero (diseño diferido), portal del socio, varias sedes, facturación electrónica.

## 6. Modelo de datos

El estado del socio y las fechas de pago se calculan, no se guardan. Todas las tablas tienen RLS.

| Tabla | Campos clave | Notas |
| --- | --- | --- |
| perfiles | id (= auth.users), nombre, rol, activo | Usuarios internos |
| socios | id, nombre, telefono, documento, rh, eps, edad, convenio, activo, autoriza\_datos(\_fecha), autoriza\_whatsapp, notas, origen | Teléfono único `+57…`; documento único |
| medidas | socio\_id, peso\_kg, fecha | Historial de peso |
| planes | id, nombre, precio, duracion\_meses, cupo\_personas, frecuencia (todos\_los\_dias / dias\_por\_semana / horario), dias\_por\_semana, descripcion, beneficios[], publico, destacado, activo, orden | Catálogo; `publico = false` es plan especial |
| plan\_horarios | plan\_id, dias (lun…dom), hora\_inicio, hora\_fin | Franjas de los planes con horario especial |
| asistencias | socio\_id, fecha\_hora, origen (documento / manual; huella queda como etiqueta futura) | Sin datos no se cuenta como inactivo; ninguna pantalla falla si está vacía |
| membresias | id, socio\_id, socio\_pareja\_id, plan\_id, precio, fecha\_inicio, estado (activa/cancelada), fecha\_cancelacion, motivo\_cancelacion, notas, origen | Una activa por socio (índice único parcial) |
| pagos | id, membresia\_id, monto, metodo, referencia, fecha\_pago, periodo\_desde, periodo\_hasta, anulado, registrado\_por | Base de ingresos y fechas de pago |
| mensajes | id, socio\_id, tipo, canal, texto, enviado\_por, creado\_en | Bienvenidas y, después, automáticos |
| plantillas\_mensaje | tipo, texto, activa | `bienvenida` en el MVP |
| sitio | whatsapp, eslogan, sobre\_nosotros, horario, direccion, mapa\_url, instagram, facebook | Una fila; lectura pública |
| importaciones | archivo, conteos, realizado\_por | Bitácora del importador |
| configuracion | clave, valor | Umbral «por vencer» y otros |

**Vista `socios_estado`:** socio + membresía activa (plan, precio, inicio) + `pagado_hasta` (último periodo no anulado) + `proximo_pago` + `estado` + `dias_para_pago` + `ultima_asistencia` (vacía si no hay datos).

**Funciones en la base:** `asignar_membresia` (valida una activa por socio, crea membresía y primer pago opcional), `registrar_pago` (calcula el periodo según la regla 1 de pagos), `importar_socios` (ajustada al modelo).

## 7. Arquitectura y rutas

Next.js 16 · Tailwind 4 · Supabase (Postgres, Auth, RLS) · Vercel. Sin cambios de stack.

| Ruta | Superficie | Acceso |
| --- | --- | --- |
| `/` | Sitio web | Público |
| `/ingresar` | Login | Público |
| `/panel` | Inicio | Personal |
| `/panel/socios`, `/panel/socios/[id]` | Socios y seguimiento | Personal |
| `/panel/socios/importar` | Importador | Administrador |
| `/panel/planes` | Planes | Administrador |
| `/panel/sitio` | Sitio web y plantilla de bienvenida | Administrador |
| `/panel/usuarios` | Usuarios | Administrador |

El sitio lee planes públicos y contenido con la clave pública (RLS permite solo eso a visitantes anónimos). El panel nunca es indexable; el sitio sí.

## 8. Privacidad y requisitos no funcionales

La app guarda datos de salud (RH, EPS, peso) y el documento de identidad; son **datos sensibles** según la Ley 1581 de 2012. Esto no es asesoría legal; conviene validarlo con un abogado.

- Autorización expresa del socio registrada con fecha; el servicio no se condiciona a entregar datos de salud.
- Política de tratamiento de datos publicada (enlazada desde el pie del sitio) y canal de consultas.
- El sitio no recoge datos personales: el contacto ocurre en WhatsApp.
- Autorización de WhatsApp separada; quien no autoriza no recibe mensajes automáticos.
- Revisar la obligación de inscribir la base de datos en el RNBD de la SIC.

| Área | Requisito |
| --- | --- |
| Rendimiento del sitio | Carga útil en menos de 2,5 s en 4G; imágenes optimizadas |
| Rendimiento del panel | Listados en menos de 2 s con 500 socios |
| Seguridad | HTTPS, Supabase Auth, RLS en todas las tablas, roles mínimos |
| Respaldo | Copia diaria de la base, restauración probada |
| Zona horaria | Hora de Colombia (UTC-5) en todas las fechas |
| Usabilidad | Crear socio + membresía + pago en menos de 2 minutos desde el celular |

## 9. Roadmap

| Fase | Contenido | Estado | Listo cuando |
| --- | --- | --- | --- |
| 0. Marca y esqueleto | Proyecto, tokens Spartacus, layout | Hecha | — |
| 1. Acceso, socios e importador | M3, M4, M5 | Hecha (falta la planilla real) | Los ~160 socios cargados |
| 2. MVP: sitio, planes, membresías y pagos | M1, M2, M6, M7, M8, M9, M10, M11 | En curso | Un socio nuevo llega por la web, se registra, paga y recibe su bienvenida |
| 3. Mensajes automáticos y reportes | M12, M15 | Pendiente | Los recordatorios salen solos una semana sin duplicados |
| 4. Pasarela de pagos | M13 | Por definir | Un pago con link o QR queda registrado sin intervención |
| 5. Asistencia / huellero | M14 | Ingreso por documento implementado; huella diferida | ≥ 90 % de ingresos de una semana quedan registrados |
| 6. Piloto | Uso real y ajustes | Pendiente | Dos semanas sin planilla paralela |

## 10. Riesgos y preguntas abiertas

| Riesgo | Impacto | Mitigación |
| --- | --- | --- |
| El sitio sale sin contenido real (número, horario, dirección, fotos) | Medio | Todo es editable desde el panel; los botones de WhatsApp no aparecen sin número |
| Pagos registrados con periodos equivocados | Alto | El periodo lo calcula la base y se muestra antes de guardar; el admin puede anular |
| Doble membresía activa por error | Medio | Índice único en la base y validación de pareja |
| Elección de pasarela sin comparar costos | Medio | Fase propia con criterios definidos (M13) |
| El huellero tarda en configurarse | Bajo | Ninguna función depende de la asistencia (sección 4.1) |
| Datos de salud sin autorización | Alto | Autorización registrada y política publicada antes del piloto |

**Preguntas abiertas**

- Número de WhatsApp del gimnasio, horario, dirección y redes para el sitio.
- ¿Hay fotos del gimnasio para el sitio? En el MVP el diseño funciona solo con el logo.
- ¿Se publica el precio de todos los planes públicos o alguno va «a consultar»?
- ¿Al cancelar se hace algún reembolso o ajuste del periodo ya pagado? (El MVP no reembolsa: solo registra la fecha.)
- ¿El Plan Pareja paga un solo monto o cada persona por separado? (El MVP: un solo monto.)
- Pasarela: ¿preferencia entre Bold y Wompi, o cobro directo por Bre-B con la llave del gimnasio?
- Marca y modelo del huellero (para la fase 5).
- Mientras llega el huellero, ¿quieren que recepción pueda anotar a mano la visita de un socio, o se espera al huellero?
- Para los planes con horario especial: ¿cuáles existen hoy (madrugada, mediodía, fines de semana) y con qué franjas?
- Cuando haya huellero, si alguien entra fuera de su horario o pasa su límite de días: ¿solo se avisa a recepción o se le niega la entrada?
