import { and, eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion.js";
import {
  credencialesQlik,
  identidadesQlik,
  tenantsQlik,
} from "../../../plataforma/persistencia/esquema.js";
import { servicioCifrado } from "../../../plataforma/seguridad/servicio-cifrado.js";
import { parsearUriGcsPermitida } from "../../descargas/aplicacion/puerto-almacenamiento-descargas.js";
import { ClienteGcs } from "../../descargas/infraestructura/cliente-gcs.js";
import { ClienteJobsBigQuery } from "../../google-cloud/infraestructura/cliente-jobs-bigquery.js";
import {
  type ConfiguracionGoogleCloud,
  ResolverConfiguracionGoogleCloudPostgres,
} from "../../google-cloud/infraestructura/resolver-configuracion-google-cloud-postgres.js";
import { ClienteHttpQlik } from "../../qlik/infraestructura/publico.js";
import type {
  PuertoContextoEjecucion,
  ResolucionGoogleEjecucion,
  ResolucionQlikEjecucion,
} from "../aplicacion/motor/puerto-contexto-ejecucion.js";
import type { EjecucionReportePersistida } from "../aplicacion/puertos/puerto-repositorio-reportes.js";

export class ResolutorContextoEjecucionPostgres
  implements PuertoContextoEjecucion
{
  private readonly google: ResolverConfiguracionGoogleCloudPostgres;

  constructor(private readonly db: ConexionDb) {
    this.google = new ResolverConfiguracionGoogleCloudPostgres(db);
  }

  async resolverQlik(
    ejecucion: EjecucionReportePersistida,
  ): Promise<ResolucionQlikEjecucion> {
    if (!ejecucion.ejecutadoPorUsuarioId) {
      return {
        estado: "no_disponible",
        motivo:
          "La ejecución no tiene usuario solicitante y no se puede resolver una credencial Qlik",
      };
    }
    const [fila] = await this.db
      .select({
        host: tenantsQlik.host,
        estado: credencialesQlik.estado,
        tokenExpiraEn: credencialesQlik.tokenExpiraEn,
        tokenAccesoCifrado: credencialesQlik.tokenAccesoCifrado,
      })
      .from(identidadesQlik)
      .innerJoin(tenantsQlik, eq(tenantsQlik.id, identidadesQlik.tenantQlikId))
      .innerJoin(
        credencialesQlik,
        eq(credencialesQlik.identidadQlikId, identidadesQlik.id),
      )
      .where(
        and(
          eq(identidadesQlik.tenantQlikId, ejecucion.tenantQlikId),
          eq(identidadesQlik.usuarioId, ejecucion.ejecutadoPorUsuarioId),
        ),
      )
      .limit(1);

    if (!fila) {
      return {
        estado: "no_disponible",
        motivo: "El usuario no tiene una identidad Qlik vinculada al tenant",
      };
    }
    if (fila.estado === "revocada") {
      return { estado: "revocada", motivo: "La credencial Qlik fue revocada" };
    }
    if (fila.estado !== "activa" || fila.tokenExpiraEn <= new Date()) {
      return {
        estado: "expirada",
        motivo: "La credencial Qlik expiró y requiere reconexión",
      };
    }
    try {
      const datos = JSON.parse(fila.tokenAccesoCifrado) as {
        cifrado: string;
        iv: string;
        tag: string;
      };
      return {
        estado: "valida",
        qlik: new ClienteHttpQlik(
          fila.host,
          servicioCifrado.descifrar(datos.cifrado, datos.iv, datos.tag),
        ),
      };
    } catch {
      return {
        estado: "no_disponible",
        motivo: "No se pudo descifrar la credencial Qlik persistida",
      };
    }
  }

  async resolverGoogle(
    ejecucion: EjecucionReportePersistida,
  ): Promise<ResolucionGoogleEjecucion> {
    let configuracion: ConfiguracionGoogleCloud;
    try {
      configuracion = await this.google.resolver(
        ejecucion.organizacionId,
        ejecucion.tenantQlikId,
      );
    } catch (error) {
      return {
        estado: "no_disponible",
        motivo:
          error instanceof Error
            ? error.message
            : "La conexión Google Cloud no está disponible",
      };
    }
    const projectId = ejecucion.bigqueryProjectId ?? configuracion.projectId;
    const jobs = new ClienteJobsBigQuery({
      projectId,
      credencialesJson: configuracion.credencialesJson || undefined,
    });
    let almacenamiento: ClienteGcs | undefined;
    try {
      const { bucket } = parsearUriGcsPermitida(ejecucion.uriBaseGcs);
      almacenamiento = new ClienteGcs({
        projectId,
        credencialesJson: configuracion.credencialesJson || undefined,
        bucket,
      });
    } catch {
      almacenamiento = undefined;
    }
    return {
      estado: "valida",
      jobs,
      almacenamiento,
      projectId,
      dataset: configuracion.dataset,
      gcsUri: configuracion.gcsUri,
    };
  }
}
