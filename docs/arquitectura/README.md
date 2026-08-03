# Arquitectura

La solución es un monolito modular con cliente web, API HTTP, worker persistente y PostgreSQL. BigQuery ejecuta consultas autorizadas y Google Cloud Storage conserva temporalmente los CSV privados.

## Flujo principal

1. Un administrador sincroniza metadatos del dataset configurado.
2. El catálogo persiste identificadores, columnas, alias y campo de fecha.
3. Los permisos directos y por universo determinan los orígenes visibles de cada usuario.
4. Una definición de reporte guarda origen lógico, columnas y rango; no ejecuta consultas.
5. La acción de ejecutar reconstruye SQL desde el catálogo, usa parámetros de fecha y realiza dry-run.
6. La misma transacción reserva presupuesto y crea una ejecución pendiente.
7. El worker reclama el trabajo con bloqueo PostgreSQL, consulta BigQuery y transmite partes CSV a GCS.
8. El navegador solicita un manifiesto autorizado y descarga directamente desde URLs firmadas.

## Límites de contexto

- El cliente nunca envía SQL ni identificadores físicos arbitrarios.
- La API nunca almacena ni retransmite contenido CSV.
- PostgreSQL conserva definiciones, estados, costos, auditoría y metadatos de archivos.
- Cada parte contiene como máximo 1.000.000 de filas de datos y su propio encabezado.
- Los objetos son privados; la firma temporal no extiende su fecha de retención.

## Módulos

- `configuracion`: credenciales cifradas, SMTP y límites globales.
- `autenticacion-local`: contraseñas, sesiones y recuperación.
- `usuarios`: roles, activación, límites y estado.
- `catalogo`: sincronización, publicación y permisos directos.
- `universos`: agrupación por granularidad y permisos.
- `reportes`: definiciones seguras y propiedad.
- `ejecuciones`: dry-run, presupuesto, cola, exportación y descargas.
