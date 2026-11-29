# Spartacus Gym

Sitio web público y panel de gestión de Spartacus Gym. El sitio (`/`) muestra los planes y lleva a WhatsApp; el panel (`/panel`) tiene login con roles, socios con seguimiento (membresía, pagos y bienvenida por WhatsApp), importador desde Excel, planes y contenido del sitio. El kiosco (`/ingreso`) registra la asistencia por documento. Siguen los mensajes automáticos y la pasarela de pagos; el huellero quedó como diseño diferido.

- Producto: [docs/prd.md](docs/prd.md) (PRD v1.3)
- Plan por fases: [docs/roadmap.md](docs/roadmap.md)

## Stack

Next.js 16 (App Router, Server Actions) · Tailwind 4 · componentes estilo shadcn/ui · Supabase (Postgres + Auth + RLS) · SheetJS para Excel · Zod · Vitest.

## Correr en local

```bash
npm install
supabase start                      # Postgres, Auth y Studio en puertos 563xx
cp .env.local.example .env.local    # pega los valores que imprime `supabase status`
npm run seed:admin -- --email s.guerreroblanco29@gmail.com --usuario spartacus_gym --nombre "Spartacus Gym"   # pide la contraseña sin mostrarla
npm run dev                         # http://localhost:3000
```

`supabase start` aplica `supabase/migrations/` (esquema, RLS, los 5 planes, el contenido del sitio y las funciones `importar_socios` y `guardar_plan`).

El inicio de sesión acepta el **correo** o un **usuario** opcional (`spartacus_gym`). El correo real es la identidad en Supabase Auth y la vía para recuperar la contraseña; el usuario vive en `perfiles.usuario` y solo el servidor lo traduce a correo al ingresar. El administrador asigna o cambia usuarios en Usuarios. La recuperación de contraseña por correo todavía no tiene pantalla, y en Supabase Cloud requiere configurar SMTP.

Variable opcional `NEXT_PUBLIC_SITE_URL` (por ejemplo `https://spartacusgym.co`): dominio público para enlaces canónicos, sitemap y vista previa al compartir. En Vercel usa el dominio de producción si no se define; en local cae a `http://localhost:3000`.

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm test` | Pruebas de reglas de negocio (Vitest) |
| `npm run lint` / `npm run typecheck` | ESLint y TypeScript |
| `npm run db:types` | Genera tipos desde Supabase local. **No lo dejes sobre `src/shared/supabase/database.types.ts`**: ese archivo se mantiene a mano y exporta alias (`SocioRow`, `PlanRow`…) que la app usa; sirve para comparar |
| `npm run seed:admin` | Crea o promueve el primer administrador: `--email` (obligatorio) y `--usuario` (opcional); la contraseña se pide en la terminal |

## Estructura

```
src/
  app/                 rutas: (public)/ sitio web, (auth)/ingresar, panel/ (inicio, socios, socios/importar,
                       planes, sitio, usuarios)
  features/<módulo>/   domain/ (reglas puras + pruebas), server/ (queries y actions), components/
  shared/              ui, layout, supabase, utilidades
supabase/migrations/   esquema versionado
docs/                  PRD y roadmap
```

## Marca

Tokens en `src/app/globals.css`: amarillo Spartacus `#EFDB02`, negro `#141414`, carbón `#222421` (muestreados del logo). Logo en `public/brand/`. Títulos en Oswald y texto en Inter, servidas localmente con `@fontsource`.

## Seguridad

- Toda ruta interna exige sesión (proxy) y cada página y acción revalida rol; la base aplica RLS en todas las tablas.
- Recepción no puede importar, gestionar usuarios ni desactivar socios (bloqueado también en la base).
- Los archivos importados se procesan en el servidor y no se guardan.
- Librería de Excel: `@e965/xlsx` 0.20.3, republicación en npm de SheetJS 0.20.3 (la versión `xlsx` de npm está congelada en 0.18.5 con vulnerabilidades conocidas). Si prefieres la fuente oficial: `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` y cambia el import a `xlsx`.
