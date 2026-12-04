export const INTEGRACIONES = [
  "postgres",
  "qlik",
  "qlik_automate",
  "talend_pat",
  "talend_service_account",
  "bigquery",
  "gcs",
  "motor",
] as const;
export type Integracion = (typeof INTEGRACIONES)[number];

export const ESTADOS_SALUD = [
  "no_configurada",
  "sin_verificar",
  "verificando",
  "operativa",
  "operativa_con_advertencias",
  "degradada",
  "no_disponible",
  "permisos_insuficientes",
  "configuracion_invalida",
  "no_habilitada",
  "no_aplica",
  "no_verificable",
  "desactualizada",
] as const;
export type EstadoSalud = (typeof ESTADOS_SALUD)[number];

export type NivelVerificacion = 1 | 2 | 3;

export interface ResultadoVerificacion {
  integracion: Integracion;
  estado: EstadoSalud;
  nivel: NivelVerificacion;
  configuracionId: string | null;
  versionConfiguracion: string | null;
  alcance: string;
  detalle: Record<string, unknown>;
  capacidadesVerificadas: string[];
  capacidadesNoVerificadas: string[];
  codigoError: string | null;
  duracionMs: number;
  verificadoEn: Date;
  exitoso: boolean;
}

export interface SaludTenant {
  organizacionId: string;
  tenantQlikId: string;
  modoEjecucion: "qlik_automate" | "talend_api";
  requeridas: Integracion[];
  opcionales: Integracion[];
  integraciones: Array<ResultadoVerificacion & { vigente: boolean }>;
  resumen: {
    operativas: number;
    degradadas: number;
    pendientes: number;
    opcionalesDeshabilitadas: number;
  };
  verificadoEn: Date | null;
}

export const VIGENCIA_MS: Record<Integracion, number> = {
  postgres: 5 * 60_000,
  qlik: 10 * 60_000,
  qlik_automate: 10 * 60_000,
  talend_pat: 15 * 60_000,
  talend_service_account: 10 * 60_000,
  bigquery: 15 * 60_000,
  gcs: 15 * 60_000,
  motor: 5 * 60_000,
};

export function matrizIntegraciones(modo: "qlik_automate" | "talend_api"): {
  requeridas: Integracion[];
  opcionales: Integracion[];
} {
  if (modo === "talend_api") {
    return {
      requeridas: [
        "postgres",
        "qlik",
        "talend_service_account",
        "bigquery",
        "gcs",
        "motor",
      ],
      opcionales: ["qlik_automate", "talend_pat"],
    };
  }
  return {
    requeridas: [
      "postgres",
      "qlik",
      "qlik_automate",
      "talend_pat",
      "bigquery",
      "gcs",
    ],
    opcionales: ["talend_service_account", "motor"],
  };
}
