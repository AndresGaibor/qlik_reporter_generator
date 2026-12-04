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
          mensaje:
            nombreEndpoint || datasource
              ? `${nombreEndpoint ?? datasource}: ${mensaje}`
              : mensaje,
        };
      }
    }
    if (Number.isFinite(status) && status > 0) {
      return {
        etapa: esTalend ? "talend" : "ejecucion-qlik",
        mensaje: `${nombreEndpoint ?? datasource ?? "El proveedor"} respondió HTTP ${status} sin detalle textual`,
      };
    }
  }
  const serializado = serializarError(error);
  return {
    etapa: contieneTalend ? "talend" : "ejecucion-qlik",
    mensaje: serializado ?? null,
  };
}

function serializarError(error: unknown): string | null {
  if (typeof error === "string" && error.trim())
    return error.trim().slice(0, 1_000);
  if (
    !error ||
    (typeof error === "object" && Object.keys(error).length === 0)
  ) {
    return null;
  }
  try {
    const json = JSON.stringify(sanitizar(error));
    return json && json !== "{}" ? json.slice(0, 1_000) : null;
  } catch {
    return null;
  }
}

function sanitizar(valor: unknown, profundidad = 0): unknown {
  if (profundidad > 6) return "[truncado]";
  if (Array.isArray(valor)) {
    return valor.slice(0, 20).map((item) => sanitizar(item, profundidad + 1));
  }
  if (valor && typeof valor === "object") {
    const salida: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(
      valor as Record<string, unknown>,
    )) {
      if (/token|secret|password|authorization|credential/i.test(clave)) {
        salida[clave] = "[oculto]";
      } else {
        salida[clave] = sanitizar(contenido, profundidad + 1);
      }
    }
    return salida;
  }
  return valor;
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
