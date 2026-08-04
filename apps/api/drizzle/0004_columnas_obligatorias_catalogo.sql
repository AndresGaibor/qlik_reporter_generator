ALTER TABLE "tablas_catalogo"
ADD COLUMN "columnas_obligatorias" jsonb DEFAULT '[]'::jsonb NOT NULL;

UPDATE "tablas_catalogo"
SET "columnas_obligatorias" = jsonb_build_array("campo_fecha")
WHERE "campo_fecha" IS NOT NULL;

UPDATE "tablas_catalogo" AS tabla
SET
  "campo_fecha" = 'Fecha',
  "columnas_obligatorias" = '["Fecha", "COD_UOP", "Codigo_de_Barras"]'::jsonb,
  "actualizada_en" = now()
WHERE tabla."tabla" = 'VENTAS_COMERCIAL_DIARIAS_D'
  AND EXISTS (
    SELECT 1 FROM "columnas_catalogo" columna
    WHERE columna."tabla_id" = tabla."id" AND columna."nombre" = 'Fecha'
  )
  AND EXISTS (
    SELECT 1 FROM "columnas_catalogo" columna
    WHERE columna."tabla_id" = tabla."id" AND columna."nombre" = 'COD_UOP'
  )
  AND EXISTS (
    SELECT 1 FROM "columnas_catalogo" columna
    WHERE columna."tabla_id" = tabla."id" AND columna."nombre" = 'Codigo_de_Barras'
  );
