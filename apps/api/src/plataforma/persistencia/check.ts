import { sql } from "drizzle-orm";
import { cerrarConexion, db } from "./conexion";
try {
  const resultado = await db.execute(sql`SELECT 1 AS ok`);
  console.info("Base de datos disponible", { filas: resultado.length });
} finally {
  await cerrarConexion();
}
