CREATE TABLE IF NOT EXISTS "estado_worker" (
	"id" integer PRIMARY KEY NOT NULL,
	"estado" text DEFAULT 'activo' NOT NULL,
	"ultimo_latido" timestamp with time zone,
	"error" text
);
--> statement-breakpoint
ALTER TABLE "ejecuciones" DROP CONSTRAINT IF EXISTS "ejecuciones_estado_check";--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD COLUMN IF NOT EXISTS "trabajo_bigquery_ubicacion" text;--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD COLUMN IF NOT EXISTS "script_sql" text;--> statement-breakpoint
ALTER TABLE "tablas_catalogo" ADD COLUMN IF NOT EXISTS "columnas_obligatorias" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD CONSTRAINT "ejecuciones_estado_check" CHECK ("ejecuciones"."estado" IN ('pendiente', 'procesando', 'cancelando', 'cancelada', 'completada', 'fallida'));
