-- Mensaje de reactivación: el personal le escribe por WhatsApp (un clic, uno a uno) a quien lleva 7+ días sin venir.
-- Reutiliza `mensajes` y `plantillas_mensaje` de la bienvenida; solo se amplía el tipo permitido y se agrega la plantilla.

alter table public.mensajes drop constraint mensajes_tipo_check;
alter table public.mensajes add constraint mensajes_tipo_check check (tipo in ('bienvenida', 'reactivacion'));

alter table public.plantillas_mensaje drop constraint plantillas_mensaje_tipo_check;
alter table public.plantillas_mensaje add constraint plantillas_mensaje_tipo_check check (tipo in ('bienvenida', 'reactivacion'));

insert into public.plantillas_mensaje (tipo, texto) values (
  'reactivacion',
  'Hola {nombre}, ¿hace cuánto no entrenas? ¡Vuelve al Gym! Tu cuerpo y tu mente te lo agradecerán. Te esperamos de nuevo en Spartacus Gym.'
)
on conflict (tipo) do nothing;

-- Último mensaje enviado a cada socio por tipo, para mostrar «Último contacto» y no escribirle dos veces seguidas.
-- security_invoker: respeta la RLS de `mensajes` (solo el personal lee).
create view public.mensajes_ultimo
with (security_invoker = true)
as
select m.socio_id, m.tipo, max(m.creado_en) as ultimo_en
from public.mensajes m
group by m.socio_id, m.tipo;

revoke all on public.mensajes_ultimo from anon;
grant select on public.mensajes_ultimo to authenticated;
