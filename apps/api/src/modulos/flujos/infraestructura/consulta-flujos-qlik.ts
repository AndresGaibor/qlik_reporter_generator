import type { ServicioQlik } from "../../qlik/publico.js";
import type { PuertoConsultaFlujos } from "../aplicacion/puertos/puerto-consulta-flujos.js";
import type { Flujo } from "../dominio/flujo.js";

export class ConsultaFlujosQlik implements PuertoConsultaFlujos {
  constructor(private readonly qlik: ServicioQlik) {}

  async listar(espacioId?: string): Promise<Flujo[]> {
    const [flujos, espacios] = await Promise.all([
      this.qlik.listarFlujos(espacioId),
      this.qlik.listarEspacios({ limit: 100 }).catch(() => []),
    ]);
    const nombresEspacios = new Map(
      espacios.map((espacio) => [espacio.id, espacio.name]),
    );
    const itemsGenerales = new Map<
      string,
      { spaceId?: string; ownerId?: string }
    >();
    const itemsPersonales = new Set<string>();
    if (this.qlik.listarItems) {
      const ids = [...new Set(flujos.map((flujo) => flujo.appId ?? flujo.id))];
      try {
        const generales = await this.qlik.listarItems({
          resourceType: "app",
          resourceIds: ids.join(","),
          limit: Math.min(100, Math.max(1, ids.length)),
          noActions: true,
        });
        for (const item of generales) {
          if (item.resourceId) {
            itemsGenerales.set(item.resourceId, {
              ...(item.spaceId ? { spaceId: item.spaceId } : {}),
              ...(item.ownerId ? { ownerId: item.ownerId } : {}),
            });
          }
        }
        const personales = await this.qlik.listarItems({
          resourceType: "app",
          resourceIds: ids.join(","),
          spaceId: "personal",
          limit: Math.min(100, Math.max(1, ids.length)),
          noActions: true,
        });
        for (const item of personales) {
          if (item.resourceId) itemsPersonales.add(item.resourceId);
        }
      } catch {
        // La clasificación queda como desconocida si Items no responde.
      }
    }
    return flujos.map((flujo) => {
      const itemId = flujo.appId ?? flujo.id;
      const item = itemsGenerales.get(itemId);
      const esPersonal = itemsPersonales.has(itemId);
      const espacioId = esPersonal
        ? undefined
        : (item?.spaceId ?? flujo.spaceId);
      const espacioTipo = esPersonal
        ? ("personal" as const)
        : espacioId
          ? ("compartido" as const)
          : ("desconocido" as const);
      const espacioNombre =
        espacioTipo === "personal"
          ? "Personal"
          : espacioId
            ? (nombresEspacios.get(espacioId) ?? "Espacio no disponible")
            : "Espacio no disponible";
      return {
        id: flujo.id,
        ...(flujo.appId ? { appId: flujo.appId } : {}),
        nombre: flujo.name,
        ...(espacioId ? { espacioId } : {}),
        espacioNombre,
        espacioTipo,
        ...((item?.ownerId ?? flujo.ownerId ?? flujo.owner?.id)
          ? { propietarioId: item?.ownerId ?? flujo.ownerId ?? flujo.owner?.id }
          : {}),
        ...(flujo.creatorId ? { creadorId: flujo.creatorId } : {}),
        ...((flujo.createdAt ?? flujo.createdDate)
          ? { creadoEn: flujo.createdAt ?? flujo.createdDate }
          : {}),
        ...((flujo.updatedAt ?? flujo.modifiedDate)
          ? { modificadoEn: flujo.updatedAt ?? flujo.modifiedDate }
          : {}),
      };
    });
  }
}
