CREATE TABLE "datasets_datos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"proyecto_id" text NOT NULL,
	"dataset" text NOT NULL,
	"nombre_visible" text NOT NULL,
	"ubicacion" text,
	"activo" boolean DEFAULT true NOT NULL,
	"predeterminado" boolean DEFAULT false NOT NULL,
	"ultima_validacion" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "datasets_datos_proyecto_dataset_unique" UNIQUE("proyecto_id","dataset")
);
--> statement-breakpoint
INSERT INTO "datasets_datos" ("proyecto_id", "dataset", "nombre_visible", "activo", "predeterminado")
SELECT "proyecto_id", "dataset", "dataset", true, true
FROM "configuracion"
ON CONFLICT ("proyecto_id", "dataset") DO NOTHING;
--> statement-breakpoint
ALTER TABLE "tablas_catalogo" ADD COLUMN "dataset_datos_id" uuid;
--> statement-breakpoint
UPDATE "tablas_catalogo" AS tabla
SET "dataset_datos_id" = dataset.id
FROM "datasets_datos" AS dataset
WHERE dataset."proyecto_id" = tabla."proyecto_id"
  AND dataset."dataset" = tabla."dataset";--> statement-breakpoint
CREATE UNIQUE INDEX "datasets_datos_predeterminado_unique" ON "datasets_datos" USING btree ("predeterminado") WHERE "datasets_datos"."predeterminado" = true;--> statement-breakpoint
CREATE INDEX "datasets_datos_activo_idx" ON "datasets_datos" USING btree ("activo");--> statement-breakpoint
ALTER TABLE "tablas_catalogo" ADD CONSTRAINT "tablas_catalogo_dataset_datos_id_datasets_datos_id_fk" FOREIGN KEY ("dataset_datos_id") REFERENCES "public"."datasets_datos"("id") ON DELETE restrict ON UPDATE no action;