import type { Plugin } from "vite";

type Req = {
  method?: string;
  url?: string;
  headers: { cookie?: string };
  on: (evento: string, cb: (dato?: string) => void) => void;
};
type Espacio = {
  id: string;
  nombre: string;
  tipo: "personal" | "shared";
  puedeCrear: boolean;
  puedeMover: boolean;
};
type Ubicacion = {
  id: string | null;
  nombre: string;
  tipo: "personal" | "shared";
};

const usuariosAcceso = [
  { id: "user-ana", nombre: "Ana Pérez", correo: "ana.perez@empresa.com" },
  {
    id: "user-carlos",
    nombre: "Carlos Mercado",
    correo: "carlos.mercado@corporacion.com",
  },
  {
    id: "user-maria",
    nombre: "María Fernanda de la Cruz Villacís",
    correo: "maria.fernanda.cruz.villacis@corporacion-financiera.com",
  },
  {
    id: "user-maria2",
    nombre: "María Fernanda Cruz",
    correo: "mf.cruz@corporacion.com",
  },
  {
    id: "user-jose",
    nombre: "José Antonio Rodríguez",
    correo: "jose.antonio.rodriguez@empresa.com",
  },
  {
    id: "user-luisa",
    nombre: "Luisa Montenegro",
    correo: "luisa.montenegro@empresa.com",
  },
  {
    id: "user-pedro",
    nombre: "Pedro Salazar",
    correo: "pedro.salazar@empresa.com",
  },
];
let permisosReporteGuardados: {
  todaOrganizacion: boolean;
  usuarios: string[];
} | null = null;
let permisosDescargaGuardados: {
  todaOrganizacion: boolean;
  usuarios: string[];
} | null = null;

const ok = (datos: unknown) => ({ exito: true, datos });
const fail = (codigo: string, mensaje: string) => ({
  exito: false,
  error: { codigo, mensaje, referencia: "REF-SPACE-20261207" },
});
function cookie(req: Req, n: string) {
  const m = new RegExp(`(?:^|;\\s*)${n}=([^;]+)`).exec(
    req.headers.cookie ?? "",
  );
  return m ? decodeURIComponent(m[1]) : "";
}
function leerCuerpo(req: Req): Promise<Record<string, unknown>> {
  const { promise, resolve } = Promise.withResolvers<Record<string, unknown>>();
  let texto = "";
  req.on("data", (dato) => {
    texto += dato ?? "";
  });
  req.on("end", () => {
    try {
      resolve(JSON.parse(texto || "{}") as Record<string, unknown>);
    } catch {
      resolve({});
    }
  });
  return promise;
}
const personal: Espacio = {
  id: "personal-1",
  nombre: "Personal",
  tipo: "personal",
  puedeCrear: true,
  puedeMover: true,
};
const ventas: Espacio = {
  id: "shared-ventas",
  nombre: "Operación comercial",
  tipo: "shared",
  puedeCrear: true,
  puedeMover: true,
};
const finanzas: Espacio = {
  id: "shared-finanzas",
  nombre: "Finanzas y planificación anual",
  tipo: "shared",
  puedeCrear: true,
  puedeMover: true,
};
const largos: Espacio[] = [
  {
    id: "shared-largo-1",
    nombre: "Operación comercial internacional de distribución y logística",
    tipo: "shared",
    puedeCrear: true,
    puedeMover: true,
  },
  {
    id: "shared-largo-2",
    nombre: "Planificación financiera consolidada del grupo empresarial",
    tipo: "shared",
    puedeCrear: true,
    puedeMover: true,
  },
  {
    id: "shared-largo-3",
    nombre: "Abastecimiento estratégico, compras y proveedores regionales",
    tipo: "shared",
    puedeCrear: true,
    puedeMover: true,
  },
];
let espacioActual: Ubicacion | null = null;
const plantilla = {
  id: "df-base",
  nombre: "Ventas por producto — plantilla base",
};

function actual(det: string): Ubicacion {
  if (espacioActual) return espacioActual;
  if (det === "personal")
    return { id: null, nombre: "Personal", tipo: "personal" };
  if (det === "unknown")
    return {
      id: null,
      nombre: "Espacio no disponible",
      tipo: "personal",
    };
  if (det === "finanzas")
    return {
      id: "shared-finanzas",
      nombre: "Finanzas y planificación anual",
      tipo: "shared",
    };
  return { id: "shared-ventas", nombre: "Operación comercial", tipo: "shared" };
}

function tipoVisible(det: string, ubicacion: Ubicacion) {
  if (det === "unknown" && !espacioActual) return "desconocido";
  return ubicacion.tipo === "personal" ? "personal" : "compartido";
}

const esperar = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

export function fixtures(): Plugin {
  return {
    name: "fixtures-space",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const peticion = req as Req;
        const url = peticion.url ?? "";
        if (!url.startsWith("/api/")) return next();
        const ruta = url.split("?")[0];
        const esc = cookie(peticion, "sp") || "normal";
        const det = cookie(peticion, "sp_detalle") || "shared";
        const move = cookie(peticion, "sp_mov") || "success";
        const responder = (d: unknown, status = 200, demora = 0) => {
          const f = () => {
            res.statusCode = status;
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify(d));
          };
          if (demora) setTimeout(f, demora);
          else f();
        };
        if (ruta === "/api/setup-status")
          return responder(ok({ needsSetup: false }));
        const sesion = {
          tenantHost: "tenant.qlikcloud.com",
          tenantActivoId: "tenant-1",
          tenantsDisponibles: [
            {
              id: "tenant-1",
              host: "tenant.qlikcloud.com",
              nombre: "Corporación Favorita",
              organizacionId: "org-1",
              organizacionNombre: "Corporación Favorita",
              esPrincipal: true,
            },
          ],
          usuario: {
            id: "user-ana",
            nombre: "Ana Pérez",
            correo: "ana.perez@empresa.com",
            avatarUrl: null,
          },
          identidad: {
            id: "user-ana",
            nombreQlik: "Ana Pérez",
            correoQlik: "ana.perez@empresa.com",
          },
          esSuperadmin: false,
          tenantsQlik: [],
          membresias: [
            {
              organizacionId: "org-1",
              organizacionNombre: "Corporación Favorita",
              rol:
                cookie(peticion, "sp_rol") === "usuario" || det === "noedit"
                  ? "usuario"
                  : "admin",
            },
          ],
        };
        if (ruta === "/api/auth/qlik/sesion") return responder(ok(sesion));
        if (ruta === "/api/auth/qlik/sesion/tenants")
          return responder(ok(sesion.tenantsDisponibles));
        if (ruta === "/api/reportes/capacidades") {
          const flags = cookie(peticion, "sp_flags") || "on";
          return responder(
            ok({
              creacion: flags !== "off",
              movimiento: flags !== "off",
            }),
          );
        }
        if (ruta === "/api/reportes/espacios") {
          if (esc === "spaces-loading")
            return responder(ok([personal, ventas, finanzas]), 200, 2200);
          if (esc === "spaces-error")
            return responder(
              fail("SPACES_ERROR", "No se pudieron cargar"),
              500,
            );
          if (esc === "spaces-empty") return responder(ok([]));
          if (esc === "spaces-many")
            return responder(ok([personal, ...largos]));
          return responder(ok([personal, ventas, finanzas]));
        }
        if (ruta === "/api/reportes/plantillas")
          return responder(
            ok(
              esc === "templates-many"
                ? [
                    plantilla,
                    {
                      id: "df-2",
                      nombre: "Inventario y abastecimiento por bodega",
                    },
                    {
                      id: "df-3",
                      nombre:
                        "Cartera de clientes y riesgo crediticio consolidado",
                    },
                  ]
                : [plantilla],
            ),
          );
        if (ruta === "/api/reportes/desde-plantilla") {
          const body = await leerCuerpo(peticion);
          return responder(
            ok({
              id: "df-nuevo",
              nombre: String(body.nombre || "Reporte"),
              espacioId: body.espacioId === null ? null : "shared-finanzas",
              espacioNombre:
                body.espacioId === null
                  ? "Personal"
                  : "Finanzas y planificación anual",
              ubicacionVerificada: esc !== "create-partial",
              registroPendiente: esc === "create-partial",
            }),
            201,
            esc === "create-slow" ? 1800 : 0,
          );
        }
        if (
          ruta === "/api/reportes/df-1/espacio" &&
          peticion.method === "PUT"
        ) {
          if (move === "slow") await new Promise((r) => setTimeout(r, 1800));
          if (move === "error")
            return responder(
              fail("MOVE_ERROR", "No se pudo cambiar el espacio"),
              500,
            );
          if (move === "unknown")
            return responder(
              fail("CAMBIO_ESPACIO_NO_CONFIRMADO", "Sin confirmar"),
              502,
            );
          if (move === "forbidden")
            return responder(fail("FORBIDDEN", "No tienes permiso"), 403);
          if (move === "destino-forbidden")
            return responder(
              fail("SIN_PERMISO_DESTINO", "Sin permiso en el destino"),
              403,
            );
          if (move === "session")
            return responder(fail("SESION_EXPIRADA", "Sesión caducada"), 401);
          if (move === "active")
            return responder(fail("EJECUCION_ACTIVA", "Ejecución activa"), 409);
          const body = await leerCuerpo(peticion);
          const destino =
            body.espacioId === null
              ? { id: null, nombre: "Personal", tipo: "personal" as const }
              : body.espacioId === "shared-finanzas"
                ? {
                    id: "shared-finanzas",
                    nombre: "Finanzas y planificación anual",
                    tipo: "shared" as const,
                  }
                : {
                    id: String(body.espacioId),
                    nombre: "Operación comercial",
                    tipo: "shared" as const,
                  };
          espacioActual = destino;
          if (move === "unknown-reconciled")
            return responder(
              fail("CAMBIO_ESPACIO_NO_CONFIRMADO", "Sin confirmar"),
              502,
            );
          return responder(
            ok({ espacioId: destino.id, espacioNombre: destino.nombre }),
          );
        }
        if (
          ruta === "/api/reportes/df-1/espacio/pendiente" &&
          peticion.method === "GET"
        ) {
          if (move === "unknown" || move === "unknown-reconciled") {
            return responder(
              ok({
                pendiente: {
                  operacionId: "operacion-1",
                  estado: "desconocido",
                  appId: "app-1",
                  espacioOrigenId: "shared-ventas",
                  espacioDestinoId:
                    move === "unknown-reconciled" ? null : "shared-finanzas",
                  espacioDestinoNombre:
                    move === "unknown-reconciled"
                      ? "Personal"
                      : "Finanzas y planificación anual",
                },
              }),
            );
          }
          return responder(ok({ pendiente: null }));
        }
        if (
          ruta === "/api/reportes/df-1/espacio/reconciliar" &&
          peticion.method === "POST"
        ) {
          if (move === "unknown-reconciled") {
            espacioActual = {
              id: null,
              nombre: "Personal",
              tipo: "personal",
            };
            return responder(
              ok({
                resultado: "confirmado",
                espacioId: null,
                espacioNombre: "Personal",
                espacioTipo: "personal",
              }),
            );
          }
          return responder(
            ok({
              resultado: "pendiente",
              mensaje:
                "La ubicación real sigue sin confirmarse. No se realizará otro movimiento automáticamente.",
            }),
          );
        }
        if (ruta === "/api/reportes/df-1") {
          const ubicacion = actual(det);
          return responder(
            ok({
              id: "df-1",
              nombre: "Ventas por producto",
              espacioId: ubicacion.id,
              espacioNombre: ubicacion.nombre,
              espacioTipo: tipoVisible(det, ubicacion),
              modificadoEn: "2026-12-06T21:20:00.000Z",
              creadoEn: "2026-01-10T14:00:00.000Z",
              ultimaEjecucionEn: "2026-12-06T21:18:00.000Z",
              creadoPorNombre: "Ana Pérez",
              propietarioIdQlik: "user-ana",
              esPropietario: det !== "noedit",
              compartidoConmigo: det === "noedit",
              compartidoTodaOrganizacion: false,
              carpetaDescargas: "ventas/",
            }),
          );
        }
        if (ruta === "/api/reportes/usuarios-compartibles") {
          if (cookie(peticion, "acc_usuarios") === "error")
            return responder(
              fail(
                "USUARIOS_NO_DISPONIBLES",
                "No se pudo consultar la lista de usuarios.",
              ),
              503,
            );
          if (cookie(peticion, "acc_usuarios") === "muchos")
            return responder(
              ok(
                Array.from({ length: 12 }, (_, indice) => ({
                  id: `user-muchos-${indice}`,
                  nombre: `Persona de prueba ${indice + 1}`,
                  correo: `persona.prueba.${indice + 1}@corporacion-financiera.com`,
                })),
              ),
            );
          return responder(ok(usuariosAcceso));
        }
        if (
          ruta === "/api/reportes/df-1/compartido" &&
          peticion.method === "PUT"
        ) {
          if (cookie(peticion, "acc_guardar") === "sesion")
            return responder(
              fail(
                "SESION_EXPIRADA",
                "Tu sesión expiró. Inicia sesión nuevamente para guardar los cambios.",
              ),
              401,
            );
          if (cookie(peticion, "acc_guardar") === "error")
            return responder(
              fail(
                "PERMISOS_NO_GUARDADOS",
                "No tienes permisos para modificar el acceso de este recurso.",
              ),
              403,
            );
          if (cookie(peticion, "acc_guardar") === "servidor")
            return responder(
              fail("ERROR_INTERNO", "No se pudo guardar el acceso."),
              500,
            );
          const cuerpo = await leerCuerpo(peticion);
          permisosReporteGuardados = cuerpo as {
            todaOrganizacion: boolean;
            usuarios: string[];
          };
          return responder(ok(cuerpo));
        }
        if (ruta === "/api/reportes/df-1/compartido") {
          if (permisosReporteGuardados)
            return responder(ok(permisosReporteGuardados));
          const estado = cookie(peticion, "acc_permisos") || "empty";
          if (estado === "error")
            return responder(
              fail(
                "PERMISOS_NO_DISPONIBLES",
                "No se pudieron consultar los permisos actuales.",
              ),
              503,
            );
          if (estado === "org")
            return responder(ok({ todaOrganizacion: true, usuarios: [] }));
          if (estado === "personas")
            return responder(
              ok({
                todaOrganizacion: false,
                usuarios: ["user-carlos", "user-jose"],
              }),
            );
          return responder(ok({ todaOrganizacion: false, usuarios: [] }));
        }
        if (ruta === "/api/reportes") {
          if (cookie(peticion, "reportes_estado") === "error")
            return responder(
              fail("REPORTES_ERROR", "No se pudieron consultar los reportes."),
              503,
            );
          if (cookie(peticion, "reportes_estado") === "empty")
            return responder(ok([]));
          const ubicacion = actual(det);
          const reportes: Array<Record<string, unknown>> = [
            {
              id: "df-1",
              nombre: "Ventas por producto",
              espacioId: ubicacion.id,
              espacioNombre: ubicacion.nombre,
              espacioTipo: tipoVisible(det, ubicacion),
              modificadoEn: "2026-12-06T21:20:00.000Z",
              carpetaDescargas: "ventas/",
            },
          ];
          if (esc === "filter") {
            reportes.push(
              {
                id: "df-personal",
                nombre: "Cartera personal",
                espacioId: null,
                espacioNombre: "Personal",
                espacioTipo: "personal",
                modificadoEn: "2026-12-05T21:20:00.000Z",
                carpetaDescargas: "personal/",
              },
              {
                id: "df-unknown",
                nombre: "Reporte sin ubicación",
                espacioId: null,
                espacioNombre: "Espacio no disponible",
                espacioTipo: "desconocido",
                modificadoEn: "2026-12-04T21:20:00.000Z",
                carpetaDescargas: "desconocido/",
              },
            );
          }
          return responder(ok(reportes));
        }
        if (ruta === "/api/reportes/df-1/resumen")
          return responder(
            ok({
              flujoId: "df-1",
              nombre: "Ventas por producto",
              descripcion: "Ventas por producto.",
              fuentes: [{ nombre: "Ventas", tabla: "ventas", principal: true }],
              campos: [{ nombreVisible: "Producto", alias: "p" }],
              filtros: [],
              rangoTemporal: {
                campo: "fecha",
                fechaInicial: "2026-01-01",
                fechaFinal: "2026-11-30",
              },
              estado: "analizado",
              advertencias: [],
              analizadoEn: "2026-12-06T21:20:00.000Z",
            }),
          );
        if (ruta === "/api/reportes/df-1/preflight")
          return responder(
            ok({
              flujoIdQlik: "df-1",
              hashDataflowSha256: "a".repeat(64),
              compatible: true,
              operacionesNoSoportadas: [],
              sqlBigQuery: "",
              bytesProcesados: 1,
              costoEstimadoUsd: 0,
              validacionBigQuery: { exitosa: true, mensajeError: null },
              resumen: { fuentes: 1, filtros: 0, joins: 0, camposSalida: 1 },
            }),
          );
        if (
          ruta === "/api/reportes/df-1/ejecuciones" &&
          peticion.method === "POST"
        )
          return responder(
            ok({
              runId: "run-1",
              ejecucionReporteId: "exec-1",
              estado: "iniciada",
              estadoDespacho: "pendiente",
              carpetaDescargas: "conciliacion/",
            }),
          );
        if (ruta === "/api/reportes/df-1/ejecuciones/exec-1") {
          const repEstado = cookie(peticion, "rep_estado") || "procesando";
          const base = {
            id: "exec-1",
            organizacionId: "org-1",
            tenantQlikId: "tenant-1",
            flujoIdQlik: "df-1",
            flujoNombreSnapshot:
              "Conciliación de inventarios por bodega y proveedor — cierre mensual",
            flujoEspacioIdQlik: "shared-1",
            automatizacionIdQlik: "auto-1",
            runIdQlik: "run-1",
            ejecutadoPorUsuarioId: null,
            automatizacionPersonalId: null,
            hashDataflowSha256: "a".repeat(64),
            scriptDataflow: "LOAD id;",
            sqlBigQueryCompilado: "SELECT 1",
            scriptExportacion: "EXPORT DATA",
            uriBaseGcs: "gs://bucket/ejecuciones/exec-1/",
            versionCompilador: 2,
            etapaError: null,
            mensajeError: null,
            iniciadoEn: "2026-12-08T12:00:00Z",
            finalizadoEn: null,
            creadoEn: "2026-12-08T11:59:00Z",
            estado: "iniciada",
            estadoDespacho: "confirmado",
            progreso: {
              fase: "procesando",
              mensaje: "Procesando datos en BigQuery",
              sigueTrabajando: true,
              tardaMasDeLoHabitual: false,
              altaDemanda: false,
              volumenInusual: false,
            },
          };
          const variantes: Record<string, Record<string, unknown>> = {
            espera: {
              estado: "preparando",
              estadoDespacho: "pendiente",
              progreso: {
                fase: "preparando",
                mensaje: null,
                sigueTrabajando: true,
                tardaMasDeLoHabitual: false,
                altaDemanda: false,
                volumenInusual: false,
              },
            },
            procesando: {},
            preparando_archivos: {
              estado: "iniciada",
              progreso: {
                fase: "generando_archivos",
                mensaje: "Preparando archivos de descarga",
                sigueTrabajando: true,
                tardaMasDeLoHabitual: false,
                altaDemanda: false,
                volumenInusual: false,
              },
            },
            cancelacion: {
              estado: "cancelando",
              cancelacionSolicitadaEn: "2026-12-08T12:03:00Z",
              progreso: {
                fase: "cancelando",
                mensaje: "Cancelación solicitada",
                sigueTrabajando: true,
                tardaMasDeLoHabitual: false,
                altaDemanda: false,
                volumenInusual: false,
              },
            },
            cancelada: {
              estado: "detenida",
              motivoDetencion: "usuario",
              estadoDespacho: "confirmado",
              finalizadoEn: "2026-12-08T12:04:00Z",
            },
            completada: {
              estado: "completada",
              estadoDespacho: "confirmado",
              finalizadoEn: "2026-12-08T12:05:00Z",
              resultado: {
                estado: "disponible",
                partesDescarga: 1,
                tamanoBytes: "1024",
              },
              filasExportadas: "1284500",
              metricas: {
                duracionTotalMs: 300000,
                duracionBigQueryMs: 240000,
                totalBytesProcessed: "5368709120",
                totalBytesBilled: "5368709120",
              },
              costo: { costoBigQueryUsd: "0.03" },
            },
            fallida: {
              estado: "error",
              estadoDespacho: "confirmado",
              etapaError: "bigquery",
              mensajeError:
                "BigQuery rechazó la consulta por una referencia inválida.",
              finalizadoEn: "2026-12-08T12:05:00Z",
            },
          };
          return responder(ok({ ...base, ...(variantes[repEstado] ?? {}) }));
        }
        if (ruta === "/api/reportes/df-1/ejecuciones") return responder(ok([]));

        const creacionEstado = cookie(peticion, "creacion") || "none";
        if (ruta === "/api/reportes/creaciones/pendiente") {
          if (creacionEstado === "error")
            return responder(
              fail(
                "RECUPERACION_NO_DISPONIBLE",
                "No se pudo comprobar la creación pendiente",
              ),
              503,
            );
          if (creacionEstado === "none")
            return responder(ok({ creacion: null }));
          return responder(
            ok({
              creacion: {
                operacionId: "operacion-creacion-1",
                estado:
                  creacionEstado === "completa"
                    ? "completa"
                    : creacionEstado === "desconocida"
                      ? "desconocida"
                      : "confirmacion_pendiente",
                appId:
                  creacionEstado === "desconocida" ? undefined : "app-copia-1",
                nombre:
                  "Conciliación de inventarios por bodega y proveedor — cierre mensual",
                espacioSolicitadoId: "shared-finanzas",
                espacioSolicitadoNombre: "Finanzas y planificación anual",
                espacioId:
                  creacionEstado === "completa" ? "shared-finanzas" : null,
                ubicacionVerificada: creacionEstado === "completa",
              },
            }),
          );
        }
        const descargaEstado = cookie(peticion, "desc_estado") || "normal";
        if (
          ruta === "/api/descargas" ||
          ruta === "/api/descargas/administracion"
        ) {
          await esperar(descargaEstado === "slow" ? 1800 : 0);
          if (descargaEstado === "error")
            return responder(
              fail(
                "DESCARGAS_NO_DISPONIBLES",
                "No se pudieron consultar las descargas.",
              ),
              503,
            );
          if (descargaEstado === "empty") return responder(ok([]));
          if (descargaEstado === "sinacceso") return responder(ok([]));
          if (descargaEstado === "sinacceso") return responder(ok([]));
          const nombres = [
            "Conciliación de inventarios por bodega y proveedor — cierre mensual",
            "Ventas por producto",
            "Rotación de stock",
            "Cartera de clientes",
          ];
          const estados = [
            ["completada", "disponible", true],
            ["iniciada", "pendiente", true],
            ["preparando", "pendiente", true],
            ["fallida", "sin_archivos", false],
            ["cancelando", "pendiente", true],
            ["completada", "error_parcial", true],
            ["completada", "eliminado", false],
            ["completada", "sin_archivos", false],
          ] as const;
          const filas = Array.from({ length: 34 }, (_, i) => {
            const [estado, resultado, existentes] = estados[i % estados.length];
            return {
              id: `${String(i + 1).padStart(8, "0")}-1111-4111-8111-${String(i + 1).padStart(12, "0")}`,
              flujoIdQlik: i % 2 === 0 ? "df-1" : "df-2",
              creadoPorUsuarioId:
                i % 3 === 0
                  ? "user-ana"
                  : "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
              propietarioCorreo:
                i % 3 === 0
                  ? "ana.perez@corporacion.com"
                  : "carlos.mercado@corporacion.com",
              reporteNombre: nombres[i % nombres.length],
              automatizacionIdQlik: "auto-1",
              estado,
              mensajeError:
                estado === "fallida"
                  ? "BigQuery rechazó la consulta por una referencia inválida."
                  : null,
              creadoEn: new Date(
                Date.UTC(2026, 10, 28 - (i % 20), 8 + (i % 8), 15),
              ).toISOString(),
              finalizadoEn:
                estado === "completada" || estado === "fallida"
                  ? new Date(
                      Date.UTC(2026, 10, 28 - (i % 20), 9 + (i % 8), 45),
                    ).toISOString()
                  : null,
              archivos: existentes
                ? Array.from({ length: i % 5 === 0 ? 12 : 3 }, (_, j) => ({
                    nombre: `parte-${String(j + 1).padStart(3, "0")}.csv.gz`,
                    formato: "CSV.GZ",
                    tamano: 125_000_000 + j * 4_500_000,
                    fecha: new Date(
                      Date.UTC(2026, 10, 28, 9, 30),
                    ).toISOString(),
                  }))
                : [],
              resultado: {
                estado: resultado,
                filasExportadas:
                  resultado === "sin_archivos" && i % 2 === 0 ? "0" : "1284500",
                fuenteFilasExportadas: "pipeline",
                partesDescarga: existentes ? (i % 5 === 0 ? 12 : 3) : 0,
                tamanoBytes: existentes
                  ? String(1_825_000_000 + i * 10_000_000)
                  : "0",
              },
              filasExportadas:
                resultado === "sin_archivos" && i % 2 === 0 ? "0" : "1284500",
              duracionTotalMs:
                estado === "completada" || estado === "fallida"
                  ? 984_000 + i * 1000
                  : null,
              archivosExistentes: existentes,
            };
          });
          if (descargaEstado === "acceso")
            return responder(ok([{ ...filas[0], id: "exec-1" }]));
          return responder(ok(filas));
        }
        if (ruta === "/api/descargas/usuarios")
          return responder(
            ok([
              {
                id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
                nombre: "Carlos Mercado",
                correo: "carlos.mercado@corporacion.com",
              },
            ]),
          );
        if (ruta.endsWith("/partes"))
          return responder(
            ok({
              estado: "lista",
              filas: "1284500",
              partes: Array.from({ length: 8 }, (_, i) => ({
                nombre: `parte-${String(i + 1).padStart(3, "0")}.csv.gz`,
                tamano: 125_000_000 + i * 4_500_000,
                filas: "160562",
                url: "#",
              })),
            }),
          );
        if (ruta === "/api/descargas/usuarios-compartibles") {
          if (cookie(peticion, "acc_usuarios") === "error")
            return responder(
              fail(
                "USUARIOS_NO_DISPONIBLES",
                "No se pudo consultar la lista de usuarios.",
              ),
              503,
            );
          if (cookie(peticion, "acc_usuarios") === "muchos")
            return responder(
              ok(
                Array.from({ length: 12 }, (_, indice) => ({
                  id: `user-muchos-${indice}`,
                  nombre: `Persona de prueba ${indice + 1}`,
                  correo: `persona.prueba.${indice + 1}@corporacion-financiera.com`,
                })),
              ),
            );
          return responder(ok(usuariosAcceso));
        }
        if (ruta.endsWith("/compartido")) {
          if (peticion.method === "PUT") {
            if (cookie(peticion, "acc_guardar") === "sesion")
              return responder(
                fail(
                  "SESION_EXPIRADA",
                  "Tu sesión expiró. Inicia sesión nuevamente para guardar los cambios.",
                ),
                401,
              );
            if (cookie(peticion, "acc_guardar") === "error")
              return responder(
                fail(
                  "PERMISOS_NO_GUARDADOS",
                  "No tienes permisos para modificar el acceso de este recurso.",
                ),
                403,
              );
            if (cookie(peticion, "acc_guardar") === "servidor")
              return responder(
                fail("ERROR_INTERNO", "No se pudo guardar el acceso."),
                500,
              );
            const cuerpo = (await leerCuerpo(peticion)) as {
              todaOrganizacion: boolean;
              usuarios: string[];
            };
            permisosDescargaGuardados = cuerpo;
            return responder(ok(cuerpo));
          }
          if (permisosDescargaGuardados)
            return responder(ok(permisosDescargaGuardados));
          const estado = cookie(peticion, "acc_permisos") || "empty";
          if (estado === "error")
            return responder(
              fail(
                "PERMISOS_NO_DISPONIBLES",
                "No se pudieron consultar los permisos actuales.",
              ),
              503,
            );
          if (estado === "org")
            return responder(ok({ todaOrganizacion: true, usuarios: [] }));
          if (estado === "personas")
            return responder(
              ok({
                todaOrganizacion: false,
                usuarios: ["user-carlos", "user-jose"],
              }),
            );
          return responder(ok({ todaOrganizacion: false, usuarios: [] }));
        }

        if (ruta === "/api/descargas/carpeta") {
          const subruta =
            new URL(peticion.url, "http://local").searchParams.get("ruta") ||
            "";
          if (cookie(peticion, "expl_estado") === "error")
            return responder(
              fail("EXPLORADOR_ERROR", "Error de almacenamiento"),
              503,
            );
          if (cookie(peticion, "expl_estado") === "denied")
            return responder(
              fail("EXPLORADOR_DENEGADO", "Acceso denegado"),
              403,
            );
          if (cookie(peticion, "expl_estado") === "empty")
            return responder(
              ok({
                bucket: "qlik-reportes-demo",
                prefijoBase: "POCs/",
                ruta: subruta,
                carpetaUsuario: "ana.perez",
                carpetas: [],
                archivos: [],
              }),
            );
          return responder(
            ok({
              bucket: "qlik-reportes-demo",
              prefijoBase: "POCs/",
              ruta: subruta,
              carpetaUsuario: "ana.perez",
              carpetas: subruta ? [] : ["conciliacion/", "ventas/"],
              archivos: subruta
                ? [
                    {
                      nombre: "detalle-ventas-por-producto.csv.gz",
                      formato: "CSV.GZ",
                      tamano: 94371840,
                      fecha: "2026-12-02T09:40:00.000Z",
                    },
                  ]
                : [
                    {
                      nombre:
                        "conciliacion-inventarios-bodega-proveedor-cierre-mensual-noviembre.csv.gz",
                      formato: "CSV.GZ",
                      tamano: 734003200,
                      fecha: "2026-12-01T10:15:00.000Z",
                    },
                    {
                      nombre: "ventas-por-producto-diciembre.csv",
                      formato: "CSV",
                      tamano: 18874368,
                      fecha: "2026-12-02T09:40:00.000Z",
                    },
                    {
                      nombre: "cartera-clientes.parquet",
                      formato: "PARQUET",
                      tamano: 524288000,
                      fecha: "2026-11-28T16:05:00.000Z",
                    },
                  ],
            }),
          );
        }
        if (ruta === "/api/descargas/carpeta/firma") {
          if (cookie(peticion, "descarga_estado") === "error")
            return responder(
              fail("DESCARGA_ERROR", "No se pudo descargar"),
              500,
            );
          return responder(
            ok({ nombre: "archivo.csv", url: "/tmp/archivo.csv" }),
          );
        }
        if (ruta === "/api/descargas/explorador") {
          const subruta =
            new URL(peticion.url, "http://local").searchParams.get("ruta") ||
            "";
          if (cookie(peticion, "expl_estado") === "error")
            return responder(
              fail("EXPLORADOR_ERROR", "Error de almacenamiento"),
              503,
            );
          if (cookie(peticion, "expl_estado") === "denied")
            return responder(
              fail("EXPLORADOR_DENEGADO", "Acceso denegado"),
              403,
            );
          if (cookie(peticion, "expl_estado") === "empty")
            return responder(
              ok({
                bucket: "qlik-reportes-demo",
                prefijoBase: "POCs/",
                ruta: subruta,
                carpetas: [],
                archivos: [],
              }),
            );
          return responder(
            ok({
              bucket: "qlik-reportes-demo",
              prefijoBase: "POCs/",
              ruta: subruta,
              carpetas: subruta ? [] : ["clientes/", "finanzas/"],
              archivos: subruta
                ? [
                    {
                      nombre: `detalle-${subruta.replace(/\//g, "-")}resumen.csv.gz`,
                      formato: "CSV.GZ",
                      tamano: 268435456,
                      fecha: "2026-12-03T09:00:00.000Z",
                    },
                  ]
                : [
                    {
                      nombre: "resumen-organizacion.csv.gz",
                      formato: "CSV.GZ",
                      tamano: 1073741824,
                      fecha: "2026-12-03T09:00:00.000Z",
                    },
                  ],
            }),
          );
        }
        if (ruta === "/api/descargas/explorador/firma") {
          if (cookie(peticion, "descarga_estado") === "error")
            return responder(
              fail("DESCARGA_ERROR", "No se pudo descargar"),
              500,
            );
          return responder(
            ok({ nombre: "archivo.csv", url: "/tmp/archivo.csv" }),
          );
        }
        if (ruta === "/api/descargas/administracion/carpetas") {
          if (cookie(peticion, "carpetas_estado") === "empty")
            return responder(ok([]));
          if (cookie(peticion, "carpetas_estado") === "error")
            return responder(
              fail("CARPETAS_ERROR", "No se pudieron cargar las carpetas"),
              503,
            );
          return responder(
            ok([
              {
                usuarioId: "user-ana",
                correo: "ana.perez@empresa.com",
                carpeta: "ana.perez/",
              },
              {
                usuarioId: "user-carlos",
                correo: "carlos.mercado@corporacion-financiera.com",
                carpeta: "carlos.mercado/",
              },
            ]),
          );
        }
        if (
          ruta === "/api/descargas/carpeta/archivo" &&
          peticion.method === "DELETE"
        ) {
          if (cookie(peticion, "borrar_estado") === "error")
            return responder(fail("BORRAR_ERROR", "No se pudo eliminar"), 500);
          return responder(ok({ eliminado: "archivo" }));
        }
        if (
          ruta === "/api/descargas/carpeta/directorio" &&
          peticion.method === "DELETE"
        ) {
          if (cookie(peticion, "borrar_estado") === "error")
            return responder(fail("BORRAR_ERROR", "No se pudo eliminar"), 500);
          return responder(ok({ eliminado: "carpeta", objetosEliminados: 3 }));
        }
        if (ruta === "/api/admin/tenants/org-1") {
          return responder(
            ok({
              id: "org-1",
              nombre: "Corporación Favorita",
              slug: "corporacion-favorita",
              estado: "activa",
              creadoEn: "2026-01-10T12:00:00.000Z",
              usuarios: [
                {
                  id: "user-ana",
                  correo: "ana.perez@empresa.com",
                  nombre: "Ana Pérez",
                  rol: "admin",
                },
                {
                  id: "user-carlos",
                  correo: "carlos.mercado@corporacion.com",
                  nombre: "Carlos Mercado",
                  rol: "usuario",
                },
              ],
            }),
          );
        }
        if (ruta === "/api/admin/organizaciones/org-1/tenants-qlik") {
          return responder(
            ok([
              {
                id: "tenant-1",
                organizacionId: "org-1",
                tenantIdQlik: "tenant-1",
                host: "tenant.qlikcloud.com",
                nombre: "Corporación Favorita",
                estado: "activo",
                esPrincipal: true,
                modoEjecucion: "qlik_automate",
                automatizacionBaseIdQlik: "auto-base-1",
                automatizacionBaseNombre: "Automatización base",
                dataflowPlantillas: [
                  { id: "df-base", nombre: "Dataflow base" },
                ],
                creadoEn: "2026-01-10T12:00:00.000Z",
              },
            ]),
          );
        }
        if (
          ruta === "/api/admin/organizaciones/org-1/tenants-qlik/tenant-1/oauth"
        ) {
          return responder(
            ok({
              tenantQlikId: "tenant-1",
              clienteId: "cliente-demo",
              secretoMascara: "••••••••",
              scopes: ["user_default", "identity.email:read"],
              estado: "verificada",
              origen: "tenant",
              verificadaEn: "2026-12-05T10:00:00.000Z",
              ultimoError: null,
              actualizadoEn: "2026-12-05T10:00:00.000Z",
              redirectUri: "http://127.0.0.1:3847/api/auth/qlik/callback",
            }),
          );
        }
        if (
          ruta ===
          "/api/admin/organizaciones/org-1/tenants-qlik/tenant-1/bigquery"
        ) {
          return responder(
            ok({
              configurada: true,
              id: "bq-1",
              estado: "activo",
              projectId: "demo-reportes",
              dataset: "reportes_operativos",
              gcsUri: "gs://demo-reportes/resultados/",
              clientEmail: "servicio@demo-reportes.iam.gserviceaccount.com",
              credencialesConfiguradas: true,
              maximoFilasPorArchivo: 1000000,
              mensajeError: null,
            }),
          );
        }
        if (
          ruta ===
          "/api/admin/organizaciones/org-1/tenants-qlik/tenant-1/talend"
        ) {
          return responder(
            ok({
              configurada: false,
              region: null,
              clientId: null,
              secretoMascarado: null,
              tareaId: null,
              espacioId: null,
              audience: null,
              estado: "desconectado",
              verificadoEn: null,
              mensajeError: null,
            }),
          );
        }
        if (
          ruta ===
          "/api/admin/organizaciones/org-1/tenants-qlik/tenant-1/workers"
        ) {
          return responder(ok([]));
        }
        if (
          ruta ===
          "/api/admin/organizaciones/org-1/tenants-qlik/tenant-1/talend/conexiones"
        ) {
          return responder(ok([]));
        }
        if (ruta === "/api/qlik/automatizaciones") {
          return responder(ok([]));
        }
        if (
          ruta === "/api/admin/organizaciones/org-1/tenants-qlik/tenant-1/salud"
        ) {
          return responder(
            ok({
              organizacionId: "org-1",
              tenantQlikId: "tenant-1",
              modoEjecucion: "qlik_automate",
              requeridas: [],
              opcionales: [],
              integraciones: [],
              resumen: {
                operativas: 0,
                degradadas: 0,
                pendientes: 0,
                opcionalesDeshabilitadas: 0,
              },
              verificadoEn: "2026-12-05T10:00:00.000Z",
            }),
          );
        }
        return responder(ok(null));
      });
    },
  };
}
