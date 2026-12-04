CREATE TABLE "estado_integraciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organizacion_id" uuid NOT NULL,
	"tenant_qlik_id" uuid NOT NULL,
	"integracion" text NOT NULL,
	"configuracion_id" text,
	"version_configuracion" text,
	"nivel" integer DEFAULT 2 NOT NULL,
	"alcance" text NOT NULL,
	"estado" text NOT NULL,
	"resultado_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"capacidades_verificadas" text[] DEFAULT '{}' NOT NULL,
	"capacidades_no_verificadas" text[] DEFAULT '{}' NOT NULL,
	"codigo_error" text,
	"incidente_id" uuid,
	"duracion_ms" integer DEFAULT 0 NOT NULL,
	"verificado_en" timestamp DEFAULT now() NOT NULL,
	"actualizado_en" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "uq_estado_integracion_tenant" UNIQUE("tenant_qlik_id","integracion"),
	CONSTRAINT "estado_integraciones_integracion_check" CHECK ("estado_integraciones"."integracion" IN ('postgres', 'qlik', 'qlik_automate', 'talend_pat', 'talend_service_account', 'bigquery', 'gcs', 'motor')),
	CONSTRAINT "estado_integraciones_nivel_check" CHECK ("estado_integraciones"."nivel" IN (1, 2, 3))
);
--> statement-breakpoint
CREATE TABLE "motor_instancias" (
	"id" text PRIMARY KEY NOT NULL,
	"version" text DEFAULT '1' NOT NULL,
	"iniciado_en" timestamp DEFAULT now() NOT NULL,
	"ultimo_latido" timestamp DEFAULT now() NOT NULL,
	"actualizado_en" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "estado_integraciones" ADD CONSTRAINT "estado_integraciones_organizacion_id_organizaciones_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizaciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "estado_integraciones" ADD CONSTRAINT "estado_integraciones_tenant_qlik_id_tenants_qlik_id_fk" FOREIGN KEY ("tenant_qlik_id") REFERENCES "public"."tenants_qlik"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_estado_integraciones_tenant" ON "estado_integraciones" USING btree ("organizacion_id","tenant_qlik_id");