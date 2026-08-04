ALTER TABLE "ejecuciones" DROP CONSTRAINT IF EXISTS "ejecuciones_estado_check";
--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD COLUMN IF NOT EXISTS "trabajo_bigquery_ubicacion" text;
--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD COLUMN IF NOT EXISTS "script_sql" text;
--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD CONSTRAINT "ejecuciones_estado_check" CHECK ("ejecuciones"."estado" IN ('pendiente', 'procesando', 'cancelando', 'cancelada', 'completada', 'fallida'));
