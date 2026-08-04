import { join } from "node:path";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as esquema from "./esquema";

class ContenedorBaseDatos {
  private clienteInterno: ReturnType<typeof postgres> | null = null;
  private dbInterna: ReturnType<typeof drizzle<typeof esquema>> | null = null;
  get cliente() {
    if (!this.clienteInterno)
      this.clienteInterno = postgres(
        process.env.DATABASE_URL ??
          "postgresql://reportes:reportes@localhost:5432/reportes_bigquery",
        { onnotice: manejarAvisoPostgres },
      );
    return this.clienteInterno;
  }
  get db() {
    if (!this.dbInterna)
      this.dbInterna = drizzle(this.cliente, { schema: esquema });
    return this.dbInterna;
  }
  async cerrar() {
    await this.clienteInterno?.end({ timeout: 5 });
    this.clienteInterno = null;
    this.dbInterna = null;
  }
}
export const dbHolder = new ContenedorBaseDatos();
export const db = dbHolder.db;
export type ConexionDb = typeof db;
export const cerrarConexion = () => dbHolder.cerrar();
export async function asegurarEsquemaTablas(): Promise<void> {
  await migrate(db, { migrationsFolder: join(process.cwd(), "drizzle") });
}

const avisosConocidos = new Set(["42P06", "42P07"]);
function manejarAvisoPostgres(aviso: { code?: string; message?: string }) {
  if (avisosConocidos.has(aviso.code ?? "")) return;
  console.info(
    `[postgres] ${aviso.message ?? aviso.code ?? "aviso desconocido"}`,
  );
}
