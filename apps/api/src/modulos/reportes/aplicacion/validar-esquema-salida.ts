import { ErrorAplicacion } from "../../../nucleo/errores/error-aplicacion.js";
import type { EstimacionConsultaBigQuery } from "../../google-cloud/dominio/metadata-bigquery.js";
import { firmaCampos } from "./compilador-vnext/huella-esquema.js";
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
  const fields = estimacion.esquema?.fields;
  if (
    preparacion.firmaEsquemaNativo &&
    (!fields ||
      columns.some(
        (name) => !Object.hasOwn(fields, name) || !fields[name]?.type,
      ) ||
      JSON.stringify(firmaCampos(fields, [...columns])) !==
        preparacion.firmaEsquemaNativo)
  )
    throw new ErrorAplicacion(
      "BIGQUERY_ESQUEMA_SALIDA_CAMBIADO",
      "El esquema de BigQuery cambió durante la preparación. Vuelve a validar el reporte.",
      422,
    );
}
