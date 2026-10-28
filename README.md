# Spartacus Gym

App web de gestión de socios para Spartacus Gym: login con roles, socios, importador desde Excel y, en las siguientes fases, planes, pagos, asistencia por huellero y mensajes por WhatsApp.

- Producto: [docs/prd.md](docs/prd.md) (PRD v1.1)
- Plan por fases: [docs/roadmap.md](docs/roadmap.md)

## Stack

Next.js 16 (App Router, Server Actions) · Tailwind 4 · componentes estilo shadcn/ui · Supabase (Postgres + Auth + RLS) · SheetJS para Excel · Zod · Vitest.

## Correr en local

```bash
npm install
supabase start                      # Postgres, Auth y Studio en puertos 543xx
cp .env.local.example .env.local    # pega los valores que imprime `supabase status`
npm run seed:admin -- --email dueno@spartacusgym.co --password "Clave-Segura-123" --nombre "Nombre Dueño"
npm run dev                         # http://localhost:3000
```

`supabase start` aplica `supabase/migrations/` (esquema, RLS, los 5 planes y la función `importar_socios`).

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm test` | Pruebas de reglas de negocio (Vitest) |
| `npm run lint` / `npm run typecheck` | ESLint y TypeScript |
| `npm run db:types` | Regenera `database.types.ts` desde Supabase local |
| `npm run seed:admin` | Crea o promueve el primer administrador |

## Estructura

```
src/
  app/                 rutas: (auth)/ingresar, (app)/ inicio, socios, socios/importar, usuarios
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
