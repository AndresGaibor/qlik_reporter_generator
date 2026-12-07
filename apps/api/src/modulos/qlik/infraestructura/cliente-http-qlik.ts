import type {
  PuertoQlik,
  RespuestaCrudaQlik,
  ServicioQlik,
  SolicitudQlik,
} from "../aplicacion/puertos/puerto-qlik.js";
import type {
  AutomatizacionQlik,
  ConectorAutomatizacionQlik,
  ConexionAutomatizacionQlik,
  EjecucionQlik,
  EspacioQlik,
  FlujoQlik,
  ItemQlik,
  UsuarioQlik,
} from "../dominio/modelos-qlik.js";
import { ErrorApiQlik } from "./error-api-qlik.js";

interface ListaQlik<T> {
  data?: T[];
  links?: Record<string, unknown>;
}

const esListaQlik = <T>(valor: unknown): valor is ListaQlik<T> =>
  !!valor &&
  typeof valor === "object" &&
  Array.isArray((valor as ListaQlik<T>).data);

export class ClienteHttpQlik implements ServicioQlik {
  private readonly origen: string;

  constructor(
    host: string,
    private readonly tokenAcceso: string,
    private readonly fetchFn: typeof fetch = fetch,
  ) {
    const conProtocolo = /^https?:\/\//i.test(host) ? host : `https://${host}`;
    const url = new URL(conProtocolo);
    if (url.protocol !== "https:") {
      throw new Error("El host de Qlik debe usar HTTPS");
    }
    if (url.pathname !== "/" || url.search || url.hash) {
      throw new Error(
        "El host de Qlik no puede incluir ruta, query ni fragmento",
      );
    }
    this.origen = url.origin;
  }

  async solicitarCrudo(solicitud: SolicitudQlik): Promise<RespuestaCrudaQlik> {
    if (!solicitud.ruta.startsWith("/api/")) {
      throw new Error("La ruta de Qlik debe comenzar con /api/");
    }

    const url = new URL(solicitud.ruta, this.origen);
    if (solicitud.consulta instanceof URLSearchParams) {
      url.search = solicitud.consulta.toString();
    } else if (solicitud.consulta) {
      for (const [clave, valor] of Object.entries(solicitud.consulta)) {
        if (valor !== undefined) url.searchParams.set(clave, String(valor));
      }
    }

    const tieneCuerpo = solicitud.cuerpo !== undefined;
    const respuesta = await this.fetchFn(url, {
      method: solicitud.metodo,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${this.tokenAcceso}`,
        ...(tieneCuerpo ? { "Content-Type": "application/json" } : {}),
        ...solicitud.encabezados,
      },
      body: tieneCuerpo ? JSON.stringify(solicitud.cuerpo) : undefined,
    });

    if (!respuesta.ok) {
      const retryAfterHeader = respuesta.headers.get("retry-after");
      const retryAfter = retryAfterHeader
        ? Number.parseInt(retryAfterHeader, 10)
        : undefined;
      const cuerpo = await leerCuerpoError(respuesta, retryAfter);
      throw new ErrorApiQlik(
        respuesta.status,
        respuesta.statusText,
        `${url.pathname}${url.search}`,
        cuerpo,
        respuesta.headers.get("x-qlik-trace-id") ??
          (cuerpo && typeof cuerpo === "object"
            ? String((cuerpo as Record<string, unknown>).traceId ?? "") ||
              undefined
            : undefined),
        retryAfter,
      );
    }

    return {
      estado: respuesta.status,
      estadoTexto: respuesta.statusText,
      encabezados: respuesta.headers,
      cuerpo: respuesta.body,
    };
  }

  async solicitarJson<T>(solicitud: SolicitudQlik): Promise<T> {
    const respuesta = await this.solicitarCrudo(solicitud);
    if (respuesta.estado === 204 || !respuesta.cuerpo) return undefined as T;
    return new Response(respuesta.cuerpo, {
      status: respuesta.estado,
      headers: respuesta.encabezados,
    }).json() as Promise<T>;
  }

  async listarEspacios(
    consulta: Record<string, string | number | boolean | undefined> = {},
  ) {
    const espacios: EspacioQlik[] = [];
    let siguiente: string | undefined;
    for (let pagina = 0; pagina < 50; pagina += 1) {
      const respuesta = await this.solicitarJson<ListaQlik<EspacioQlik>>({
        metodo: "GET",
        ruta: siguiente ?? "/api/v1/spaces",
        ...(siguiente ? {} : { consulta }),
      });
      espacios.push(...(respuesta.data ?? []));
      siguiente = hrefSiguiente(respuesta.links);
      if (!siguiente) break;
    }
    return espacios;
  }

  obtenerEspacio(id: string) {
    return this.solicitarJson<EspacioQlik>({
      metodo: "GET",
      ruta: `/api/v1/spaces/${encodeURIComponent(id)}`,
    });
  }

  obtenerUsuario(id: string, campos?: string) {
    return this.solicitarJson<UsuarioQlik>({
      metodo: "GET",
      ruta: `/api/v1/users/${encodeURIComponent(id)}`,
      consulta: campos ? { fields: campos } : undefined,
    });
  }

  async listarAutomatizaciones(
    consulta: Record<string, string | number | boolean | undefined> = {},
  ) {
    const respuesta = await this.solicitarJson<ListaQlik<AutomatizacionQlik>>({
      metodo: "GET",
      ruta: "/api/workflows/automations",
      consulta,
    });
    return respuesta.data ?? [];
  }

  async listarConectoresAutomatizacion(): Promise<
    ConectorAutomatizacionQlik[]
  > {
    const respuesta = await this.solicitarJson<
      ListaQlik<ConectorAutomatizacionQlik>
    >({ metodo: "GET", ruta: "/api/workflows/automation-connectors" });
    return respuesta.data ?? [];
  }

  async listarConexionesAutomatizacion(
    consulta: Record<string, string | number | boolean | undefined> = {},
  ): Promise<ConexionAutomatizacionQlik[]> {
    const respuesta = await this.solicitarJson<
      ListaQlik<ConexionAutomatizacionQlik>
    >({
      metodo: "GET",
      ruta: "/api/workflows/automation-connections",
      consulta,
    });
    return respuesta.data ?? [];
  }

  obtenerConexionAutomatizacion(id: string) {
    return this.solicitarJson<ConexionAutomatizacionQlik>({
      metodo: "GET",
      ruta: `/api/workflows/automation-connections/${encodeURIComponent(id)}`,
    });
  }

  actualizarConexionAutomatizacion(
    id: string,
    entrada: { name?: string; params?: Array<{ id: string; value: string }> },
  ) {
    return this.solicitarJson<ConexionAutomatizacionQlik>({
      metodo: "PUT",
      ruta: `/api/workflows/automation-connections/${encodeURIComponent(id)}`,
      cuerpo: entrada,
    });
  }

  async verificarConexionAutomatizacion(id: string) {
    const respuesta = await this.solicitarJson<Record<string, unknown>>({
      metodo: "POST",
      ruta: `/api/workflows/automation-connections/${encodeURIComponent(id)}/actions/check`,
      cuerpo: {},
    });
    return {
      conectada:
        respuesta.is_connected === true || respuesta.connected === true,
      detalle: respuesta,
    };
  }

  obtenerAutomatizacion(id: string) {
    return this.solicitarJson<AutomatizacionQlik>({
      metodo: "GET",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}`,
    });
  }

  actualizarAutomatizacion(
    id: string,
    definicion: {
      name?: string;
      schedules?: Array<Record<string, unknown>>;
      workspace?: Record<string, unknown>;
      description?: string;
      maxConcurrentRuns?: number;
    },
  ) {
    return this.solicitarJson<AutomatizacionQlik>({
      metodo: "PUT",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}`,
      cuerpo: definicion,
    });
  }

  async eliminarAutomatizacion(id: string): Promise<void> {
    await this.solicitarJson<void>({
      metodo: "DELETE",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}`,
    });
  }

  async listarEjecuciones(
    automatizacionId: string,
    opciones: { limit?: number; sort?: "asc" | "desc" } = {},
  ) {
    const respuesta = await this.solicitarJson<ListaQlik<EjecucionQlik>>({
      metodo: "GET",
      ruta: `/api/workflows/automations/${encodeURIComponent(automatizacionId)}/runs`,
      consulta: {
        limit: opciones.limit ?? 10,
        sort: opciones.sort === "asc" ? "+startTime" : "-startTime",
      },
    });
    return respuesta.data ?? [];
  }

  async ejecutarAutomatizacion(id: string): Promise<{ runId: string }> {
    const ejecucion = await this.solicitarJson<EjecucionQlik>({
      metodo: "POST",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}/runs`,
      cuerpo: { context: "api" },
    });
    return { runId: ejecucion.id };
  }

  async detenerAutomatizacion(id: string, runId: string): Promise<void> {
    await this.solicitarJson<void>({
      metodo: "POST",
      ruta: `/api/workflows/automations/${encodeURIComponent(
        id,
      )}/runs/${encodeURIComponent(runId)}/actions/stop`,
    });
  }

  async copiarAutomatizacion(
    id: string,
    nombre: string,
  ): Promise<{ id: string }> {
    return this.solicitarJson<{ id: string }>({
      metodo: "POST",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}/actions/copy`,
      cuerpo: { name: nombre },
    });
  }

  async cambiarEspacioAutomatizacion(
    id: string,
    espacioId: string,
  ): Promise<void> {
    await this.solicitarJson<void>({
      metodo: "POST",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}/actions/change-space`,
      cuerpo: { spaceId: espacioId },
    });
  }

  async cambiarPropietarioAutomatizacion(
    id: string,
    usuarioId: string,
  ): Promise<void> {
    await this.solicitarJson<void>({
      metodo: "POST",
      ruta: `/api/workflows/automations/${encodeURIComponent(id)}/actions/change-owner`,
      cuerpo: { userId: usuarioId },
    });
  }

  async listarFlujos(espacioId?: string): Promise<FlujoQlik[]> {
    const consulta: Record<string, string | number | boolean | undefined> = {
      resourceType: "app",
      limit: 100,
    };
    if (espacioId) consulta.spaceId = espacioId;
    const items = await this.listarItems(consulta);
    return items
      .filter((item) => {
        const subtipo = String(item.resourceSubType ?? "").toLowerCase();
        const uso = String(
          item.resourceAttributes?.usage ??
            item.resourceCustomAttributes?.usage ??
            "",
        ).toLowerCase();
        return (
          subtipo === "qix-df" ||
          subtipo === "dataflow-prep" ||
          uso === "dataflow_prep"
        );
      })
      .filter((item) =>
        obtenerDescripcionItem(item)
          .toLocaleLowerCase("es")
          .includes("qlik generator"),
      )
      .map((item) => ({
        id: String(item.resourceId ?? item.id),
        appId: obtenerAppIdDataflow(item),
        name: String(item.name ?? ""),
        description: obtenerDescripcionItem(item),
        spaceId: item.spaceId ? String(item.spaceId) : undefined,
        ownerId: item.ownerId ? String(item.ownerId) : undefined,
        creatorId: item.creatorId ? String(item.creatorId) : undefined,
        createdAt: item.resourceCreatedAt
          ? String(item.resourceCreatedAt)
          : undefined,
        updatedAt: item.resourceUpdatedAt
          ? String(item.resourceUpdatedAt)
          : undefined,
      }));
  }

  // La API de items pagina de a 100: sin seguir `next`, los reportes nuevos quedan fuera.
  async listarItems(
    consulta: Record<string, string | number | boolean | undefined> = {},
  ): Promise<ItemQlik[]> {
    const items: ItemQlik[] = [];
    let siguiente: string | undefined;
    for (let pagina = 0; pagina < 50; pagina += 1) {
      const respuesta = await this.solicitarJson<ListaQlik<ItemQlik>>({
        metodo: "GET",
        ruta: siguiente ?? "/api/v1/items",
        ...(siguiente ? {} : { consulta }),
      });
      items.push(...(respuesta.data ?? []));
      siguiente = hrefSiguiente(respuesta.links);
      if (!siguiente) break;
    }
    return items;
  }

  async copiarDataflow(
    id: string,
    nombre: string,
    atributos: { espacioId?: string; descripcion?: string },
  ) {
    const respuesta = await this.solicitarJson<{
      details?: {
        attributes?: Record<string, unknown> & {
          id?: string;
          name?: string;
        };
      };
    }>({
      metodo: "POST",
      ruta: `/api/v1/dataflow-apps/${encodeURIComponent(id)}/actions/copy`,
      cuerpo: {
        name: nombre,
        usage: "DATAFLOW_PREP",
        ...(atributos.espacioId ? { spaceId: atributos.espacioId } : {}),
      },
    });
    const atributosCopia = respuesta.details?.attributes;
    if (!atributosCopia?.id) {
      throw new Error("Qlik no devolvió el ID de la copia creada");
    }
    const { custom: atributosPersonalizados = {}, ...atributosRecurso } =
      atributosCopia;
    let registroPendiente = false;
    try {
      await this.solicitarJson<unknown>({
        metodo: "POST",
        ruta: "/api/v1/items",
        cuerpo: {
          name: atributosCopia.name || nombre,
          resourceId: atributosCopia.id,
          resourceType: "app",
          description: String(
            atributosCopia.description ?? atributos.descripcion ?? "",
          ).slice(0, 200),
          resourceAttributes: atributosRecurso,
          resourceCustomAttributes: atributosPersonalizados,
          resourceCreatedAt:
            atributosCopia.createdDate ?? new Date().toISOString(),
          resourceCreatedBySubject: atributosCopia.owner,
          spaceId: atributosCopia.spaceId ?? atributos.espacioId,
        },
      });
    } catch {
      registroPendiente = true;
    }
    return {
      id: atributosCopia.id,
      nombre: atributosCopia.name || nombre,
      ...(typeof atributosCopia.spaceId === "string"
        ? { espacioId: atributosCopia.spaceId }
        : {}),
      registroPendiente,
    };
  }

  async moverDataflow(appId: string, espacioId?: string): Promise<void> {
    if (espacioId) {
      await this.solicitarJson<unknown>({
        metodo: "PUT",
        ruta: `/api/v1/apps/${encodeURIComponent(appId)}/space`,
        cuerpo: { spaceId: espacioId },
      });
      return;
    }
    await this.solicitarJson<unknown>({
      metodo: "DELETE",
      ruta: `/api/v1/apps/${encodeURIComponent(appId)}/space`,
    });
  }

  obtenerScriptApp(
    appId: string,
    scriptId = "current",
  ): Promise<{ script: string; versionMessage?: string }> {
    return this.solicitarJson<{ script: string; versionMessage?: string }>({
      metodo: "GET",
      ruta: `/api/v1/apps/${encodeURIComponent(appId)}/scripts/${encodeURIComponent(scriptId)}`,
    });
  }

  async validarScriptApp(script: string) {
    const respuesta = await this.solicitarJson<{
      Errors?: Array<Record<string, unknown>>;
      Warnings?: Array<Record<string, unknown>>;
    }>({
      metodo: "POST",
      ruta: "/api/v1/apps/validatescript",
      cuerpo: { script },
    });
    const mapear = (item: Record<string, unknown>) => ({
      mensaje: String(item.Msg ?? "Error de validación de Qlik"),
      ...(typeof item.Tab === "number" ? { pestana: item.Tab } : {}),
      ...(typeof item.Line === "number" ? { linea: item.Line } : {}),
      ...(typeof item.Column === "number" ? { columna: item.Column } : {}),
      ...(typeof item.Info === "string" ? { informacion: item.Info } : {}),
    });
    return {
      errores: (respuesta.Errors ?? []).map(mapear),
      advertencias: (respuesta.Warnings ?? []).map(mapear),
    };
  }
}

function obtenerAppIdDataflow(item: ItemQlik): string {
  const atributos = item.resourceAttributes;
  const appId = atributos?.appId ?? atributos?.id;
  if (typeof appId === "string" && appId.trim()) return appId.trim();

  const sourceSystemId = atributos?.sourceSystemId;
  if (typeof sourceSystemId === "string" && sourceSystemId.trim()) {
    return sourceSystemId.replace(/^QIX-DF_/i, "").trim();
  }

  return String(item.resourceId ?? item.id);
}

function hrefSiguiente(links: unknown): string | undefined {
  const href = (links as { next?: { href?: unknown } } | undefined)?.next?.href;
  if (typeof href !== "string") return undefined;
  const url = new URL(href);
  return `${url.pathname}${url.search}`;
}

function obtenerDescripcionItem(item: ItemQlik): string {
  const descripcion = item.description;
  if (typeof descripcion === "string") return descripcion;

  const descripcionRecurso = item.resourceAttributes?.description;
  return typeof descripcionRecurso === "string" ? descripcionRecurso : "";
}

async function leerCuerpoError(
  respuesta: Response,
  retryAfter?: number,
): Promise<unknown> {
  const tipo = respuesta.headers.get("content-type") ?? "";
  if (tipo.includes("application/json")) {
    const json = await respuesta.json().catch(() => undefined);
    if (json && retryAfter !== undefined) {
      const cuerpo = json as Record<string, unknown>;
      if (!cuerpo.errors || !Array.isArray(cuerpo.errors)) {
        cuerpo.errors = [];
      }
      if (Array.isArray(cuerpo.errors) && cuerpo.errors.length > 0) {
        (cuerpo.errors[0] as Record<string, unknown>)["retry-after"] =
          retryAfter;
      }
    }
    return json;
  }
  const texto = await respuesta.text().catch(() => "");
  return texto ? { detail: texto.slice(0, 4000) } : undefined;
}
