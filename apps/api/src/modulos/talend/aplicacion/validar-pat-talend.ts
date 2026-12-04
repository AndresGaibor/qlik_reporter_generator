export type ResultadoValidacionPat =
  | { estado: "aceptado"; detalle: string }
  | { estado: "rechazado"; detalle: string }
  | { estado: "permisos_insuficientes"; detalle: string }
  | { estado: "tarea_no_disponible"; detalle: string }
  | { estado: "region_no_verificable"; detalle: string }
  | { estado: "servicio_no_disponible"; detalle: string }
  | { estado: "inconcluso"; detalle: string };

/**
 * Valida un PAT contra un endpoint de lectura de Talend.
 * No ejecuta tareas ni persiste el token.
 */
export async function validarPatTalend(
  entrada: {
    region: string;
    apiToken: string;
    tareaId?: string | null;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<ResultadoValidacionPat> {
  const region = entrada.region.trim().toLowerCase();
  if (!/^(us|eu|ap)$/.test(region)) {
    return {
      estado: "region_no_verificable",
      detalle: `Región de Talend no reconocida: ${entrada.region}`,
    };
  }
  if (!entrada.tareaId) {
    return {
      estado: "inconcluso",
      detalle: "No hay un Task ID configurado para comprobar acceso de lectura",
    };
  }
  let respuesta: Response;
  try {
    respuesta = await fetchImpl(
      `https://api.${region}.cloud.talend.com/processing/executables/tasks/${encodeURIComponent(entrada.tareaId)}/executions?limit=1`,
      {
        headers: {
          Authorization: `Bearer ${entrada.apiToken.trim()}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch (error) {
    return {
      estado: "servicio_no_disponible",
      detalle:
        error instanceof Error
          ? `Talend no respondió: ${error.message}`
          : "Talend no respondió",
    };
  }
  if (respuesta.status === 401) {
    return {
      estado: "rechazado",
      detalle: "Talend rechazó el Personal Access Token (HTTP 401)",
    };
  }
  if (respuesta.status === 403) {
    return {
      estado: "permisos_insuficientes",
      detalle:
        "El token fue aceptado por Talend, pero no tiene permiso para consultar la tarea (HTTP 403)",
    };
  }
  if (respuesta.status === 404) {
    return {
      estado: "tarea_no_disponible",
      detalle: "Talend no encontró la tarea configurada (HTTP 404)",
    };
  }
  if (respuesta.status === 429 || respuesta.status >= 500) {
    return {
      estado: "servicio_no_disponible",
      detalle: `Talend no está disponible temporalmente (HTTP ${respuesta.status})`,
    };
  }
  if (!respuesta.ok) {
    return {
      estado: "inconcluso",
      detalle: `Talend devolvió HTTP ${respuesta.status} al validar el token`,
    };
  }
  return {
    estado: "aceptado",
    detalle:
      "El token puede leer el historial de la tarea. La ejecución no fue probada.",
  };
}
