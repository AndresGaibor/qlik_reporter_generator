ALTER TABLE "ejecuciones_reportes" ADD COLUMN "intentos_reconciliacion" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "errores_reconciliacion_consecutivos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "ultima_reconciliacion_exitosa_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "ultima_evidencia_remota_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "motivo_bloqueo" text;