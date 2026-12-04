import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { presentarEjecucion } from "./presentacion-ejecucion";

export type OrigenDescarga = "propia" | "compartida" | "sin_propietario";

export interface ReporteDescarga {
  flujoIdQlik: string;
  nombre: string;
  ejecuciones: ResumenDescargaEjecucion[];
  ultimaEjecucion: ResumenDescargaEjecucion;
  propietarios: string[];
}

export function clasificarEjecucion(
  ejecucion: ResumenDescargaEjecucion,
  usuarioId: string | null | undefined,
): OrigenDescarga {
  const propietarioId = ejecucion.creadoPorUsuarioId;
  if (!propietarioId) return "sin_propietario";
  if (usuarioId && propietarioId === usuarioId) return "propia";
  return "compartida";
}

export function filtrarPorOrigen(
  ejecuciones: ResumenDescargaEjecucion[],
  usuarioId: string | null | undefined,
  origen: OrigenDescarga,
) {
  return ejecuciones.filter(
    (ejecucion) => clasificarEjecucion(ejecucion, usuarioId) === origen,
  );
}

export function agruparEjecucionesPorReporte(
  ejecuciones: ResumenDescargaEjecucion[],
): ReporteDescarga[] {
  const grupos = new Map<string, ResumenDescargaEjecucion[]>();
  for (const ejecucion of ejecuciones) {
    const grupo = grupos.get(ejecucion.flujoIdQlik) ?? [];
    grupo.push(ejecucion);
    grupos.set(ejecucion.flujoIdQlik, grupo);
  }

  return [...grupos.entries()]
    .map(([flujoIdQlik, items]) => {
      const ordenadas = [...items].sort(
        (a, b) => Date.parse(b.creadoEn) - Date.parse(a.creadoEn),
      );
      const propietarios = [
        ...new Set(
          ordenadas
            .map((item) => item.propietarioCorreo?.trim())
            .filter((correo): correo is string => Boolean(correo)),
        ),
      ];
      return {
        flujoIdQlik,
        nombre: ordenadas[0]?.reporteNombre || "Reporte sin nombre",
        ejecuciones: ordenadas,
        ultimaEjecucion: ordenadas[0],
        propietarios,
      };
    })
    .sort(
      (a, b) =>
        Date.parse(b.ultimaEjecucion.creadoEn) -
        Date.parse(a.ultimaEjecucion.creadoEn),
    );
}

export function presentarNombreArchivo(
  nombre: string,
  posicion: number,
  total: number,
): string {
  const coincide = nombre.match(/^parte-(\d+)\.(.+)$/i);
  if (coincide && total > 1) return `Parte ${posicion + 1} de ${total}`;
  return nombre;
}

export function calcularResumenEjecucion(ejecucion: ResumenDescargaEjecucion) {
  return {
    archivos: ejecucion.archivos.length,
    tamano: ejecucion.archivos.reduce(
      (total, archivo) => total + archivo.tamano,
      0,
    ),
    estado: presentarEjecucion(ejecucion),
  };
}

export function presentarEjecucionDescarga(
  ejecucion: ResumenDescargaEjecucion,
) {
  const presentacion = presentarEjecucion(ejecucion);
  if (presentacion.tipo === "error") {
    return {
      ...presentacion,
      mensaje:
        presentacion.mensaje?.trim() ||
        `El resultado falló sin detalle para la ejecución ${ejecucion.ejecucionId ?? ejecucion.id}.`,
    };
  }
  return presentacion;
}
