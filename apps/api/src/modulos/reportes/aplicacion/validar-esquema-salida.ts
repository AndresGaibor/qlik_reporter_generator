import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import type { EstimacionConsultaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import type { PreparacionDataflowActual } from "./preflight-dataflow.js";

export function validarEsquemaSalida(
  preparacion: PreparacionDataflowActual,
  estimacion: EstimacionConsultaBigQuery,
  esquemaObligatorio: boolean,
): void {
  if (!esquemaObligatorio) return;
  const columns = estimacion.esquema?.columns;
  if (
    !columns?.length ||
    !preparacion.esquemaSalidaConocido ||
    columns.length !== preparacion.camposSalida.length ||
    columns.some((column, index) => column !== preparacion.camposSalida[index])
  )
    throw new ErrorAplicacion(
      "BIGQUERY_ESQUEMA_SALIDA_INCOMPATIBLE",
      "El esquema real de salida no coincide con el contrato del compilador",
      422,
    );
}
