CREATE TABLE IF NOT EXISTS "estado_worker" (
	"id" integer PRIMARY KEY NOT NULL,
	"estado" text DEFAULT 'activo' NOT NULL,
	"ultimo_latido" timestamp with time zone,
	"error" text
);
