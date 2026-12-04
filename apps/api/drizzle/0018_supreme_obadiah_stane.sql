ALTER TABLE "ejecuciones_reportes" ADD COLUMN "intentos_reconciliacion" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "errores_reconciliacion_consecutivos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "ultima_reconciliacion_exitosa_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "ultima_evidencia_remota_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "motivo_bloqueo" text;--> statement-breakpoint
UPDATE "ejecuciones_reportes"
SET "estado_despacho" = CASE
      WHEN "run_id_qlik" IS NOT NULL THEN 'confirmado'
      WHEN "estado" IN ('completada', 'error', 'detenida') THEN 'rechazado'
      ELSE 'resultado_desconocido'
    END,
    "estado_reconciliacion" = CASE
      WHEN "run_id_qlik" IS NOT NULL THEN 'pendiente'
      WHEN "estado" IN ('completada', 'error', 'detenida') THEN 'actualizado'
      ELSE 'requiere_revision'
    END,
    "motivo_bloqueo" = CASE
      WHEN "run_id_qlik" IS NULL
        AND "estado" NOT IN ('completada', 'error', 'detenida')
      THEN 'MIGRACION_ESTADO_DESCONOCIDO'
      ELSE NULL
    END;
