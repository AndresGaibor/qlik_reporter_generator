INSERT INTO "datasets_datos" (
  "proyecto_id",
  "dataset",
  "nombre_visible",
  "activo",
  "predeterminado"
)
SELECT
  "proyecto_id",
  "dataset",
  "dataset",
  true,
  NOT EXISTS (
    SELECT 1 FROM "datasets_datos" WHERE "predeterminado" = true
  )
FROM "configuracion"
WHERE NOT EXISTS (
  SELECT 1
  FROM "datasets_datos" AS existente
  WHERE existente."proyecto_id" = "configuracion"."proyecto_id"
    AND existente."dataset" = "configuracion"."dataset"
);

UPDATE "tablas_catalogo" AS tabla
SET "dataset_datos_id" = dataset.id
FROM "datasets_datos" AS dataset
WHERE tabla."dataset_datos_id" IS NULL
  AND dataset."proyecto_id" = tabla."proyecto_id"
  AND dataset."dataset" = tabla."dataset";
