-- Optional login username (for example "spartacus_gym") next to the real email that stays the Auth identity.
-- Stored lowercase (the check enforces it), so the unique index is effectively case-insensitive.
-- The username is resolved to an email only on the server with the service role (see the sign-in action): RLS on
-- perfiles already hides it from anonymous callers, and each staff member reads only their own row (admin reads all).

alter table public.perfiles
  add column usuario text check (usuario ~ '^[a-z0-9][a-z0-9_.-]{2,29}$');

create unique index perfiles_usuario_key on public.perfiles (usuario);
