CREATE TABLE "trabajos_ejecucion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacion_id" uuid NOT NULL,
	"tenant_qlik_id" uuid NOT NULL,
	"ejecucion_reporte_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"max_intentos" integer DEFAULT 5 NOT NULL,
	"disponible_en" timestamp DEFAULT now() NOT NULL,
	"lease_hasta" timestamp,
	"lease_propietario" text,
	"version_reserva" integer DEFAULT 0 NOT NULL,
	"ultimo_error_codigo" text,
	"ultimo_error_mensaje" text,
	"creado_en" timestamp DEFAULT now() NOT NULL,
	"actualizado_en" timestamp DEFAULT now() NOT NULL,
	"finalizado_en" timestamp,
	CONSTRAINT "uq_trabajo_ejecucion_tipo" UNIQUE("ejecucion_reporte_id","tipo"),
	CONSTRAINT "trabajos_ejecucion_tipo_check" CHECK ("trabajos_ejecucion"."tipo" IN ('despacho', 'reconciliacion', 'cancelacion')),
	CONSTRAINT "trabajos_ejecucion_estado_check" CHECK ("trabajos_ejecucion"."estado" IN ('pendiente', 'reservado', 'finalizado', 'fallido', 'bloqueado')),
	CONSTRAINT "trabajos_ejecucion_intentos_check" CHECK ("trabajos_ejecucion"."intentos" >= 0 AND "trabajos_ejecucion"."max_intentos" > 0)
);
--> statement-breakpoint
ALTER TABLE "automatizaciones_personales_qlik" ADD COLUMN IF NOT EXISTS "contrato_version" integer;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "estado_despacho" text DEFAULT 'pendiente' NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "estado_reconciliacion" text DEFAULT 'pendiente' NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "clave_idempotencia" text;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "hash_solicitud" text;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "intentos_despacho" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "despacho_iniciado_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "proxima_reconciliacion_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "ultima_reconciliacion_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "reconciliacion_error" text;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "referencia_diagnostico" text;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "version_registro" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "worker_reservado_en" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "worker_lease_hasta" timestamp;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "contrato_worker_json" jsonb;--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD COLUMN "cancelacion_detalle_json" jsonb;--> statement-breakpoint
ALTER TABLE "trabajos_ejecucion" ADD CONSTRAINT "trabajos_ejecucion_organizacion_id_organizaciones_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos_ejecucion" ADD CONSTRAINT "trabajos_ejecucion_tenant_qlik_id_tenants_qlik_id_fk" FOREIGN KEY ("tenant_qlik_id") REFERENCES "public"."tenants_qlik"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trabajos_ejecucion" ADD CONSTRAINT "trabajos_ejecucion_ejecucion_reporte_id_ejecuciones_reportes_id_fk" FOREIGN KEY ("ejecucion_reporte_id") REFERENCES "public"."ejecuciones_reportes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_trabajos_ejecucion_pendientes" ON "trabajos_ejecucion" USING btree ("estado","disponible_en");--> statement-breakpoint
CREATE INDEX "idx_trabajos_ejecucion_tenant" ON "trabajos_ejecucion" USING btree ("organizacion_id","tenant_qlik_id","estado");--> statement-breakpoint
CREATE INDEX "idx_ejecuciones_reportes_despacho_pendiente" ON "ejecuciones_reportes" USING btree ("estado_despacho","creado_en");--> statement-breakpoint
CREATE INDEX "idx_ejecuciones_reportes_reconciliacion_pendiente" ON "ejecuciones_reportes" USING btree ("estado_reconciliacion","proxima_reconciliacion_en");--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD CONSTRAINT "ejecuciones_reportes_estado_despacho_check" CHECK ("ejecuciones_reportes"."estado_despacho" IN ('pendiente', 'reservado', 'preparando_worker', 'enviando', 'confirmado', 'resultado_desconocido', 'rechazado'));--> statement-breakpoint
ALTER TABLE "ejecuciones_reportes" ADD CONSTRAINT "ejecuciones_reportes_estado_reconciliacion_check" CHECK ("ejecuciones_reportes"."estado_reconciliacion" IN ('pendiente', 'actualizado', 'reintentando', 'bloqueado_credenciales', 'requiere_revision'));