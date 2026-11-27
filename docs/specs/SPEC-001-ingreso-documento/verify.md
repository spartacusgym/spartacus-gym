---
id: SPEC-001
estado: validada
---

# Verificación — SPEC-001

Evidencia real recogida el 26 de noviembre de 2026 en local. **Producción queda fuera de esta validación por decisión del usuario**: no se hicieron cambios ni pruebas de escritura en Vercel ni en Supabase Cloud.

## Entorno

- [x] Rama creada: `Cgomez2107/fix-ingreso-documento`, desde `main` actualizado.
- [x] Dependencias instaladas: `npm install` → `added 485 packages`.
- [x] Supabase CLI `v3.4.0` instalado; Docker 29.5.2 iniciado.
- [x] `.env.local` creado desde `supabase status` (URL, publishable key y secret key locales). Ignorado por Git.
- [x] Base local levantada: `supabase start` aplicó las 12 migraciones en puertos 563xx.
- [x] `npm run seed:admin` creó `spartacus_gym` / `admin@spartacus.local`.
- [x] Socios de prueba locales: `Ana Prueba` y `Beto Prueba`, con membresía activa y pago vigente. Se dejó además `Carlos Prueba` (documento `55555555`, estado `al_dia`) sin ingreso registrado para que el usuario repita la prueba manual.

> El CLI v3.4.0 rechazó `[inbucket]` en `supabase/config.toml`; se renombró a `[local_smtp]` y `supabase start` pasó. Es un cambio de configuración local, no de base de datos.

## Comandos

| Comando | Resultado real | Evidencia |
| --- | --- | --- |
| `npm install` | OK, 485 paquetes | Salida directa |
| `supabase --version` | `3.4.0` | Salida directa |
| `supabase start` | OK, 12 migraciones aplicadas | `Target: local stack (127.0.0.1:56322)` |
| `npm run seed:admin` | OK | Usuario `admin@spartacus.local` creado en local |
| Llamada directa a RPC con service role | `{"resultado":"ok","nombre":"Ana","plan":"Plan Full","proximo_pago":"2026-12-26","estado":"al_dia"}` | cliente Supabase local; demuestra que BD y grants funcionan |
| `npm test` | **21 archivos / 248 tests OK** | `Test Files 21 passed (21)`, `Tests 248 passed (248)` |
| `npm run typecheck` | OK, sin salida | `tsc --noEmit` |
| `npm run lint` | OK, sin errores ni warnings | `eslint` |
| `npm run build` | OK en el segundo intento | Primer intento detenido por aviso de seguridad de Next.js; el aviso se documenta abajo |

Línea base antes del cambio: `npm test` → 20 archivos / 239 tests OK; `typecheck` y `lint` OK; `build` OK. Los 9 tests nuevos son los de `register-check-in.test.ts`.

## Reproducción del error

| Entorno | Resultado |
| --- | --- |
| Local con `.env.local` correcto | `no_encontrado` para un documento inexistente |
| Local con `SUPABASE_SECRET_KEY=` (servidor en 3101) | `error_servidor` y log `[ingreso] configuración incompleta: SUPABASE_SECRET_KEY` |
| Local con el código anterior y sin secreto | Log anterior: `[ingreso] unexpected failure Error`, sin causa identificable |

El contraste entre 3100 y 3101 reproduce el reporte del issue de forma determinista: la pantalla es idéntica, pero ahora el log dice qué falta.

## Prueba manual (local)

Precondición: socio `Beto Prueba`, documento `87654321`, membresía al día y sin ingreso previo ese día. Navegador Edge controlado con Playwright sobre `http://127.0.0.1:3100/ingreso` (servidor `npm start -- -p 3100` tras `npm run build`).

| # | Paso | Resultado esperado | Resultado real |
| --- | --- | --- | --- |
| 1 | Abrir `/ingreso` | Logo y campo enmascarado | `REGISTRA TU INGRESO ... Escribe tu número de documento ... Registrar ingreso ... Tus datos se tratan según nuestra política de datos personales.` ✅ |
| 2 | Enviar documento válido | `Hola, <nombre>. Bienvenido` + plan + próximo pago | `HOLA, BETO. BIENVENIDO Plan 3 veces por semana Tu próxima fecha de pago es el 26 de diciembre de 2026. Llevas 1 de 3 días esta semana.` ✅ |
| 3 | Repetir documento | `Ya registraste tu ingreso hoy.` | `YA REGISTRASTE TU INGRESO HOY.` ✅ |
| 4 | Enviar `123` | `Escribe solo los números de tu documento.` | `ESCRIBE SOLO LOS NÚMEROS DE TU DOCUMENTO.` ✅ |
| 5 | Enviar documento inexistente | `No encontramos tu documento.` | `NO ENCONTRAMOS TU DOCUMENTO. Acércate a recepción.` ✅ |
| 6 | Ver fila en `asistencias` | `origen='documento'`, `fecha=hoy_bogota()` | `87654321 / documento / 2026-11-26` ✅ |
| 7 | Ver fila en `intentos_ingreso` | `resultado='ok'` | `ok: 1`, `ya_registrado: 1`, `no_encontrado: 4` en los últimos 10 minutos ✅ |
| 8 | Servidor sin secreto (3101), documento válido | Pantalla genérica + log con causa | `NO PUDIMOS REGISTRAR TU INGRESO. Revisa tu conexión e inténtalo de nuevo, o acércate a recepción.` + `[ingreso] configuración incompleta: SUPABASE_SECRET_KEY` ✅ |

Los documentos usados son datos de prueba locales, no de socios reales.

## Cobertura automatizada

| Criterio | Test |
| --- | --- |
| Documento inválido no llama a Supabase | `devuelve invalido sin tocar Supabase ni los logs...` |
| Variable faltante se reporta sin excepción | `reporta la variable faltante...` y `reporta tambien una URL de Supabase ausente` |
| Error de RPC identificado y mensaje crudo filtrado | `identifica el codigo de error de la RPC...` y `descarta codigos con texto inesperado...` |
| Respuesta inválida rechazada | `rechaza una respuesta con forma invalida...` |
| Excepción inesperada sin mensaje | `clasifica una excepcion inesperada...` |
| Respuesta válida y HMAC sin IP/documento | `devuelve la respuesta valida...` y `envia la IP como HMAC...` |

Ningún test aserca que el documento o la IP aparezcan en el log; varios asecran lo contrario.

## Verificación de base de datos / RLS

| Consulta o acción | Resultado esperado | Resultado real |
| --- | --- | --- |
| `has_function_privilege('service_role','public.registrar_ingreso(text,text)','EXECUTE')` | `true` | `service_role_puede: true` ✅ |
| `has_function_privilege('anon',...)` | `false` | `anon_puede: false` ✅ |
| `has_function_privilege('authenticated',...)` | `false` | `authenticated_puede: false` ✅ |
| RPC directa con service role y documento válido | `ok` | `ok` ✅ |
| RPC vía acción pública con documento inexistente | `no_encontrado` | `no_encontrado` ✅ |

## Incidencias encontradas

- `supabase db query` solo acepta una sentencia por llamada: se dividieron las tres consultas.
- Al reiniciar los servidores había puertos 3100/3101 ocupados por procesos anteriores: se liberaron por PID y se relanzaron.
- El primer test de «respuesta inválida» usó un payload que sí pasaba Zod; se corrigió con `dias_usados: "tres"` y ahora falla como se espera.
- `npm run build` se detuvo una vez con `SecurityFatalError` de Next.js; al repetir el mismo comando terminó OK. El aviso de actualización de seguridad se traslada al cierre.

## Prueba manual (producción)

Pendiente por decisión del usuario. No se ejecutaron escrituras en `https://spartacus-gym.vercel.app/ingreso` ni se consultaron variables de Vercel. Debe hacerse antes de dar por resuelto el issue en cloud.

## Conclusión de verificación

- [x] Criterios de aceptación comprobados en local.
- [x] Evidencia real registrada (comandos, salidas, capturas de texto de pantalla).
- [ ] Evidencia en producción: diferida a petición del usuario.
