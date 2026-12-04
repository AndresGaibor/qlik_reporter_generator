import type {
  CategoriaError,
  ServicioDiagnostico,
  SeveridadIncidente,
} from "@qlik/contratos/diagnostico";

export interface DefinicionError {
  servicio: ServicioDiagnostico;
  operacion: string;
  etapa?: string;
  categoria: CategoriaError;
  severidad: SeveridadIncidente;
  reintentable: boolean;
  explicacion: string;
  causasPosibles: string[];
  accionesRecomendadas: string[];
}

const catalogo: Record<string, Omit<DefinicionError, "operacion" | "etapa">> = {
  NO_AUTORIZADO: {
    servicio: "autenticacion",
    categoria: "autenticacion",
    severidad: "advertencia",
    reintentable: false,
    explicacion: "La solicitud no tiene una sesión válida.",
    causasPosibles: [
      "La sesión expiró o fue revocada.",
      "La cookie de sesión no llegó al servidor.",
    ],
    accionesRecomendadas: ["Iniciar sesión nuevamente."],
  },
  NO_ENCONTRADO: {
    servicio: "aplicacion",
    categoria: "validacion",
    severidad: "advertencia",
    reintentable: false,
    explicacion: "El recurso solicitado no existe o no está disponible.",
    causasPosibles: [
      "El identificador es incorrecto o el recurso fue eliminado.",
    ],
    accionesRecomendadas: ["Verificar el enlace o volver al listado."],
  },
  CONFLICTO: {
    servicio: "aplicacion",
    categoria: "concurrencia",
    severidad: "advertencia",
    reintentable: false,
    explicacion: "La operación choca con el estado actual del recurso.",
    causasPosibles: ["Otra operación modificó el recurso al mismo tiempo."],
    accionesRecomendadas: ["Actualizar la información antes de reintentar."],
  },
  LIMITE_SOLICITUDES_EXCEDIDO: {
    servicio: "aplicacion",
    categoria: "limite_solicitudes",
    severidad: "advertencia",
    reintentable: true,
    explicacion: "Se superó el límite temporal de solicitudes.",
    causasPosibles: ["Reintentos automáticos o uso concurrente intensivo."],
    accionesRecomendadas: ["Esperar el tiempo indicado antes de reintentar."],
  },
  TENANT_QLIK_INVALIDO: {
    servicio: "autenticacion",
    categoria: "configuracion",
    severidad: "error",
    reintentable: false,
    explicacion:
      "El tenant de Qlik indicado no está registrado o está inactivo.",
    causasPosibles: [
      "El host no pertenece a un tenant configurado.",
      "El tenant fue desconectado o suspendido.",
    ],
    accionesRecomendadas: [
      "Revisar la configuración del tenant en administración.",
    ],
  },
  OAUTH_ESTADO_INVALIDO: {
    servicio: "qlik_oauth",
    categoria: "autenticacion",
    severidad: "advertencia",
    reintentable: false,
    explicacion: "El retorno de Qlik no coincide con el inicio de sesión.",
    causasPosibles: [
      "El intento expiró o se reutilizó el callback.",
      "Las cookies del flujo OAuth no estaban disponibles.",
    ],
    accionesRecomendadas: ["Iniciar sesión desde el principio."],
  },
  QLIK_RATE_LIMIT: {
    servicio: "qlik_automate",
    categoria: "limite_solicitudes",
    severidad: "advertencia",
    reintentable: true,
    explicacion: "Qlik rechazó temporalmente la solicitud por límite de uso.",
    causasPosibles: ["Demasiadas solicitudes en poco tiempo."],
    accionesRecomendadas: ["Esperar antes de reintentar."],
  },
  QLIK_NO_AUTORIZADO: {
    servicio: "qlik_automate",
    categoria: "autorizacion",
    severidad: "error",
    reintentable: false,
    explicacion: "Qlik rechazó las credenciales o permisos de la solicitud.",
    causasPosibles: [
      "El token de acceso expiró o fue revocado.",
      "La identidad no tiene el scope requerido.",
    ],
    accionesRecomendadas: ["Revisar la conexión OAuth del tenant."],
  },
  TALEND_AUTENTICACION: {
    servicio: "talend",
    categoria: "autenticacion",
    severidad: "error",
    reintentable: false,
    explicacion: "Talend rechazó la autenticación de la conexión utilizada.",
    causasPosibles: [
      "El Personal Access Token de la conexión está vencido, revocado o es incorrecto.",
      "La conexión de Qlik Automate quedó desactualizada.",
    ],
    accionesRecomendadas: [
      "Revisar y actualizar la conexión Talend en Qlik Automate.",
    ],
  },
  BIGQUERY_NO_CONFIGURADO: {
    servicio: "bigquery",
    categoria: "configuracion",
    severidad: "error",
    reintentable: false,
    explicacion: "La organización no tiene una conexión BigQuery utilizable.",
    causasPosibles: ["Falta configurar proyecto, dataset o credenciales."],
    accionesRecomendadas: ["Revisar la configuración de BigQuery del tenant."],
  },
  BIGQUERY_INCOMPLETO: {
    servicio: "bigquery",
    categoria: "configuracion",
    severidad: "error",
    reintentable: false,
    explicacion: "La conexión BigQuery está incompleta.",
    causasPosibles: ["Falta el proyecto o el dataset predeterminado."],
    accionesRecomendadas: [
      "Completar la configuración de BigQuery del tenant.",
    ],
  },

  DESPACHO_INCIERTO: {
    servicio: "motor_ejecuciones",
    categoria: "resultado_desconocido",
    severidad: "critica",
    reintentable: false,
    explicacion:
      "No se pudo confirmar si la ejecución remota llegó a iniciarse.",
    causasPosibles: [
      "La solicitud se envió pero Qlik no devolvió confirmación.",
      "Un timeout ocurrió después de enviar el despacho.",
    ],
    accionesRecomendadas: [
      "Revisar los runs de Qlik del worker antes de iniciar otra ejecución.",
    ],
  },
  DESPACHO_RECHAZADO: {
    servicio: "motor_ejecuciones",
    categoria: "procesamiento",
    severidad: "error",
    reintentable: true,
    explicacion: "Qlik rechazó la solicitud de ejecución.",
    causasPosibles: [
      "El worker está ocupado o su contrato es incompatible.",
      "La conexión externa del worker no está disponible.",
    ],
    accionesRecomendadas: [
      "Revisar el worker y su conexión antes de reintentar.",
    ],
  },
  RECONCILIACION_AGOTADA: {
    servicio: "motor_ejecuciones",
    categoria: "resultado_desconocido",
    severidad: "critica",
    reintentable: false,
    explicacion:
      "La reconciliación automática agotó sus intentos sin evidencia concluyente.",
    causasPosibles: [
      "El run remoto no está disponible en Qlik.",
      "BigQuery no confirmó la evidencia de finalización.",
    ],
    accionesRecomendadas: [
      "Revisar la ejecución y solicitar una reconciliación administrativa.",
    ],
  },
  ERROR_INTERNO: {
    servicio: "aplicacion",
    categoria: "procesamiento",
    severidad: "critica",
    reintentable: true,
    explicacion: "La aplicación no pudo completar la operación.",
    causasPosibles: ["Fallo inesperado no clasificado."],
    accionesRecomendadas: ["Compartir la referencia con soporte."],
  },
};

export function clasificarError(entrada: {
  codigo?: string | null;
  estadoHttp?: number | null;
  servicio?: ServicioDiagnostico;
  operacion?: string;
  etapa?: string;
}): DefinicionError {
  const codigo = entrada.codigo?.toUpperCase() ?? "";
  const base =
    catalogo[codigo] ??
    (codigo.startsWith("QLIK_") ? catalogo.QLIK_NO_AUTORIZADO : undefined) ??
    clasificarPorEstado(entrada.estadoHttp ?? 500);

  return {
    ...base,
    servicio: entrada.servicio ?? base.servicio,
    operacion: entrada.operacion ?? "solicitud",
    ...(entrada.etapa ? { etapa: entrada.etapa } : {}),
  };
}

function clasificarPorEstado(
  estado: number,
): Omit<DefinicionError, "operacion" | "etapa"> {
  if (estado === 401)
    return {
      servicio: "autenticacion",
      categoria: "autenticacion",
      severidad: "advertencia",
      reintentable: false,
      explicacion: "La solicitud requiere autenticación.",
      causasPosibles: ["Sesión ausente o expirada."],
      accionesRecomendadas: ["Iniciar sesión nuevamente."],
    };
  if (estado === 403)
    return {
      servicio: "aplicacion",
      categoria: "autorizacion",
      severidad: "advertencia",
      reintentable: false,
      explicacion: "La solicitud no tiene permisos suficientes.",
      causasPosibles: ["El usuario no pertenece al alcance autorizado."],
      accionesRecomendadas: ["Solicitar acceso al administrador."],
    };
  if (estado === 404) return catalogo.NO_ENCONTRADO;
  if (estado === 409) return catalogo.CONFLICTO;
  if (estado === 429) return catalogo.LIMITE_SOLICITUDES_EXCEDIDO;
  return catalogo.ERROR_INTERNO;
}
