-- Recordatorios de pago: el personal le escribe por WhatsApp (un clic, uno a uno) a quien está por vencer,
-- vencido o pendiente de pago. Reutiliza `mensajes`, `plantillas_mensaje` y la vista `mensajes_ultimo`;
-- solo se amplía el tipo permitido y se agregan las dos plantillas editables.

alter table public.mensajes drop constraint mensajes_tipo_check;
alter table public.mensajes add constraint mensajes_tipo_check
  check (tipo in ('bienvenida', 'reactivacion', 'recordatorio_por_vencer', 'recordatorio_vencido'));

alter table public.plantillas_mensaje drop constraint plantillas_mensaje_tipo_check;
alter table public.plantillas_mensaje add constraint plantillas_mensaje_tipo_check
  check (tipo in ('bienvenida', 'reactivacion', 'recordatorio_por_vencer', 'recordatorio_vencido'));

insert into public.plantillas_mensaje (tipo, texto) values
  (
    'recordatorio_por_vencer',
    'Hola {nombre}, tu {plan} vence el {fecha}. Recuerda renovarlo para seguir entrenando. ¡Te esperamos en Spartacus Gym!'
  ),
  (
    'recordatorio_vencido',
    'Hola {nombre}, tu {plan} por {monto} venció el {fecha}. ¡Te esperamos en Spartacus Gym!'
  )
on conflict (tipo) do nothing;
