# Despliegue con contenedores

## Variables obligatorias

- `DATABASE_URL`
- `CIFRADO_CLAVE_PRINCIPAL`
- `FRONTEND_URL`
- credenciales PostgreSQL seguras

Las referencias Google y SMTP se registran cifradas desde la aplicación, no como variables del contenedor.

## Inicio

```bash
cp .env.example .env
# Ajusta secretos, host y puertos.
docker compose up --build -d
```

Compose inicia `postgres`, `api`, `worker` y `web`. La API aplica migraciones al arrancar y expone `/api/salud` para el healthcheck.

## Controles previos a producción

- Mantener PostgreSQL y API en una red privada o loopback.
- Usar HTTPS en el proxy frontal y `NODE_ENV=production`.
- Conceder a la cuenta Google solo lectura de metadatos/consultas y escritura/firma en el bucket requerido.
- Configurar copia de seguridad de PostgreSQL.
- Confirmar la regla de ciclo de vida del bucket y el reloj de los hosts.
- Ejecutar todos los gates antes de construir imágenes definitivas.
