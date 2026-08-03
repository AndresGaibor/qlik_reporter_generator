-- Migración deliberadamente destructiva: reemplaza el modelo Qlik anterior.
DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
--> statement-breakpoint
CREATE TABLE "archivos_ejecucion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ejecucion_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"objeto" text NOT NULL,
	"bytes" bigint NOT NULL,
	"filas" bigint NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "archivos_ejecucion_objeto_unique" UNIQUE("objeto")
);
--> statement-breakpoint
CREATE TABLE "auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid,
	"accion" text NOT NULL,
	"entidad" text NOT NULL,
	"entidad_id" text,
	"datos" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ip" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "columnas_catalogo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tabla_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"modo" text NOT NULL,
	"descripcion" text,
	"ordinal" integer NOT NULL,
	CONSTRAINT "columnas_catalogo_tabla_nombre_unique" UNIQUE("tabla_id","nombre")
);
--> statement-breakpoint
CREATE TABLE "configuracion" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"singleton" boolean DEFAULT true NOT NULL,
	"proyecto_id" text NOT NULL,
	"dataset" text NOT NULL,
	"bucket" text NOT NULL,
	"google_json_cifrado" text NOT NULL,
	"google_json_iv" text NOT NULL,
	"google_json_tag" text NOT NULL,
	"smtp_host" text NOT NULL,
	"smtp_puerto" integer NOT NULL,
	"smtp_tls" boolean DEFAULT true NOT NULL,
	"smtp_usuario" text NOT NULL,
	"smtp_contrasena_cifrada" text NOT NULL,
	"smtp_contrasena_iv" text NOT NULL,
	"smtp_contrasena_tag" text NOT NULL,
	"smtp_remitente" text NOT NULL,
	"limite_ejecucion_micros" bigint DEFAULT 5000000 NOT NULL,
	"limite_mensual_micros" bigint DEFAULT 100000000 NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "configuracion_singleton_unique" UNIQUE("singleton"),
	CONSTRAINT "configuracion_singleton_check" CHECK ("configuracion"."singleton" = true)
);
--> statement-breakpoint
CREATE TABLE "ejecuciones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporte_id" uuid NOT NULL,
	"usuario_id" uuid NOT NULL,
	"estado" text DEFAULT 'pendiente' NOT NULL,
	"bytes_estimados" bigint NOT NULL,
	"costo_micros" bigint NOT NULL,
	"reserva_micros" bigint NOT NULL,
	"consulta_hash" text NOT NULL,
	"trabajo_bigquery_id" text,
	"tabla_temporal" text,
	"filas" bigint,
	"intentos" integer DEFAULT 0 NOT NULL,
	"reclamada_en" timestamp with time zone,
	"error" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"iniciada_en" timestamp with time zone,
	"completada_en" timestamp with time zone,
	CONSTRAINT "ejecuciones_estado_check" CHECK ("ejecuciones"."estado" IN ('pendiente', 'procesando', 'completada', 'fallida'))
);
--> statement-breakpoint
CREATE TABLE "permisos_usuario_tablas" (
	"usuario_id" uuid NOT NULL,
	"tabla_id" uuid NOT NULL,
	CONSTRAINT "permisos_usuario_tablas_usuario_id_tabla_id_pk" PRIMARY KEY("usuario_id","tabla_id")
);
--> statement-breakpoint
CREATE TABLE "permisos_usuario_universos" (
	"usuario_id" uuid NOT NULL,
	"universo_id" uuid NOT NULL,
	CONSTRAINT "permisos_usuario_universos_usuario_id_universo_id_pk" PRIMARY KEY("usuario_id","universo_id")
);
--> statement-breakpoint
CREATE TABLE "reportes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"propietario_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"origen_tipo" text NOT NULL,
	"tabla_id" uuid,
	"universo_id" uuid,
	"granularidad" text,
	"columnas" jsonb NOT NULL,
	"rango_desde" timestamp with time zone NOT NULL,
	"rango_hasta" timestamp with time zone NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reportes_origen_check" CHECK (("reportes"."origen_tipo" = 'tabla' AND "reportes"."tabla_id" IS NOT NULL AND "reportes"."universo_id" IS NULL) OR ("reportes"."origen_tipo" = 'universo' AND "reportes"."universo_id" IS NOT NULL AND "reportes"."tabla_id" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "roles_nombre_unique" UNIQUE("nombre"),
	CONSTRAINT "roles_nombre_check" CHECK ("roles"."nombre" IN ('admin', 'usuario'))
);
--> statement-breakpoint
CREATE TABLE "sesiones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"revocada_en" timestamp with time zone,
	"ip" text,
	"agente_usuario" text,
	"creada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sesiones_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "tablas_catalogo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identificador" text NOT NULL,
	"proyecto_id" text NOT NULL,
	"dataset" text NOT NULL,
	"tabla" text NOT NULL,
	"alias" text NOT NULL,
	"descripcion" text,
	"campo_fecha" text,
	"publicada" boolean DEFAULT false NOT NULL,
	"sincronizada_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizada_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tablas_catalogo_identificador_unique" UNIQUE("identificador")
);
--> statement-breakpoint
CREATE TABLE "tokens_contrasena" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"token_hash" text NOT NULL,
	"expira_en" timestamp with time zone NOT NULL,
	"usado_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tokens_contrasena_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "tokens_contrasena_tipo_check" CHECK ("tokens_contrasena"."tipo" IN ('activacion', 'restablecimiento'))
);
--> statement-breakpoint
CREATE TABLE "universo_columnas" (
	"universo_id" uuid NOT NULL,
	"nombre_columna" text NOT NULL,
	CONSTRAINT "universo_columnas_universo_id_nombre_columna_pk" PRIMARY KEY("universo_id","nombre_columna")
);
--> statement-breakpoint
CREATE TABLE "universo_tablas" (
	"universo_id" uuid NOT NULL,
	"tabla_id" uuid NOT NULL,
	"granularidad" text NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "universo_tablas_universo_id_tabla_id_pk" PRIMARY KEY("universo_id","tabla_id"),
	CONSTRAINT "universo_tablas_granularidad_check" CHECK ("universo_tablas"."granularidad" IN ('diaria', 'semanal', 'mensual'))
);
--> statement-breakpoint
CREATE TABLE "universos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"activo" boolean DEFAULT true NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "universos_nombre_unique" UNIQUE("nombre")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rol_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"correo" text NOT NULL,
	"contrasena_hash" text NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"limite_dolares_diarios_micros" bigint,
	"ultimo_acceso_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usuarios_correo_unique" UNIQUE("correo")
);
--> statement-breakpoint
ALTER TABLE "archivos_ejecucion" ADD CONSTRAINT "archivos_ejecucion_ejecucion_id_ejecuciones_id_fk" FOREIGN KEY ("ejecucion_id") REFERENCES "public"."ejecuciones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "columnas_catalogo" ADD CONSTRAINT "columnas_catalogo_tabla_id_tablas_catalogo_id_fk" FOREIGN KEY ("tabla_id") REFERENCES "public"."tablas_catalogo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD CONSTRAINT "ejecuciones_reporte_id_reportes_id_fk" FOREIGN KEY ("reporte_id") REFERENCES "public"."reportes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ejecuciones" ADD CONSTRAINT "ejecuciones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permisos_usuario_tablas" ADD CONSTRAINT "permisos_usuario_tablas_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permisos_usuario_tablas" ADD CONSTRAINT "permisos_usuario_tablas_tabla_id_tablas_catalogo_id_fk" FOREIGN KEY ("tabla_id") REFERENCES "public"."tablas_catalogo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permisos_usuario_universos" ADD CONSTRAINT "permisos_usuario_universos_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permisos_usuario_universos" ADD CONSTRAINT "permisos_usuario_universos_universo_id_universos_id_fk" FOREIGN KEY ("universo_id") REFERENCES "public"."universos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_propietario_id_usuarios_id_fk" FOREIGN KEY ("propietario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_tabla_id_tablas_catalogo_id_fk" FOREIGN KEY ("tabla_id") REFERENCES "public"."tablas_catalogo"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reportes" ADD CONSTRAINT "reportes_universo_id_universos_id_fk" FOREIGN KEY ("universo_id") REFERENCES "public"."universos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesiones" ADD CONSTRAINT "sesiones_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tokens_contrasena" ADD CONSTRAINT "tokens_contrasena_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universo_columnas" ADD CONSTRAINT "universo_columnas_universo_id_universos_id_fk" FOREIGN KEY ("universo_id") REFERENCES "public"."universos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universo_tablas" ADD CONSTRAINT "universo_tablas_universo_id_universos_id_fk" FOREIGN KEY ("universo_id") REFERENCES "public"."universos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "universo_tablas" ADD CONSTRAINT "universo_tablas_tabla_id_tablas_catalogo_id_fk" FOREIGN KEY ("tabla_id") REFERENCES "public"."tablas_catalogo"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_rol_id_roles_id_fk" FOREIGN KEY ("rol_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "archivos_ejecucion_idx" ON "archivos_ejecucion" USING btree ("ejecucion_id");--> statement-breakpoint
CREATE INDEX "auditoria_entidad_idx" ON "auditoria" USING btree ("entidad","entidad_id");--> statement-breakpoint
CREATE INDEX "auditoria_fecha_idx" ON "auditoria" USING btree ("creada_en");--> statement-breakpoint
CREATE INDEX "columnas_catalogo_tabla_idx" ON "columnas_catalogo" USING btree ("tabla_id");--> statement-breakpoint
CREATE INDEX "ejecuciones_pendientes_idx" ON "ejecuciones" USING btree ("estado","creada_en");--> statement-breakpoint
CREATE INDEX "ejecuciones_usuario_fecha_idx" ON "ejecuciones" USING btree ("usuario_id","creada_en");--> statement-breakpoint
CREATE INDEX "reportes_propietario_idx" ON "reportes" USING btree ("propietario_id");--> statement-breakpoint
CREATE INDEX "sesiones_usuario_idx" ON "sesiones" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "sesiones_expira_idx" ON "sesiones" USING btree ("expira_en");--> statement-breakpoint
CREATE INDEX "tokens_contrasena_usuario_idx" ON "tokens_contrasena" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_correo_lower_unique" ON "usuarios" USING btree (lower("correo"));