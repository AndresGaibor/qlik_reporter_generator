import { z } from "zod";
const opcional = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().optional(),
);
const esquema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  FRONTEND_URL: z.string().url().default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1),
  CIFRADO_CLAVE_PRINCIPAL: z.string().min(1),
  WORKER_INTERVALO_MS: z.coerce.number().int().min(250).default(2000),
  GOOGLE_SIGNED_URL_MINUTOS: z.coerce.number().int().min(1).max(60).default(15),
  LOG_LEVEL: opcional,
});
export type ConfiguracionAplicacion = z.infer<typeof esquema>;
export function cargarConfiguracion(
  valores: Record<string, string | undefined> = process.env,
): ConfiguracionAplicacion {
  return esquema.parse(valores);
}
