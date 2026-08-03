import type { GuardarUniversoEntrada } from "@reportes/contratos/universos";
import { eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion";
import {
  permisosUsuarioUniversos,
  universoColumnas,
  universoTablas,
  universos,
} from "../../../plataforma/persistencia/esquema";
export class RepositorioUniversosPostgres {
  constructor(private readonly db: ConexionDb) {}
  async guardar(entrada: GuardarUniversoEntrada) {
    return this.db.transaction(async (tx) => {
      const [universo] = await tx
        .insert(universos)
        .values({ nombre: entrada.nombre, descripcion: entrada.descripcion })
        .returning();
      await tx.insert(universoTablas).values(
        entrada.tablas.map((tabla) => ({
          universoId: universo.id,
          ...tabla,
        })),
      );
      if (entrada.columnasDistintivas.length)
        await tx.insert(universoColumnas).values(
          entrada.columnasDistintivas.map((nombreColumna) => ({
            universoId: universo.id,
            nombreColumna,
          })),
        );
      return universo;
    });
  }
  listar() {
    return this.db.select().from(universos);
  }
  async asignarUsuario(usuarioId: string, universoIds: string[]) {
    await this.db.transaction(async (tx) => {
      await tx
        .delete(permisosUsuarioUniversos)
        .where(eq(permisosUsuarioUniversos.usuarioId, usuarioId));
      if (universoIds.length)
        await tx
          .insert(permisosUsuarioUniversos)
          .values(universoIds.map((universoId) => ({ usuarioId, universoId })));
    });
  }
}
