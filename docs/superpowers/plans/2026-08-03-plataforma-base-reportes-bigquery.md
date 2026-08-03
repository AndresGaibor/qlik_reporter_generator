# Plataforma Base de Reportes BigQuery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sustituir Qlik por identidad local, configuracion unica y administracion segura de usuarios.

**Architecture:** Se preservan Bun, Hono, PostgreSQL, Drizzle y los componentes visuales. Se reemplazan las entidades de tenants/Qlik por un singleton de configuracion, sesiones locales y usuarios con roles, antes de habilitar consultas facturables.

**Tech Stack:** Bun, Hono, Drizzle/PostgreSQL, React 18, TanStack Router/Query, Zod, Nodemailer SMTP, Argon2id de Bun.

## Global Constraints

- Una organizacion, un proyecto/dataset BigQuery y un bucket GCS.
- Conservar los tokens y header horizontal existentes; no redisenar el sistema visual.
- Cifrar secretos Google y SMTP en reposo; nunca devolverlos en API.
- Usar identificadores y variables de dominio en espanol.
- No realizar commits sin autorizacion explicita del usuario.
- Antes de editar este plan se requiere autorizacion porque elimina/modifica mas de cinco archivos y crea migraciones.

---

## Estructura de archivos

- Crear `apps/api/src/modulos/autenticacion-local/`: dominio, sesiones, repositorio PostgreSQL y rutas de login/recuperacion.
- Crear `apps/api/src/modulos/configuracion/`: singleton cifrado, SMTP y conexion Google.
- Crear `apps/api/src/modulos/usuarios/`: roles, usuarios, permisos y rutas de administrador.
- Reemplazar `apps/api/src/plataforma/persistencia/esquema.ts` y migraciones por el esquema sin Qlik.
- Reemplazar `apps/api/src/app.ts` por un composition root sin imports Qlik.
- Reemplazar `packages/contratos/src/index.ts` y crear contratos de autenticacion, configuracion y usuarios.
- Reemplazar rutas/paginas de `apps/web/src/modulos/autenticacion`, `setup`, `admin` y `apps/web/src/app/navegacion.ts`.

### Task 1: Esquema sin Qlik y contratos base

**Files:**
- Modify: `apps/api/src/plataforma/persistencia/esquema.ts`, `drizzle.config.ts`, `apps/api/drizzle/*`
- Create: `packages/contratos/src/autenticacion-local/index.ts`, `packages/contratos/src/configuracion/index.ts`, `packages/contratos/src/usuarios/index.ts`
- Modify: `packages/contratos/src/index.ts`
- Test: `apps/api/src/esquema.test.ts`, `packages/contratos/src/usuarios/index.test.ts`

**Interfaces:** Produce `Rol = "admin" | "usuario"`, `SesionPublica`, `CrearUsuarioEntrada` y `ConfiguracionInicialEntrada` Zod.

- [ ] Escribir una prueba que importe el esquema y compruebe tablas `roles`, `usuarios`, `configuracion`, `tokens_contrasena`, `sesiones` y `auditoria`.
- [ ] Ejecutar `bun test apps/api/src/esquema.test.ts`; esperar fallo porque faltan tablas.
- [ ] Definir relaciones normalizadas y constraints: correo unico, una configuracion singleton y rol obligatorio. Definir contratos con secretos solo de entrada.

```ts
export const esquemaCrearUsuario = z.object({
  nombre: z.string().trim().min(1).max(120),
  correo: z.string().trim().email(),
  rol: z.enum(["admin", "usuario"]),
  limiteDolaresDiarios: z.number().nonnegative().nullable(),
});
```

- [ ] Generar una migracion nueva, revisar SQL y ejecutar `bun test apps/api/src/esquema.test.ts packages/contratos/src/usuarios/index.test.ts`.

### Task 2: Configuracion inicial cifrada

**Files:**
- Create: `apps/api/src/modulos/configuracion/{dominio,aplicacion,infraestructura,http}/**`
- Modify: `apps/api/src/modulos/setup/publico.ts`, `apps/api/src/app.ts`
- Test: `apps/api/src/modulos/configuracion/aplicacion/servicio-configuracion.test.ts`, `apps/api/src/modulos/configuracion/http/rutas.test.ts`

**Interfaces:** Consume `ServicioCifrado`; produce `guardarConfiguracionInicial(entrada)` y `obtenerEstadoConfiguracion()`.

- [ ] Escribir pruebas que validen JSON de cuenta Google, datos SMTP y que la respuesta nunca incluya contrasena SMTP ni JSON Google.
- [ ] Ejecutar las pruebas; esperar fallo por rutas y servicio inexistentes.
- [ ] Implementar repositorio singleton que cifre `googleJson` y `smtpContrasena`; validar proyecto, dataset, bucket, host SMTP, puerto y TLS.

```ts
type EstadoConfiguracion = { configurada: boolean; smtpConfigurado: boolean; googleConfigurado: boolean };
```

- [ ] Exponer `GET /api/setup/estado` y `POST /api/setup/inicial`, accesible solo si no existe configuracion.
- [ ] Ejecutar pruebas del modulo y `bun run --cwd packages/contratos typecheck`.

### Task 3: Autenticacion local, sesiones y recuperacion

**Files:**
- Create: `apps/api/src/modulos/autenticacion-local/**`
- Modify: `apps/api/src/app.ts`, `apps/api/src/plataforma/http/middlewares/limite-solicitudes.ts`
- Test: `apps/api/src/modulos/autenticacion-local/{aplicacion,http}/**/*.test.ts`

**Interfaces:** Produce `iniciarSesion({ correo, contrasena })`, `cerrarSesion(token)`, `solicitarRestablecimiento(correo)` y `restablecerContrasena(token, contrasena)`.

- [ ] Escribir pruebas para Argon2id, cookie HTTP-only, token de restablecimiento hasheado y de un solo uso, y respuesta indistinguible para correos inexistentes.
- [ ] Ejecutarlas y confirmar fallo.
- [ ] Implementar hash con `Bun.password.hash(..., { algorithm: "argon2id" })`, token aleatorio almacenado hasheado y sesion con token hasheado.
- [ ] Añadir rate limits para `POST /api/auth/login` y `POST /api/auth/restablecimiento`.
- [ ] Ejecutar las pruebas y `bun run --cwd apps/api typecheck`.

### Task 4: SMTP y administracion de usuarios

**Files:**
- Create: `apps/api/src/modulos/usuarios/**`, `apps/api/src/plataforma/correo/cliente-smtp.ts`
- Modify: `apps/api/package.json`, `apps/api/src/app.ts`
- Test: `apps/api/src/modulos/usuarios/{aplicacion,http}/**/*.test.ts`

**Interfaces:** Consume `EnviarCorreo.enviar({ destinatario, asunto, html })`; produce rutas admin para listar, crear, editar, activar y desactivar usuarios.

- [ ] Solicitar aprobacion antes de instalar `nodemailer` y sus tipos.
- [ ] Escribir pruebas con cliente de correo falso: crear usuario genera token de activacion y correo, y usuario desactivado no puede iniciar sesion.
- [ ] Implementar adaptador SMTP desde configuracion cifrada y servicio de usuarios; auditar mutaciones.
- [ ] Proteger `/api/admin/usuarios/*` con `exigirAdmin(contexto)`.
- [ ] Ejecutar pruebas del modulo, typecheck y lint.

### Task 5: Frontend base y retiro funcional de Qlik

**Files:**
- Modify: `apps/web/src/app/{layout-principal,navegacion,router}.tsx`, `apps/web/src/modulos/autenticacion/*`, `apps/web/src/modulos/setup/*`
- Create: `apps/web/src/modulos/usuarios/{api,rutas,pagina-usuarios}.tsx`
- Delete: rutas y pantallas Qlik que ya no tengan equivalente
- Test: `apps/web/src/modulos/autenticacion/**/*.test.tsx`, `apps/web/src/app/navegacion.test.ts`

**Interfaces:** Consume contratos `SesionPublica`, `EstadoConfiguracion` y `UsuarioResumen`.

- [ ] Escribir pruebas de rutas: wizard inicial, login correo/contrasena, menu admin y redireccion de usuario no admin.
- [ ] Sustituir textos, datos de sesion y navegacion sin cambiar clases visuales del header existente.
- [ ] Implementar formularios de wizard, login, restablecimiento y usuarios con errores por campo y feedback existente.
- [ ] Eliminar imports y rutas Qlik que el nuevo router ya no use.
- [ ] Ejecutar `bun run --cwd apps/web test:run`, `bun run typecheck`, `bun run lint` y `bun run build`.
