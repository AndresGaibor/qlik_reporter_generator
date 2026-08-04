# Plataforma de Reportes BigQuery

Aplicación web para definir, ejecutar y descargar reportes CSV sobre un catálogo administrado de BigQuery. La API nunca acepta SQL libre ni transporta los archivos generados: valida identificadores publicados, reserva presupuesto, encola la ejecución y entrega URLs firmadas de Google Cloud Storage.

## Componentes

- **Web:** React, Vite, TanStack Router y TanStack Query.
- **API:** Bun, Hono, Drizzle y PostgreSQL.
- **Worker:** proceso Bun separado con cola persistente en PostgreSQL.
- **Datos:** BigQuery para consultas y Google Cloud Storage privado para resultados.
- **Contratos:** Zod compartido en `packages/contratos`.

## Navegación para agentes y desarrolladores

- `AGENTS.md`: reglas globales y flujo de trabajo.
- `PROJECT_MAP.md`: aplicaciones, módulos, dependencias y consumidores.
- `project-map.json`: el mismo mapa en formato legible por herramientas.
- Cada módulo posee `README.md` y `module.yaml` generados desde el catálogo canónico.

```bash
bun run project:list
bun run project:show api-reportes
bun run project:dependencies api-ejecuciones
bun run project:dependents api-catalogo
bun run agent:boundaries
bun run doctor
```

Para cambiar relaciones o tarjetas, edita `scripts/agent/catalog.ts`, ejecuta
`bun run agent:map` y valida con `bun run agent:check`. El gate
`agent:boundaries` extrae imports, reexports, imports dinámicos, contratos,
entradas públicas y rutas de producción; si el código y el mapa difieren, CI falla
con la relación y la corrección sugerida. No edites manualmente archivos generados.

## Requisitos

- Bun 1.3 o posterior.
- Docker y Docker Compose para el entorno integrado.
- PostgreSQL 17 si se ejecuta sin contenedores.
- Una cuenta de servicio Google con acceso mínimo al proyecto, dataset y bucket configurados.

## Instalación local

```bash
bun install
cp .env.example .env
openssl rand -base64 32
```

Coloca el valor generado en `CIFRADO_CLAVE_PRINCIPAL` y ajusta la conexión PostgreSQL. Después ejecuta:

```bash
bun run db:migrate
bun run dev
```

La web queda disponible en `http://localhost:3847` y la API usa el puerto configurado para desarrollo.

## Configuración inicial

Cuando no existe configuración, abre `/setup` y completa:

1. Proyecto, dataset y bucket de Google Cloud.
2. JSON de la cuenta de servicio.
3. Servidor SMTP y credenciales de envío.
4. Nombre, correo y contraseña del primer administrador.

Los secretos se cifran con AES-256-GCM antes de persistirse. La respuesta pública solo informa si Google y SMTP quedaron configurados.

## Flujo de uso

1. El administrador sincroniza el catálogo del dataset.
2. Publica tablas, define alias y selecciona el campo de fecha.
3. Crea universos opcionales por granularidad diaria, semanal o mensual.
4. Asigna tablas directas y universos a cada usuario.
5. El usuario crea una definición con origen, columnas y rango de fechas.
6. Al ejecutar, la API realiza un dry-run y valida límites por ejecución, día y mes.
7. El worker procesa la cola, genera partes CSV de hasta 1.000.000 de filas y las guarda en GCS.
8. La web obtiene URLs firmadas de 15 minutos y descarga los archivos secuencialmente.

## Comandos de calidad

```bash
bun run test
bun run typecheck
bun run lint
bun run build
bun run db:check
```

`bun run test` separa las pruebas Bun del backend/contratos y las pruebas Vitest del cliente para que los componentes React se ejecuten con jsdom.

## Docker Compose

```bash
cp .env.example .env
# Define CIFRADO_CLAVE_PRINCIPAL y contraseñas seguras.
docker compose up --build
```

Servicios incluidos:

- `postgres`: persistencia y cola.
- `api`: HTTP y migraciones de arranque.
- `worker`: ejecución y exportación.
- `web`: cliente estático servido por Nginx.

El API y PostgreSQL se publican en loopback por defecto. Cambia `HOST_IP` solo cuando exista una política de red definida.

## Seguridad

- Contraseñas con Argon2id.
- Sesiones mediante cookie HTTP-only y SameSite=Lax.
- Tokens de activación/restablecimiento hasheados, de un solo uso y con expiración.
- Secretos Google y SMTP cifrados en reposo.
- Identificadores de consulta tomados exclusivamente del catálogo persistido.
- Fechas enviadas como parámetros tipados.
- Objetos GCS privados y acceso temporal mediante firma V4.
- Retención lógica de 24 horas y regla de ciclo de vida del bucket.
- Mensajes públicos sin credenciales, SQL completo ni detalles internos del proveedor.

## Estructura principal

```text
apps/api/src/
  modulos/
    autenticacion-local/
    configuracion/
    usuarios/
    catalogo/
    universos/
    reportes/
    ejecuciones/
  entradas/
    node.ts
    worker.ts
apps/web/src/modulos/
  autenticacion/
  setup/
  usuarios/
  catalogo/
  universos/
  reportes/
  ejecuciones/
packages/contratos/src/
```

## Recuperación Git

La línea base previa a la reconversión está etiquetada como `pre-bigquery-migration`.

```bash
git reset --hard pre-bigquery-migration
```

Para volver al backend estable anterior a la migración completa del cliente:

```bash
git reset --hard 9241931
```

No ejecutes estos comandos si necesitas conservar cambios locales sin commit.
