import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import { configuracion } from "../../../plataforma/persistencia/esquema";
import type { RepositorioConfiguracion } from "../aplicacion/servicio-configuracion";
export class RepositorioConfiguracionPostgres
  implements RepositorioConfiguracion
{
  constructor(private readonly db: ConexionDb) {}
  async obtener() {
    return (await this.db.select().from(configuracion).limit(1))[0] ?? null;
  }
  async guardar(valor: Record<string, unknown>) {
    await this.db
      .insert(configuracion)
      .values(valor as typeof configuracion.$inferInsert);
  }
}
