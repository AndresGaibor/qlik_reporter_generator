import type {
  EstadoDespachoEjecucionReporte,
  EstadoReconciliacionEjecucionReporte,
} from "@qlik/contratos";

export type {
  EstadoDespachoEjecucionReporte,
  EstadoReconciliacionEjecucionReporte,
};

export type TipoTrabajoEjecucion =
  | "despacho"
  | "reconciliacion"
  | "cancelacion";

export type EstadoTrabajoEjecucion =
  | "pendiente"
  | "reservado"
  | "finalizado"
  | "fallido"
  | "bloqueado";

export interface TrabajoEjecucionPersistido {
  id: string;
  organizacionId: string;
  tenantQlikId: string;
  ejecucionReporteId: string;
  tipo: TipoTrabajoEjecucion;
  estado: EstadoTrabajoEjecucion;
  intentos: number;
  maxIntentos: number;
  disponibleEn: Date;
  leaseHasta: Date | null;
  leasePropietario: string | null;
  versionReserva: number;
  ultimoErrorCodigo: string | null;
  ultimoErrorMensaje: string | null;
  creadoEn: Date;
  actualizadoEn: Date;
  finalizadoEn: Date | null;
}

export type ModoMotorEjecucion = "activo" | "drenando" | "desactivado";

export interface ConfiguracionMotorEjecucion {
  activo: boolean;
  modo: ModoMotorEjecucion;
  usarDespachoLegacy: boolean;
  propietario: string;
  intervaloReservaMs: number;
  leaseMs: number;
  concurrencia: number;
  intervaloActivoMs: number;
  intervaloDesconocidoMs: number;
  intervaloCancelacionMs: number;
  intervaloBloqueadoMs: number;
  maxIntentos: number;
  maxIntentosReconciliacion: number;
  backoffBaseMs: number;
  backoffMaximoMs: number;
  apagadoMaximoMs: number;
}

export function cargarConfiguracionMotor(
  entorno: Record<string, string | undefined> = process.env,
): ConfiguracionMotorEjecucion {
  const entero = (
    clave: string,
    defecto: number,
    minimo: number,
    maximo: number,
  ): number => {
    const valor = Number(entorno[clave]);
    if (!Number.isInteger(valor)) return defecto;
    return Math.min(Math.max(valor, minimo), maximo);
  };
  const modoEnv = entorno.MOTOR_MODO?.trim().toLowerCase();
  const modo: ModoMotorEjecucion =
    modoEnv === "activo" || modoEnv === "drenando" || modoEnv === "desactivado"
      ? modoEnv
      : (entorno.MOTOR_EJECUCION_ACTIVO ?? "true") !== "false"
        ? "activo"
        : "desactivado";
  return {
    activo: modo !== "desactivado",
    modo,
    usarDespachoLegacy: !modoEnv && modo === "desactivado",
    propietario:
      entorno.MOTOR_EJECUCION_PROPIETARIO ??
      `${process.pid}-${Math.random().toString(36).slice(2, 10)}`,
    intervaloReservaMs: entero(
      "MOTOR_INTERVALO_RESERVA_MS",
      2_000,
      250,
      60_000,
    ),
    leaseMs: entero("MOTOR_LEASE_MS", 60_000, 5_000, 900_000),
    concurrencia: entero("MOTOR_CONCURRENCIA", 4, 1, 32),
    intervaloActivoMs: entero(
      "MOTOR_INTERVALO_ACTIVO_MS",
      8_000,
      2_000,
      120_000,
    ),
    intervaloDesconocidoMs: entero(
      "MOTOR_INTERVALO_DESCONOCIDO_MS",
      25_000,
      5_000,
      300_000,
    ),
    intervaloCancelacionMs: entero(
      "MOTOR_INTERVALO_CANCELACION_MS",
      8_000,
      2_000,
      120_000,
    ),
    intervaloBloqueadoMs: entero(
      "MOTOR_INTERVALO_BLOQUEADO_MS",
      300_000,
      30_000,
      3_600_000,
    ),
    maxIntentos: entero("MOTOR_MAX_INTENTOS", 5, 1, 20),
    maxIntentosReconciliacion: entero(
      "MOTOR_MAX_INTENTOS_RECONCILIACION",
      20,
      3,
      200,
    ),
    backoffBaseMs: entero("MOTOR_BACKOFF_BASE_MS", 2_000, 500, 60_000),
    backoffMaximoMs: entero(
      "MOTOR_BACKOFF_MAXIMO_MS",
      120_000,
      1_000,
      3_600_000,
    ),
    apagadoMaximoMs: entero("MOTOR_APAGADO_MAXIMO_MS", 15_000, 1_000, 120_000),
  };
}

export function conJitter(ms: number): number {
  return Math.round(ms * (0.85 + Math.random() * 0.3));
}
