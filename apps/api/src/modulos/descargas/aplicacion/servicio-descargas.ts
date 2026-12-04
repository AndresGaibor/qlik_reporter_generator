import type {
  ContextoDescarga,
  ServicioDescargas as IServicioDescargas,
  ManifiestoDescarga,
  ResumenDescargaEjecucion,
} from "@qlik/contratos/descargas";
import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import type {
  JobBigQueryPersistido,
  PuertoRepositorioReportes,
} from "../../reportes/aplicacion/puertos/puerto-repositorio-reportes.js";
import { MAXIMO_FILAS_DESCARGA_PREDETERMINADO } from "./particionar-csv-descarga.js";
import { prefijoPartesNormalizadas } from "./preparar-partes-normalizadas.js";
import { parsearUriGcsPermitida } from "./puerto-almacenamiento-descargas.js";
import type { PuertoAlmacenamientoDescargas } from "./puerto-almacenamiento-descargas.js";

export class ServicioDescargas implements IServicioDescargas {
  constructor(
    private readonly repositorio: PuertoRepositorioReportes,
    private readonly almacenamiento: PuertoAlmacenamientoDescargas,
    private readonly minutosFirma: number,
    private readonly maximoFilasPorArchivo = MAXIMO_FILAS_DESCARGA_PREDETERMINADO,
  ) {}

  async crearManifiesto(
    ejecucionId: string,
    contexto: ContextoDescarga,
    crearUrlArchivo?: (archivo: {
      nombre: string;
      rutaCompleta: string;
    }) => string | Promise<string>,
  ): Promise<ManifiestoDescarga> {
    const ejecucion = await this.repositorio.obtenerEjecucionDescarga({
      id: ejecucionId,
      ...contexto,
    });

    if (!ejecucion) {
      throw new ErrorAplicacion(
        "EJECUCION_NO_ENCONTRADA",
        "Ejecución no encontrada",
        404,
      );
    }

    const { prefijo } = parsearUriGcsPermitida(ejecucion.uriBaseGcs);
    let estado = ejecucion.estado;
    if (estado === "preparando" || estado === "iniciada") {
      const finalizada = await ejecutarOperacionGcs(
        () => this.almacenamiento.estaFinalizada(prefijo),
        "listar",
      );
      if (finalizada) {
        await this.repositorio.marcarGcsFinalizada(ejecucion.id, new Date());
        estado = "completada";
      }
    }

    if (estado !== "completada") {
      throw new ErrorAplicacion(
        "EJECUCION_NO_COMPLETADA",
        "La ejecución aún no tiene archivos descargables",
        409,
      );
    }

    if (!prefijo.endsWith(`${ejecucion.id}/`)) {
      throw new ErrorAplicacion(
        "PREFIJO_GCS_INVALIDO",
        "La ruta de resultados no es válida",
        422,
      );
    }

    const objetosExportados = (
      await ejecutarOperacionGcs(
        () => this.almacenamiento.listar(prefijo),
        "listar",
      )
    ).filter(esArchivoDescargable);
    if (!objetosExportados.length) {
      throw new ErrorAplicacion(
        "ARCHIVOS_NO_DISPONIBLES",
        "GCS no contiene resultados para esta ejecución",
        410,
      );
    }

    const archivos = objetosExportados
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
      .map(async (obj) => ({
        nombre: obj.nombre,
        formato:
          obj.formato ??
          (obj.nombre.toLowerCase().endsWith(".parquet")
            ? "PARQUET"
            : obj.nombre.toLowerCase().endsWith(".csv.gz")
              ? "CSV.GZ"
              : "CSV"),
        tamano: obj.tamanoBytes,
        fecha: obj.fecha ?? null,
        url: crearUrlArchivo
          ? await crearUrlArchivo(obj)
          : await ejecutarOperacionGcs(
              () =>
                this.almacenamiento.firmar(obj.rutaCompleta, this.minutosFirma),
              "firmar",
            ),
      }));

    const resueltos = await Promise.all(archivos);

    return {
      descargaId: ejecucionId,
      archivos: resueltos,
    };
  }

  async registrarResultadoNormalizado(
    ejecucionReporteId: string,
    datos: {
      filas: string | null;
      partes: Array<{ tamanoBytes: number }>;
      fuentes: Array<{ tamanoBytes: number }>;
      maximoFilas: number;
    },
  ): Promise<void> {
    const filas =
      datos.filas != null && /^\d+$/.test(datos.filas)
        ? BigInt(datos.filas)
        : null;
    const tamanoNormalizado = datos.partes.reduce(
      (total, parte) => total + parte.tamanoBytes,
      0,
    );
    const sinArchivos = datos.partes.length === 0 && filas === 0n;
    await this.repositorio.guardarResultadoEjecucion({
      ejecucionReporteId,
      estado: sinArchivos ? "sin_archivos" : "disponible",
      ...(filas != null
        ? {
            filasExportadas: filas,
            fuenteFilasExportadas: "procesamiento_resultado" as const,
          }
        : {}),
      tamanoAlmacenadoBytes: BigInt(tamanoNormalizado),
      objetosFuente: BigInt(datos.fuentes.length),
      partesDescarga: datos.partes.length,
      maximoFilasPorArchivoAplicado: BigInt(datos.maximoFilas),
      disponibleEn: new Date(),
    });
  }

  async listarEjecuciones(
    contexto: ContextoDescarga,
    limite?: number,
  ): Promise<ResumenDescargaEjecucion[]> {
    const ejecuciones = await this.repositorio.listarEjecucionesDescargas(
      contexto,
      limite,
    );

    await Promise.all(
      ejecuciones.map(async (ejecucion) => {
        if (
          ejecucion.estado !== "preparando" &&
          ejecucion.estado !== "iniciada"
        ) {
          return;
        }
        try {
          const { prefijo } = parsearUriGcsPermitida(ejecucion.uriBaseGcs);
          if (!prefijo.endsWith(`${ejecucion.id}/`)) return;
          if (
            !(await ejecutarOperacionGcs(
              () => this.almacenamiento.estaFinalizada(prefijo),
              "listar",
            ))
          )
            return;
          const gcsFinalizadoEn = new Date();
          await this.repositorio.marcarGcsFinalizada(
            ejecucion.id,
            gcsFinalizadoEn,
          );
          ejecucion.estado = "completada";
          ejecucion.finalizadoEn = gcsFinalizadoEn;
        } catch {
          // Una ejecución histórica inválida no debe ocultar el resto de descargas.
        }
      }),
    );

    const idsConJob = ejecuciones
      .filter((e) => Boolean(e.jobIdBigQuery))
      .map((e) => e.id);
    const jobsPorEjecucion =
      idsConJob.length > 0
        ? await this.repositorio.listarJobsBigQueryPorEjecucionIds(idsConJob)
        : new Map<string, JobBigQueryPersistido[]>();
    const resultadosPersistidos =
      ejecuciones.length > 0
        ? await this.repositorio.listarResultadosEjecuciones(
            ejecuciones.map((ejecucion) => ejecucion.id),
          )
        : new Map();

    return Promise.all(
      ejecuciones.map(async (e) => {
        let archivos: Array<{
          nombre: string;
          formato: "CSV" | "CSV.GZ" | "PARQUET";
          tamano: number;
          fecha: string | null;
        }> = [];
        let archivosExistentes = false;
        let cantidadObjetosFuente = 0;
        let tamanoObjetosFuente = 0;
        if (e.estado === "completada") {
          const { prefijo } = parsearUriGcsPermitida(e.uriBaseGcs);
          if (prefijo.endsWith(`${e.id}/`)) {
            const prefijoCache = prefijoPartesNormalizadas(prefijo);
            const objetos = (
              await ejecutarOperacionGcs(
                () => this.almacenamiento.listar(prefijo),
                "listar",
              )
            ).filter(
              (objeto) =>
                esArchivoDescargable(objeto) &&
                !objeto.rutaCompleta.startsWith(prefijoCache),
            );
            cantidadObjetosFuente = objetos.length;
            tamanoObjetosFuente = objetos.reduce(
              (total, objeto) => total + objeto.tamanoBytes,
              0,
            );
            archivos = objetos.map((obj) => ({
              nombre: obj.nombre,
              formato:
                obj.formato ??
                (obj.nombre.toLowerCase().endsWith(".parquet")
                  ? "PARQUET"
                  : obj.nombre.toLowerCase().endsWith(".csv.gz")
                    ? "CSV.GZ"
                    : "CSV"),
              tamano: obj.tamanoBytes,
              fecha: obj.fecha ?? null,
            }));
            archivosExistentes = objetos.length > 0;
          }
        }

        const resultadoPersistido = resultadosPersistidos.get(e.id);
        const jobs = jobsPorEjecucion.get(e.id) ?? [];
        const jobPrincipal = jobs.find((j) => j.jobId === e.jobIdBigQuery);
        const registrosDesdeJob = obtenerRegistrosEscritos(jobPrincipal);
        const registrosExportados =
          e.filasExportadas != null
            ? Number(e.filasExportadas)
            : registrosDesdeJob;
        const fuenteFilasExportadas =
          e.fuenteFilasExportadas ??
          (registrosDesdeJob != null ? "procesamiento_resultado" : null);
        const partesAgrupadasEstimadas =
          registrosExportados != null
            ? Math.ceil(registrosExportados / this.maximoFilasPorArchivo)
            : null;

        let resultado = resultadoPersistido
          ? {
              estado: resultadoPersistido.estado,
              filasExportadas:
                registrosExportados != null
                  ? String(registrosExportados)
                  : null,
              fuenteFilasExportadas,
              partesDescarga: resultadoPersistido.partesDescarga,
              tamanoBytes:
                resultadoPersistido.tamanoAlmacenadoBytes != null
                  ? String(resultadoPersistido.tamanoAlmacenadoBytes)
                  : null,
            }
          : null;

        if (
          !resultadoPersistido &&
          e.estado === "completada" &&
          registrosExportados != null
        ) {
          const estadoResultado =
            archivosExistentes || registrosExportados > 0
              ? ("disponible" as const)
              : ("sin_archivos" as const);
          const partesDescarga = partesAgrupadasEstimadas ?? 0;
          const disponibleEn = e.finalizadoEn ?? new Date();
          await this.repositorio.guardarResultadoEjecucion({
            ejecucionReporteId: e.id,
            estado: estadoResultado,
            filasExportadas: BigInt(registrosExportados),
            fuenteFilasExportadas,
            tamanoAlmacenadoBytes: BigInt(tamanoObjetosFuente),
            objetosFuente: BigInt(cantidadObjetosFuente),
            partesDescarga,
            maximoFilasPorArchivoAplicado: BigInt(this.maximoFilasPorArchivo),
            disponibleEn,
          });
          resultado = {
            estado: estadoResultado,
            filasExportadas: String(registrosExportados),
            fuenteFilasExportadas,
            partesDescarga,
            tamanoBytes: String(tamanoObjetosFuente),
          };
        }

        const duracionTotalMs =
          e.finalizadoEn && (e.iniciadoEn ?? e.creadoEn)
            ? e.finalizadoEn.getTime() - (e.iniciadoEn ?? e.creadoEn).getTime()
            : null;

        let duracionBigQueryMs: number | null = null;
        if (jobPrincipal?.endTime && jobPrincipal?.startTime) {
          duracionBigQueryMs =
            new Date(jobPrincipal.endTime).getTime() -
            new Date(jobPrincipal.startTime).getTime();
        } else if (e.bigqueryFinalizadoEn && e.bigqueryIniciadoEn) {
          duracionBigQueryMs =
            e.bigqueryFinalizadoEn.getTime() - e.bigqueryIniciadoEn.getTime();
        }

        return {
          id: e.id,
          flujoIdQlik: e.flujoIdQlik,
          creadoPorUsuarioId: e.creadoPorUsuarioId,
          propietarioCorreo: e.propietarioCorreo ?? null,
          reporteNombre: e.flujoNombreSnapshot,
          automatizacionIdQlik: e.automatizacionIdQlik,
          estado: e.estado,
          mensajeError: e.mensajeError,
          creadoEn: e.creadoEn.toISOString(),
          finalizadoEn: e.finalizadoEn?.toISOString() ?? null,
          archivos,
          ejecucionId: e.id,
          jobIdBigQuery: e.jobIdBigQuery ?? null,
          runIdQlik: e.runIdQlik ?? null,
          duracionTotalMs,
          duracionBigQueryMs,
          totalBytesProcessed: jobPrincipal?.totalBytesProcessed ?? null,
          totalBytesBilled: jobPrincipal?.totalBytesBilled ?? null,
          totalSlotMs: jobPrincipal?.totalSlotMs ?? null,
          filasExportadas:
            registrosExportados != null ? String(registrosExportados) : null,
          fuenteFilasExportadas,
          resultado,
          archivosExistentes,
        };
      }),
    );
  }
}

function obtenerRegistrosEscritos(
  job: JobBigQueryPersistido | undefined,
): number | null {
  const plan = job?.metadataJson?.queryPlan;
  if (!Array.isArray(plan)) return null;
  let maximo: number | null = null;
  for (const etapa of plan) {
    if (!etapa || typeof etapa !== "object") continue;
    const valor = Number((etapa as Record<string, unknown>).recordsWritten);
    if (!Number.isSafeInteger(valor) || valor < 0) continue;
    maximo = maximo == null ? valor : Math.max(maximo, valor);
  }
  return maximo;
}

function esArchivoDescargable(objeto: { nombre: string }): boolean {
  const nombre = objeto.nombre.toLowerCase();
  return (
    !nombre.startsWith("__finalizado__-") &&
    (nombre.endsWith(".csv") ||
      nombre.endsWith(".csv.gz") ||
      nombre.endsWith(".parquet"))
  );
}

type OperacionGcs = "listar" | "firmar";

async function ejecutarOperacionGcs<T>(
  operacion: () => Promise<T>,
  tipo: OperacionGcs,
): Promise<T> {
  try {
    return await operacion();
  } catch (error) {
    if (error instanceof ErrorAplicacion) throw error;
    const codigo = obtenerCodigoHttp(error);
    if (codigo === 401 || codigo === 403) {
      throw new ErrorAplicacion(
        "GCS_SIN_PERMISOS",
        "La cuenta de servicio de Google Cloud no tiene permisos para acceder a los archivos del reporte",
        502,
      );
    }
    if (tipo === "firmar") {
      throw new ErrorAplicacion(
        "URL_FIRMADA_NO_DISPONIBLE",
        "No se pudo crear la URL temporal de descarga",
        502,
      );
    }
    throw new ErrorAplicacion(
      "GCS_NO_DISPONIBLE",
      "No se pudo consultar Google Cloud Storage",
      502,
    );
  }
}

function obtenerCodigoHttp(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const registro = error as Record<string, unknown>;
  const codigo = registro.code ?? registro.statusCode ?? registro.status;
  return typeof codigo === "number" ? codigo : undefined;
}
