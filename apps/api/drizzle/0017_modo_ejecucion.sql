ALTER TABLE "ejecuciones_reportes" ADD COLUMN "modo_ejecucion" text DEFAULT 'qlik_automate' NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "ejecucion_id_talend" text;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "configuracion_ejecutor_id" text;--> statement-breakpoint
ALTER TABLE "tenants_qlik" ADD COLUMN "modo_ejecucion" text DEFAULT 'qlik_automate' NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD CONSTRAINT "ejecuciones_reportes_modo_ejecucion_check" CHECK ("ejecuciones_reportes"."modo_ejecucion" IN ('qlik_automate', 'talend_api'));--> statement-breakpoint
ALTER TABLE "tenants_qlik" ADD CONSTRAINT "tenants_modo_ejecucion_check" CHECK ("tenants_qlik"."modo_ejecucion" IN ('qlik_automate', 'talend_api'));