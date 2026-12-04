import { and, desc, eq, lt, sql } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion.js";
import {
  ejecucionesReportes,
  estadoIntegraciones,
  motorInstancias,
  tenantsQlik,
  trabajosEjecucion,
} from "../../../plataforma/persistencia/esquema.js";
import type { ServicioQlik } from "../../qlik/publico.js";
import { validarContratoTalend } from "../../reportes/aplicacion/servicio-contexto-talend.js";
import type { RepositorioSaludPostgres } from "../infraestructura/repositorio-salud-postgres.js";
import {
  type EstadoSalud,
  INTEGRACIONES,
  type Integracion,
  type ResultadoVerificacion,
  type SaludTenant,
  VIGENCIA_MS,
  matrizIntegraciones,
} from "./tipos.js";

export interface DependenciasSalud {
  obtenerTalend?: (org: string, tenant: string) => Promise<unknown>;
  probarTalend?: (org: string, tenant: string) => Promise<unknown>;
  obtenerBigQuery?: (org: string, tenant: string) => Promise<unknown>;
  probarBigQuery?: (
    org: string,
    tenant: string,
  ) => Promise<{ exitoso: boolean; mensaje: string }>;
}

export class ServicioSaludIntegraciones {
  constructor(
    private readonly db: ConexionDb,
    private readonly repositorio: RepositorioSaludPostgres,
    private readonly dependencias: DependenciasSalud = {},
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async obtener(
    organizacionId: string,
    tenantQlikId: string,
  ): Promise<SaludTenant> {
    const tenant = await this.obtenerTenant(organizacionId, tenantQlikId);
    if (!tenant) throw new Error("Tenant no encontrado");
    const modo = normalizarModo(tenant.modoEjecucion);
    const { requeridas, opcionales } = matrizIntegraciones(modo);
    const guardadas = await this.repositorio.listar(
      organizacionId,
      tenantQlikId,
    );
    const porIntegracion = new Map(
      guardadas.map((item) => [item.integracion, item]),
    );
    const integraciones = [...requeridas, ...opcionales].map((integracion) => {
      const guardada = porIntegracion.get(integracion);
      return {
        ...(guardada ?? resultadoPendiente(integracion)),
        vigente: guardada
          ? this.ahora().getTime() - guardada.verificadoEn.getTime() <
            VIGENCIA_MS[integracion]
          : false,
      };
    });
    return resumir(
      organizacionId,
      tenantQlikId,
      modo,
      requeridas,
      opcionales,
      integraciones,
    );
  }

  async verificar(
    organizacionId: string,
    tenantQlikId: string,
    qlik: ServicioQlik,
    solo?: Integracion,
  ): Promise<SaludTenant> {
    const tenant = await this.obtenerTenant(organizacionId, tenantQlikId);
    if (!tenant) throw new Error("Tenant no encontrado");
    const modo = normalizarModo(tenant.modoEjecucion);
    const { requeridas, opcionales } = matrizIntegraciones(modo);
    const objetivo = solo
      ? [solo]
      : [...requeridas, ...opcionales].filter((item) =>
          puedeVerificar(item, modo),
        );

    const resultados = await Promise.allSettled(
      objetivo.map(async (integracion) => {
        let resultado: ResultadoVerificacion;
        try {
          resultado = await conTimeout(
            this.verificarUna(
              organizacionId,
              tenantQlikId,
              tenant,
              modo,
              integracion,
              qlik,
            ),
            10_000,
            integracion,
          );
        } catch (error) {
          resultado = {
            integracion,
            estado: "no_disponible",
            nivel: 2,
            configuracionId: null,
            versionConfiguracion: null,
            alcance: "verificacion-fallida",
            detalle: {
              mensaje:
                error instanceof Error
                  ? error.message
                  : `La verificación falló sin detalle (${typeof error})`,
            },
            capacidadesVerificadas: [],
            capacidadesNoVerificadas: [],
            codigoError: "VERIFICACION_FALLIDA",
            duracionMs: 0,
            verificadoEn: this.ahora(),
            exitoso: false,
          };
        }
        await this.repositorio.guardar(organizacionId, tenantQlikId, resultado);
        return resultado;
      }),
    );

    for (const item of resultados) {
      if (item.status === "rejected") continue;
      if (solo && item.value.integracion !== solo) continue;
    }

    return this.obtener(organizacionId, tenantQlikId);
  }

  private async verificarUna(
    organizacionId: string,
    tenantQlikId: string,
    tenant: {
      host: string;
      automatizacionBaseIdQlik: string | null;
      automatizacionBaseNombre: string | null;
      dataflowBaseIdQlik: string | null;
      modoEjecucion: string;
    },
    modo: "qlik_automate" | "talend_api",
    integracion: Integracion,
    qlik: ServicioQlik,
  ): Promise<ResultadoVerificacion> {
    const inicio = Date.now();
    const resultado = await this.ejecutarVerificador(
      organizacionId,
      tenantQlikId,
      tenant,
      modo,
      integracion,
      qlik,
    );
    return {
      ...resultado,
      integracion,
      duracionMs: Date.now() - inicio,
      verificadoEn: this.ahora(),
      exitoso:
        resultado.estado === "operativa" ||
        resultado.estado === "operativa_con_advertencias",
    };
  }

  private async ejecutarVerificador(
    organizacionId: string,
    tenantQlikId: string,
    tenant: {
      host: string;
      automatizacionBaseIdQlik: string | null;
      automatizacionBaseNombre: string | null;
      dataflowBaseIdQlik: string | null;
      modoEjecucion: string;
    },
    modo: "qlik_automate" | "talend_api",
    integracion: Integracion,
    qlik: ServicioQlik,
  ): Promise<
    Omit<
      ResultadoVerificacion,
      "integracion" | "duracionMs" | "verificadoEn" | "exitoso"
    >
  > {
    switch (integracion) {
      case "postgres": {
        const inicio = performance.now();
        await this.db.execute(sql`select 1`);
        return base("operativa", "select 1", {
          detalle: { latenciaMs: Math.round(performance.now() - inicio) },
          capacidadesVerificadas: ["conectividad", "migraciones"],
        });
      }
      case "qlik": {
        const usuario = await qlik.solicitarJson<{
          id?: string;
          email?: string;
          name?: string;
        }>({ metodo: "GET", ruta: "/api/v1/users/me" });
        return base("operativa", "identidad-activa", {
          configuracionId: tenant.host,
          detalle: {
            host: tenant.host,
            identidadObservada: usuario.email ?? usuario.name ?? usuario.id,
          },
          capacidadesVerificadas: [
            "conectividad",
            "autenticacion",
            "identidad",
          ],
          capacidadesNoVerificadas: ["permisos-de-todos-los-usuarios"],
        });
      }
      case "qlik_automate": {
        if (!tenant.automatizacionBaseIdQlik) {
          return base("configuracion_invalida", "automatizacion-base", {
            codigoError: "SIN_AUTOMATIZACION_BASE",
            detalle: { mensaje: "No hay automatización base configurada" },
          });
        }
        const automatizacion = await qlik.obtenerAutomatizacion(
          tenant.automatizacionBaseIdQlik,
        );
        const problemas = validarContratoWorkspace(automatizacion.workspace);
        return base(
          problemas.length ? "degradada" : "operativa_con_advertencias",
          "automatizacion-base",
          {
            configuracionId: tenant.automatizacionBaseIdQlik,
            detalle: {
              nombre: automatizacion.name,
              problemas,
              nota: problemas.length
                ? "El contrato del workspace requiere revisión"
                : "La autenticación del PAT de Talend no es verificable sin ejecutar una tarea",
            },
            capacidadesVerificadas: [
              "existencia",
              "acceso",
              "contrato-workspace",
            ],
            capacidadesNoVerificadas: ["autenticacion-pat-talend"],
            codigoError: problemas.length ? "CONTRATO_WORKSPACE" : null,
          },
        );
      }
      case "talend_pat":
        return this.verificarTalendPat(
          organizacionId,
          tenantQlikId,
          tenant.automatizacionBaseIdQlik,
          qlik,
        );
      case "talend_service_account": {
        const configuracion = await this.dependencias.obtenerTalend?.(
          organizacionId,
          tenantQlikId,
        );
        const estadoConfig = (configuracion as { estado?: string } | null)
          ?.estado;
        if (!configuracion || estadoConfig === null) {
          return base("no_habilitada", "service-account", {
            detalle: {
              mensaje:
                "La Service Account es opcional y no está configurada; Qlik Automate continúa disponible",
            },
            capacidadesNoVerificadas: ["token", "tarea", "ejecucion"],
          });
        }
        const prueba = await this.dependencias.probarTalend?.(
          organizacionId,
          tenantQlikId,
        );
        const exitoso = Boolean(
          (prueba as { exitoso?: boolean } | null)?.exitoso,
        );
        return base(
          exitoso ? "operativa_con_advertencias" : "no_disponible",
          "service-account",
          {
            detalle: sanitizar({
              mensaje:
                (prueba as { mensaje?: string } | null)?.mensaje ??
                "Sin resultado de la prueba",
            }),
            capacidadesVerificadas: exitoso ? ["token"] : [],
            capacidadesNoVerificadas: ["tarea", "ejecucion-funcional"],
            codigoError: exitoso ? null : "TALEND_SERVICE_ACCOUNT",
          },
        );
      }
      case "bigquery": {
        const prueba = await this.dependencias.probarBigQuery?.(
          organizacionId,
          tenantQlikId,
        );
        if (!prueba) {
          return base("no_verificable", "bigquery", {
            detalle: { mensaje: "No hay comprobador de BigQuery disponible" },
          });
        }
        return base(
          prueba.exitoso ? "operativa" : "no_disponible",
          "bigquery-metadata",
          {
            detalle: sanitizar({ mensaje: prueba.mensaje }),
            capacidadesVerificadas: prueba.exitoso
              ? ["metadata", "credenciales"]
              : [],
            capacidadesNoVerificadas: prueba.exitoso
              ? ["crear-jobs", "acceso-a-todas-las-fuentes"]
              : ["metadata"],
            codigoError: prueba.exitoso ? null : "BIGQUERY_NO_DISPONIBLE",
          },
        );
      }
      case "gcs": {
        const configuracion = await this.dependencias.obtenerBigQuery?.(
          organizacionId,
          tenantQlikId,
        );
        const gcsUri = (configuracion as { gcsUri?: string | null } | null)
          ?.gcsUri;
        if (!gcsUri) {
          return base("no_configurada", "gcs", {
            detalle: { mensaje: "No hay destino GCS configurado" },
          });
        }
        return base("no_verificable", "gcs-configuracion", {
          configuracionId: gcsUri,
          detalle: {
            mensaje:
              "El destino está configurado; la lectura/escritura requiere una prueba de nivel 3",
          },
          capacidadesVerificadas: ["configuracion"],
          capacidadesNoVerificadas: ["lectura", "escritura", "firmado"],
        });
      }
      case "motor":
        return this.verificarMotor(organizacionId, tenantQlikId, modo);
    }
  }

  private async verificarTalendPat(
    organizacionId: string,
    tenantQlikId: string,
    automatizacionBaseIdQlik: string | null,
    qlik: ServicioQlik,
  ): Promise<
    Omit<
      ResultadoVerificacion,
      "integracion" | "duracionMs" | "verificadoEn" | "exitoso"
    >
  > {
    const [ultima] = await this.db
      .select({
        estado: ejecucionesReportes.estado,
        etapa: ejecucionesReportes.etapaError,
        mensaje: ejecucionesReportes.mensajeError,
        creadoEn: ejecucionesReportes.creadoEn,
        finalizadoEn: ejecucionesReportes.finalizadoEn,
      })
      .from(ejecucionesReportes)
      .where(
        and(
          eq(ejecucionesReportes.organizacionId, organizacionId),
          eq(ejecucionesReportes.tenantQlikId, tenantQlikId),
        ),
      )
      .orderBy(desc(ejecucionesReportes.creadoEn))
      .limit(1);
    const [ultimaExitosa] = await this.db
      .select({ finalizadoEn: ejecucionesReportes.finalizadoEn })
      .from(ejecucionesReportes)
      .where(
        and(
          eq(ejecucionesReportes.organizacionId, organizacionId),
          eq(ejecucionesReportes.tenantQlikId, tenantQlikId),
          eq(ejecucionesReportes.estado, "completada"),
        ),
      )
      .orderBy(desc(ejecucionesReportes.creadoEn))
      .limit(1);
    const conexionId = automatizacionBaseIdQlik
      ? await extraerConexionTalend(qlik, automatizacionBaseIdQlik)
      : null;
    if (conexionId) {
      try {
        const comprobacion =
          await qlik.verificarConexionAutomatizacion(conexionId);
        if (!comprobacion.conectada) {
          return base("no_disponible", "pat-check", {
            configuracionId: conexionId,
            detalle: sanitizar({
              mensaje:
                "Qlik Automate informó que la conexión de Talend no está conectada. Verifica el Personal Access Token.",
              respuesta: comprobacion.detalle,
            }),
            capacidadesVerificadas: ["existencia-conexion"],
            capacidadesNoVerificadas: ["autenticacion-pat"],
            codigoError: "TALEND_CONNECTION_AUTH_REJECTED",
          });
        }
        return base("operativa_con_advertencias", "pat-check", {
          configuracionId: conexionId,
          detalle: sanitizar({
            mensaje:
              "Qlik Automate informó la conexión como conectada. La ejecución de la tarea no se probó.",
            respuesta: comprobacion.detalle,
            ultimaEjecucion: ultima?.creadoEn ?? null,
            ultimaEjecucionExitosa: ultimaExitosa?.finalizadoEn ?? null,
          }),
          capacidadesVerificadas: ["conexion-conectada"],
          capacidadesNoVerificadas: ["permisos-tarea", "ejecucion"],
        });
      } catch (error) {
        const estadoQlik = leerEstadoHttp(error);
        if (estadoQlik === 401 || estadoQlik === 403) {
          return base("permisos_insuficientes", "pat-check", {
            configuracionId: conexionId,
            detalle: sanitizar({
              mensaje:
                "El administrador no tiene acceso a la conexión de Talend para verificarla",
              error: error instanceof Error ? error.message : String(error),
            }),
            capacidadesVerificadas: ["existencia-conexion"],
            capacidadesNoVerificadas: ["autenticacion-pat"],
            codigoError: "TALEND_CONNECTION_NOT_ACCESSIBLE",
          });
        }
        return base("no_verificable", "pat-check", {
          configuracionId: conexionId,
          detalle: sanitizar({
            mensaje:
              "La comprobación activa de la conexión no está disponible; se usa la última ejecución como evidencia",
            error: error instanceof Error ? error.message : String(error),
          }),
          capacidadesNoVerificadas: ["autenticacion-pat"],
          codigoError: "TALEND_CONNECTION_CHECK_UNAVAILABLE",
        });
      }
    }
    if (!ultima) {
      return base("no_verificable", "pat-evidencia", {
        detalle: {
          mensaje:
            "No hay ejecuciones recientes para usar como evidencia del Personal Access Token",
        },
        capacidadesNoVerificadas: ["autenticacion-pat"],
      });
    }
    if (
      ultima.estado === "error" &&
      (ultima.etapa === "talend-autenticacion" ||
        /401|Invalid token/i.test(ultima.mensaje ?? ""))
    ) {
      return base("no_disponible", "pat-evidencia", {
        detalle: sanitizar({
          mensaje:
            "La última ejecución fue rechazada por Talend. Verifica el Personal Access Token de la conexión de Qlik Automate.",
          ultimaEjecucion: ultima.creadoEn,
          ultimoError: ultima.mensaje,
        }),
        capacidadesVerificadas: ["conectividad-qlik-automate"],
        capacidadesNoVerificadas: ["autenticacion-pat"],
        codigoError: "TALEND_PAT_RECHAZADO",
      });
    }
    return base("operativa_con_advertencias", "pat-evidencia", {
      detalle: sanitizar({
        mensaje:
          "La autenticación no es verificable directamente; se usa la última ejecución como evidencia",
        ultimaEjecucion: ultima.creadoEn,
        ultimaEjecucionExitosa: ultimaExitosa?.finalizadoEn ?? null,
      }),
      capacidadesVerificadas: ultimaExitosa
        ? ["evidencia-ejecucion-exitosa"]
        : [],
      capacidadesNoVerificadas: ["autenticacion-pat-directa"],
    });
  }

  private async verificarMotor(
    organizacionId: string,
    tenantQlikId: string,
    modo: "qlik_automate" | "talend_api",
  ): Promise<
    Omit<
      ResultadoVerificacion,
      "integracion" | "duracionMs" | "verificadoEn" | "exitoso"
    >
  > {
    const activo = (process.env.MOTOR_EJECUCION_ACTIVO ?? "true") !== "false";
    if (!activo && modo === "qlik_automate") {
      return base("no_aplica", "motor-deshabilitado", {
        detalle: {
          mensaje:
            "El motor persistente está deshabilitado; se usa el flujo Qlik Automate",
        },
      });
    }
    const latidos = await this.db
      .select({
        id: motorInstancias.id,
        ultimoLatido: motorInstancias.ultimoLatido,
      })
      .from(motorInstancias)
      .orderBy(desc(motorInstancias.ultimoLatido))
      .limit(10);
    const ahora = this.ahora().getTime();
    const recientes = latidos.filter(
      (item) => ahora - item.ultimoLatido.getTime() < 120_000,
    );
    const [trabajos] = await this.db
      .select({
        pendientes: sql<number>`count(*) filter (where ${trabajosEjecucion.estado} = 'pendiente')`,
        reservados: sql<number>`count(*) filter (where ${trabajosEjecucion.estado} = 'reservado')`,
        fallidos: sql<number>`count(*) filter (where ${trabajosEjecucion.estado} = 'fallido')`,
      })
      .from(trabajosEjecucion)
      .where(eq(trabajosEjecucion.tenantQlikId, tenantQlikId));
    const [desconocidos] = await this.db
      .select({ total: sql<number>`count(*)` })
      .from(ejecucionesReportes)
      .where(
        and(
          eq(ejecucionesReportes.tenantQlikId, tenantQlikId),
          eq(ejecucionesReportes.estadoDespacho, "resultado_desconocido"),
        ),
      );
    const [leases] = await this.db
      .select({ total: sql<number>`count(*)` })
      .from(trabajosEjecucion)
      .where(
        and(
          eq(trabajosEjecucion.tenantQlikId, tenantQlikId),
          eq(trabajosEjecucion.estado, "reservado"),
          lt(trabajosEjecucion.leaseHasta, this.ahora()),
        ),
      );
    const detalle = sanitizar({
      procesosActivos: recientes.map((item) => item.id),
      ultimoLatido: latidos[0]?.ultimoLatido ?? null,
      trabajosPendientes: Number(trabajos?.pendientes ?? 0),
      trabajosReservados: Number(trabajos?.reservados ?? 0),
      trabajosFallidos: Number(trabajos?.fallidos ?? 0),
      leasesExpirados: Number(leases?.total ?? 0),
      despachosDesconocidos: Number(desconocidos?.total ?? 0),
      heartbeats: latidos.length,
    });
    return base(
      recientes.length ? "operativa" : "degradada",
      "motor-heartbeat",
      {
        detalle,
        capacidadesVerificadas: recientes.length
          ? ["heartbeat", "trabajos", "leases"]
          : ["consulta-trabajos"],
        capacidadesNoVerificadas: recientes.length
          ? []
          : ["heartbeat", "procesos-activos"],
        codigoError: recientes.length ? null : "MOTOR_SIN_HEARTBEAT",
      },
    );
  }

  private async obtenerTenant(organizacionId: string, tenantQlikId: string) {
    return this.db.query.tenantsQlik.findFirst({
      where: and(
        eq(tenantsQlik.id, tenantQlikId),
        eq(tenantsQlik.organizacionId, organizacionId),
      ),
    });
  }
}

async function extraerConexionTalend(
  qlik: ServicioQlik,
  automatizacionId: string,
): Promise<string | null> {
  const automatizacion = await qlik.obtenerAutomatizacion(automatizacionId);
  const blocks = Array.isArray(automatizacion.workspace?.blocks)
    ? (automatizacion.workspace.blocks as unknown[])
    : [];
  for (const bloque of blocks) {
    if (!bloque || typeof bloque !== "object") continue;
    const settings = (bloque as Record<string, unknown>).settings;
    if (!Array.isArray(settings)) continue;
    for (const setting of settings) {
      if (!setting || typeof setting !== "object") continue;
      const item = setting as Record<string, unknown>;
      if (
        item.id === "datasource" &&
        typeof item.value === "string" &&
        item.value.trim()
      ) {
        return item.value.trim();
      }
    }
  }
  return null;
}

function leerEstadoHttp(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  if (!("estadoHttp" in error)) return undefined;
  return typeof (error as { estadoHttp?: unknown }).estadoHttp === "number"
    ? (error as { estadoHttp: number }).estadoHttp
    : undefined;
}

function base(
  estado: EstadoSalud,
  alcance: string,
  opciones: {
    configuracionId?: string | null;
    versionConfiguracion?: string | null;
    detalle?: Record<string, unknown>;
    capacidadesVerificadas?: string[];
    capacidadesNoVerificadas?: string[];
    codigoError?: string | null;
  } = {},
) {
  return {
    estado,
    nivel: 2 as const,
    configuracionId: opciones.configuracionId ?? null,
    versionConfiguracion: opciones.versionConfiguracion ?? null,
    alcance,
    detalle: opciones.detalle ?? {},
    capacidadesVerificadas: opciones.capacidadesVerificadas ?? [],
    capacidadesNoVerificadas: opciones.capacidadesNoVerificadas ?? [],
    codigoError: opciones.codigoError ?? null,
  };
}

function resultadoPendiente(integracion: Integracion): ResultadoVerificacion {
  return {
    integracion,
    estado: "sin_verificar",
    nivel: 2,
    configuracionId: null,
    versionConfiguracion: null,
    alcance: "sin-verificacion",
    detalle: {},
    capacidadesVerificadas: [],
    capacidadesNoVerificadas: [],
    codigoError: null,
    duracionMs: 0,
    verificadoEn: new Date(0),
    exitoso: false,
  };
}

function resumir(
  organizacionId: string,
  tenantQlikId: string,
  modo: "qlik_automate" | "talend_api",
  requeridas: Integracion[],
  opcionales: Integracion[],
  integraciones: Array<ResultadoVerificacion & { vigente: boolean }>,
): SaludTenant {
  const porIntegracion = new Map(
    integraciones.map((item) => [item.integracion, item]),
  );
  const requeridasResultados = requeridas
    .map((item) => porIntegracion.get(item))
    .filter((item): item is ResultadoVerificacion & { vigente: boolean } =>
      Boolean(item),
    );
  const opcionalesResultados = opcionales
    .map((item) => porIntegracion.get(item))
    .filter((item): item is ResultadoVerificacion & { vigente: boolean } =>
      Boolean(item),
    );
  return {
    organizacionId,
    tenantQlikId,
    modoEjecucion: modo,
    requeridas,
    opcionales,
    integraciones: [...requeridasResultados, ...opcionalesResultados],
    resumen: {
      operativas: requeridasResultados.filter(
        (item) =>
          item.vigente &&
          (item.estado === "operativa" ||
            item.estado === "operativa_con_advertencias"),
      ).length,
      degradadas: requeridasResultados.filter(
        (item) =>
          item.vigente &&
          item.estado !== "operativa" &&
          item.estado !== "operativa_con_advertencias",
      ).length,
      pendientes: requeridasResultados.filter((item) => !item.vigente).length,
      opcionalesDeshabilitadas: opcionalesResultados.filter(
        (item) =>
          item.estado === "no_habilitada" || item.estado === "no_aplica",
      ).length,
    },
    verificadoEn:
      integraciones
        .map((item) => item.verificadoEn)
        .filter((fecha) => fecha.getTime() > 0)
        .sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
  };
}

function normalizarModo(valor: string): "qlik_automate" | "talend_api" {
  return valor === "talend_api" ? "talend_api" : "qlik_automate";
}

function puedeVerificar(
  integracion: Integracion,
  modo: "qlik_automate" | "talend_api",
): boolean {
  if (integracion === "talend_service_account" && modo === "qlik_automate") {
    return true; // Se verifica solo si está configurada; se muestra opcional.
  }
  return INTEGRACIONES.includes(integracion);
}

function validarContratoWorkspace(workspace: unknown): string[] {
  try {
    validarContratoTalend(
      workspace && typeof workspace === "object"
        ? (workspace as Record<string, unknown>)
        : {},
    );
    return [];
  } catch (error) {
    return error instanceof Error
      ? error.message.split("; ").filter(Boolean)
      : ["El workspace no tiene un contrato compatible"];
  }
}

function sanitizar(valor: unknown): Record<string, unknown> {
  if (!valor || typeof valor !== "object" || Array.isArray(valor)) {
    return {};
  }
  const salida: Record<string, unknown> = {};
  for (const [clave, contenido] of Object.entries(
    valor as Record<string, unknown>,
  )) {
    if (/token|secret|password|authorization|credential/i.test(clave)) {
      salida[clave] = "[oculto]";
    } else if (contenido instanceof Date) {
      salida[clave] = contenido.toISOString();
    } else {
      salida[clave] = contenido;
    }
  }
  return salida;
}

async function conTimeout<T>(
  promesa: Promise<T>,
  ms: number,
  integracion: Integracion,
): Promise<T> {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promesa,
      new Promise<T>((_, rechazar) => {
        temporizador = setTimeout(
          () =>
            rechazar(
              new Error(`La verificación de ${integracion} agotó el tiempo`),
            ),
          ms,
        );
      }),
    ]);
  } finally {
    if (temporizador) clearTimeout(temporizador);
  }
}
