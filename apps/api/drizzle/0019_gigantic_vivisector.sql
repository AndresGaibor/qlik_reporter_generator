CREATE TABLE "eventos_incidente" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"incidente_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"codigo" text,
	"resultado" text,
	"etapa" text,
	"estado_http_proveedor" integer,
	"id_solicitud" text,
	"id_solicitud_proveedor" text,
	"actor_tipo" text DEFAULT 'sistema' NOT NULL,
	"actor_id" uuid,
	"intento" integer,
	"duracion_ms" integer,
	"detalle_sanitizado" jsonb,
	"creado_en" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "eventos_incidente_tipo_check" CHECK ("eventos_incidente"."tipo" IN ('ocurrencia', 'reconocimiento', 'accion', 'cierre', 'reapertura')),
	CONSTRAINT "eventos_incidente_actor_check" CHECK ("eventos_incidente"."actor_tipo" IN ('sistema', 'usuario', 'administrador')),
	CONSTRAINT "eventos_incidente_duracion_check" CHECK ("eventos_incidente"."duracion_ms" IS NULL OR "eventos_incidente"."duracion_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "incidentes_operativos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"referencia_publica" text NOT NULL,
	"organizacion_id" uuid,
	"tenant_qlik_id" uuid,
	"servicio" text NOT NULL,
	"operacion" text NOT NULL,
	"etapa" text,
	"codigo" text NOT NULL,
	"categoria" text NOT NULL,
	"severidad" text NOT NULL,
	"estado" text DEFAULT 'abierto' NOT NULL,
	"entidad_tipo" text,
	"entidad_id" text,
	"ejecucion_id" uuid,
	"usuario_id" uuid,
	"huella_agrupacion" text NOT NULL,
	"cantidad_ocurrencias" integer DEFAULT 1 NOT NULL,
	"primera_ocurrencia_en" timestamp DEFAULT now() NOT NULL,
	"ultima_ocurrencia_en" timestamp DEFAULT now() NOT NULL,
	"ultimo_diagnostico" jsonb,
	"reconocido_por" uuid,
	"reconocido_en" timestamp,
	"resuelto_por" uuid,
	"resuelto_en" timestamp,
	"motivo_resolucion" text,
	"cierre_tipo" text,
	"creado_en" timestamp DEFAULT now() NOT NULL,
	"actualizado_en" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "incidentes_operativos_referencia_publica_unique" UNIQUE("referencia_publica"),
	CONSTRAINT "incidentes_operativos_huella_agrupacion_unique" UNIQUE("huella_agrupacion"),
	CONSTRAINT "incidentes_servicio_check" CHECK ("incidentes_operativos"."servicio" IN ('autenticacion', 'qlik_oauth', 'qlik_automate', 'talend', 'bigquery', 'almacenamiento', 'motor_ejecuciones', 'aplicacion')),
	CONSTRAINT "incidentes_categoria_check" CHECK ("incidentes_operativos"."categoria" IN ('autenticacion', 'autorizacion', 'configuracion', 'conectividad', 'limite_solicitudes', 'incompatibilidad', 'validacion', 'concurrencia', 'persistencia', 'procesamiento', 'almacenamiento', 'resultado_desconocido')),
	CONSTRAINT "incidentes_severidad_check" CHECK ("incidentes_operativos"."severidad" IN ('advertencia', 'error', 'critica')),
	CONSTRAINT "incidentes_estado_check" CHECK ("incidentes_operativos"."estado" IN ('abierto', 'reconocido', 'en_recuperacion', 'requiere_revision', 'resuelto')),
	CONSTRAINT "incidentes_cierre_check" CHECK ("incidentes_operativos"."cierre_tipo" IS NULL OR "incidentes_operativos"."cierre_tipo" IN ('recuperacion', 'administrativo'))
);
--> statement-breakpoint
CREATE TABLE "intentos_autenticacion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"referencia_publica" text NOT NULL,
	"organizacion_id" uuid,
	"tenant_qlik_id" uuid,
	"usuario_id" uuid,
	"correo_declarado" text,
	"metodo" text NOT NULL,
	"proposito" text DEFAULT 'login' NOT NULL,
	"resultado" text DEFAULT 'pendiente' NOT NULL,
	"etapa_fallo" text,
	"codigo_error" text,
	"estado_http_proveedor" integer,
	"id_solicitud" text,
	"iniciado_en" timestamp DEFAULT now() NOT NULL,
	"finalizado_en" timestamp,
	"duracion_ms" integer,
	CONSTRAINT "intentos_autenticacion_referencia_publica_unique" UNIQUE("referencia_publica"),
	CONSTRAINT "intentos_auth_resultado_check" CHECK ("intentos_autenticacion"."resultado" IN ('pendiente', 'exitoso', 'fallido', 'denegado', 'cancelado', 'expirado', 'abandonado')),
	CONSTRAINT "intentos_auth_duracion_check" CHECK ("intentos_autenticacion"."duracion_ms" IS NULL OR "intentos_autenticacion"."duracion_ms" >= 0)
);
--> statement-breakpoint
ALTER TABLE "auditoria_eventos" ADD COLUMN "tenant_qlik_id" uuid;--> statement-breakpoint
ALTER TABLE "eventos_incidente" ADD CONSTRAINT "eventos_incidente_incidente_id_incidentes_operativos_id_fk" FOREIGN KEY ("incidente_id") REFERENCES "public"."incidentes_operativos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos_incidente" ADD CONSTRAINT "eventos_incidente_actor_id_usuarios_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidentes_operativos" ADD CONSTRAINT "incidentes_operativos_organizacion_id_organizaciones_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizaciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidentes_operativos" ADD CONSTRAINT "incidentes_operativos_tenant_qlik_id_tenants_qlik_id_fk" FOREIGN KEY ("tenant_qlik_id") REFERENCES "public"."tenants_qlik"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidentes_operativos" ADD CONSTRAINT "incidentes_operativos_ejecucion_id_ejecuciones_reportes_id_fk" FOREIGN KEY ("ejecucion_id") REFERENCES "public"."ejecuciones_reportes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidentes_operativos" ADD CONSTRAINT "incidentes_operativos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidentes_operativos" ADD CONSTRAINT "incidentes_operativos_reconocido_por_usuarios_id_fk" FOREIGN KEY ("reconocido_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incidentes_operativos" ADD CONSTRAINT "incidentes_operativos_resuelto_por_usuarios_id_fk" FOREIGN KEY ("resuelto_por") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intentos_autenticacion" ADD CONSTRAINT "intentos_autenticacion_organizacion_id_organizaciones_id_fk" FOREIGN KEY ("organizacion_id") REFERENCES "public"."organizaciones"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intentos_autenticacion" ADD CONSTRAINT "intentos_autenticacion_tenant_qlik_id_tenants_qlik_id_fk" FOREIGN KEY ("tenant_qlik_id") REFERENCES "public"."tenants_qlik"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "intentos_autenticacion" ADD CONSTRAINT "intentos_autenticacion_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_eventos_incidente_fecha" ON "eventos_incidente" USING btree ("incidente_id","creado_en");--> statement-breakpoint
CREATE INDEX "idx_incidentes_scope_fecha" ON "incidentes_operativos" USING btree ("organizacion_id","tenant_qlik_id","creado_en");--> statement-breakpoint
CREATE INDEX "idx_incidentes_estado_severidad" ON "incidentes_operativos" USING btree ("estado","severidad","ultima_ocurrencia_en");--> statement-breakpoint
CREATE INDEX "idx_incidentes_referencia" ON "incidentes_operativos" USING btree ("referencia_publica");--> statement-breakpoint
CREATE INDEX "idx_incidentes_ejecucion" ON "incidentes_operativos" USING btree ("ejecucion_id");--> statement-breakpoint
CREATE INDEX "idx_intentos_auth_scope_fecha" ON "intentos_autenticacion" USING btree ("organizacion_id","tenant_qlik_id","iniciado_en");--> statement-breakpoint
CREATE INDEX "idx_intentos_auth_resultado" ON "intentos_autenticacion" USING btree ("resultado","iniciado_en");--> statement-breakpoint
CREATE INDEX "idx_intentos_auth_referencia" ON "intentos_autenticacion" USING btree ("referencia_publica");--> statement-breakpoint
ALTER TABLE "auditoria_eventos" ADD CONSTRAINT "auditoria_eventos_tenant_qlik_id_tenants_qlik_id_fk" FOREIGN KEY ("tenant_qlik_id") REFERENCES "public"."tenants_qlik"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_auditoria_tenant_fecha" ON "auditoria_eventos" USING btree ("tenant_qlik_id","creado_en");