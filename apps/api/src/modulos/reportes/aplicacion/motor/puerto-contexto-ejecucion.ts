import type { PuertoAlmacenamientoDescargas } from "../../../descargas/aplicacion/puerto-almacenamiento-descargas.js";
import type { PuertoJobsBigQuery } from "../../../google-cloud/aplicacion/puerto-jobs-bigquery.js";
import type { PuertoQlik } from "../../../qlik/aplicacion/puertos/puerto-qlik.js";
import type { EjecucionReportePersistida } from "../puertos/puerto-repositorio-reportes.js";

export type EstadoCredencialQlik =
  | "valida"
  | "expirada"
  | "revocada"
  | "no_disponible";

export interface ResolucionQlikEjecucion {
  estado: EstadoCredencialQlik;
  qlik?: PuertoQlik;
  motivo?: string;
}

export interface ResolucionGoogleEjecucion {
  estado: "valida" | "no_disponible";
  jobs?: PuertoJobsBigQuery;
  almacenamiento?: PuertoAlmacenamientoDescargas;
  projectId?: string;
  dataset?: string;
  gcsUri?: string;
  motivo?: string;
}

export interface PuertoContextoEjecucion {
  resolverQlik(
    ejecucion: EjecucionReportePersistida,
  ): Promise<ResolucionQlikEjecucion>;
  resolverGoogle(
    ejecucion: EjecucionReportePersistida,
  ): Promise<ResolucionGoogleEjecucion>;
}
