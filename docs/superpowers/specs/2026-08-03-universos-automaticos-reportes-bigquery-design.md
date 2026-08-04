---
titulo: Universos automáticos y formulario profesional de reportes
identificador: DIS-BQ-UNIVERSOS-001
tipo: diseño
estado: en-revision
version: 1.0.0
propietario: Equipo de Desarrollo
audiencia:
  - desarrollo
  - producto
  - operaciones
creado: 2026-08-03
ultima_revision: 2026-08-03
proxima_revision: 2026-11-03
fuente_de_verdad: true
confidencialidad: interna
relacionados:
  - ../plans/2026-08-03-catalogo-seleccion-tablas-bigquery.md
---

# Universos automáticos y formulario profesional de reportes

## Objetivo

Permitir que un administrador agrupe manualmente varias tablas publicadas de
una misma familia y que la aplicación calcule automáticamente columnas comunes,
columnas específicas y la mejor tabla para cada combinación de columnas de un
reporte.

## Creación del universo

El administrador selecciona dos o más tablas publicadas. No selecciona una
granularidad ni introduce columnas distintivas manualmente.

Para las tablas seleccionadas, el backend calcula:

- **Columnas comunes:** intersección de los nombres de columnas de todas las
  tablas.
- **Columnas específicas:** columnas de la unión que no están presentes en
  todas las tablas, conservando la pertenencia por tabla.
- **Tabla de mayor detalle:** tabla con mayor cantidad de columnas; los empates
  se resuelven de forma determinista por identificador.
- **Orden de resolución:** tablas ordenadas de mayor a menor cantidad de
  columnas.

La UI mostrará las tablas seleccionadas y una vista de comparación de columnas
antes de guardar. `universo_tablas` conservará las relaciones y
`universo_columnas` conservará las columnas calculadas que distinguen la
familia.

## Resolución de reportes

Para una fuente de tipo universo:

1. La vista previa comienza con la tabla de mayor detalle.
2. El usuario selecciona columnas desde la unión visible de columnas.
3. Al ejecutar o validar el reporte, el backend recorre las tablas ordenadas.
4. Selecciona la primera tabla que contiene todas las columnas solicitadas y
   un campo de fecha válido.
5. Si ninguna tabla es compatible, rechaza la ejecución con un error de
   validación; nunca genera SQL con columnas inexistentes.

La resolución se ejecuta nuevamente en backend al ejecutar el reporte para que
la autorización no dependa de la UI ni de un valor enviado por el cliente.

## Formulario de reportes

El formulario usa un único selector **Tipo de fuente** con dos grupos:

- **Tablas publicadas:** solo tablas que no pertenecen a un universo visible.
- **Universos:** universos asignados al usuario.

El selector de fechas será un calendario de rango. La selección de columnas
será una tabla visual con checkbox, búsqueda, nombre de columna, tipo BigQuery y
acciones para seleccionar o deseleccionar las columnas visibles.

## Validación y seguridad

- El backend valida que todas las tablas del universo estén publicadas.
- El backend valida que el usuario tenga permiso sobre el universo o tabla.
- Se validan nombres de columnas contra metadata de catálogo, nunca contra
  texto libre sin cotejo.
- Los identificadores BigQuery se escapan y validan antes de construir SQL.
- Las fechas se envían como parámetros de consulta.
- La tabla seleccionada se resuelve en backend en cada ejecución.

## Costos BigQuery

La creación del universo y la selección de columnas usan metadata almacenada en
el catálogo local. No ejecutan consultas de datos ni `createQueryJob`.

La ejecución de reportes sí realiza dry-run y consulta real de BigQuery, por lo
que conserva la estimación de bytes y los límites de presupuesto existentes.

## Estados de error

- Menos de dos tablas seleccionadas: no se permite crear el universo.
- Tablas no publicadas o duplicadas: se rechaza la operación.
- Columnas incompatibles con todas las tablas: se rechaza el reporte con la
  lista de columnas no resolubles.
- Sin campo de fecha válido: se rechaza la ejecución.

## Evidencia y límites del diseño

> Estado: PROPUESTO

El orden por cantidad de columnas se usa como aproximación determinista del
nivel de detalle. Si el negocio necesita una jerarquía distinta a “más columnas
