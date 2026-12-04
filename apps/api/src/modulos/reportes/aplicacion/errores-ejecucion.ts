export interface DetalleErrorEjecucion {
  etapa: string;
  mensaje: string | null;
}

const MENSAJE_AUTENTICACION_TALEND =
  "Talend rechazó la autenticación de la conexión utilizada por Qlik Automate. Un administrador debe verificar el Personal Access Token y sus permisos.";
const MENSAJE_PERMISOS_TALEND =
  "Talend rechazó la operación por permisos insuficientes. Un administrador debe revisar el Personal Access Token y el acceso a la tarea.";

/**
 * Extrae el mensaje real de un error de Qlik Automate.
 * No afirma expiración: un 401 también puede ser revocación o credenciales inválidas.
 */
export function describirErrorEjecucion(error: unknown): DetalleErrorEjecucion {
  const errores = normalizarErrores(error);
  let contieneTalend = false;
  for (const item of errores) {
    const endpoint = comoRegistro(item.endpoint);
    const datasource = textoNoVacio(endpoint?.datasource);
    const nombreEndpoint = textoNoVacio(endpoint?.name);
    const esTalend = `${datasource ?? ""} ${nombreEndpoint ?? ""}`
      .toLowerCase()
      .includes("talend");
    if (esTalend) contieneTalend = true;

    const response = comoRegistro(item.response);
    const status = Number(response?.status);
    if (esTalend && status === 401) {
      return {
        etapa: "talend-autenticacion",
        mensaje: MENSAJE_AUTENTICACION_TALEND,
      };
    }
    if (esTalend && status === 403) {
      return {
        etapa: "talend-autenticacion",
        mensaje: MENSAJE_PERMISOS_TALEND,
      };
    }

    const body = comoRegistro(response?.body);
    for (const valor of [
      body?.message,
      body?.detail,
      item.detail,
      item.message,
      item.error,
    ]) {
      const mensaje = textoNoVacio(valor);
      if (mensaje) {
        return {
          etapa: esTalend ? "talend" : "ejecucion-qlik",
          mensaje,
        };
      }
    }
  }
  return {
    etapa: contieneTalend ? "talend" : "ejecucion-qlik",
    mensaje: null,
  };
}

export function normalizarErrores(
  error: unknown,
): Array<Record<string, unknown>> {
  if (Array.isArray(error)) {
    return error.map(comoRegistro).filter(Boolean) as Array<
      Record<string, unknown>
    >;
  }
  const uno = comoRegistro(error);
  return uno ? [uno] : [];
}

function comoRegistro(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === "object" && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

function textoNoVacio(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}
