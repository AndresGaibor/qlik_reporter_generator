import type { Registrador } from "../../../../plataforma/observabilidad/registrador.js";
import type { ErrorParaDiagnostico } from "../../../diagnostico/aplicacion/servicio-diagnostico.js";
import type { PuertoMotorEjecuciones } from "./puerto-motor-ejecucion.js";
import type {
  ConfiguracionMotorEjecucion,
  TrabajoEjecucionPersistido,
} from "./tipos.js";
import { calcularReintento, esEjecucionTerminal } from "./transiciones.js";

export interface ManejadorTrabajo {
  ejecutar(trabajo: TrabajoEjecucionPersistido): Promise<number | null>;
}

export interface ManejadorReconciliacion {
  ejecutar(ejecucionId: string): Promise<number | null>;
}

export interface DependenciasMotorEjecuciones {
  motor: PuertoMotorEjecuciones;
  despacho: ManejadorTrabajo;
  reconciliacion: ManejadorReconciliacion;
  cancelacion: ManejadorReconciliacion;
  configuracion: ConfiguracionMotorEjecucion;
  registrador: Registrador;
  diagnostico?: {
    registrarError(entrada: ErrorParaDiagnostico): Promise<unknown>;
  };
}

export class MotorEjecuciones {
  private temporizador?: ReturnType<typeof setTimeout>;
  private detenido = false;
  private ejecutando = 0;
  private readonly enVuelo = new Set<Promise<void>>();
  private ultimasMetricasEn = 0;
  private ultimoCicloExitosoEn = 0;

  get ultimoCicloExitoso(): number {
    return this.ultimoCicloExitosoEn;
  }

  constructor(private readonly dependencias: DependenciasMotorEjecuciones) {}

  iniciar(): void {
    if (!this.dependencias.configuracion.activo) {
      this.dependencias.registrador.info("motor.desactivado");
      return;
    }
    this.detenido = false;
    this.dependencias.registrador.info("motor.iniciado", {
      propietario: this.dependencias.configuracion.propietario,
      concurrencia: this.dependencias.configuracion.concurrencia,
    });
    void this.ciclo();
  }

  async detener(): Promise<void> {
    this.detenido = true;
    clearTimeout(this.temporizador);
    this.dependencias.registrador.info("motor.deteniendo", {
      enVuelo: this.ejecutando,
    });
    const limite = Promise.withResolvers<void>();
    setTimeout(limite.resolve, this.dependencias.configuracion.apagadoMaximoMs);
    await Promise.race([Promise.allSettled([...this.enVuelo]), limite.promise]);
  }

  private async ciclo(): Promise<void> {
    if (this.detenido) return;
    try {
      await this.recuperarPendientes();
      this.reservarHastaConcurrencia();
      await this.registrarMetricas();
      this.ultimoCicloExitosoEn = Date.now();
    } catch (error) {
      this.dependencias.registrador.error("motor.ciclo_fallido", {
        error,
      });
    }
    if (this.detenido) return;
    this.temporizador = setTimeout(
      () => void this.ciclo(),
      this.dependencias.configuracion.intervaloReservaMs,
    );
  }

  private reservarHastaConcurrencia(): void {
    const huecos =
      this.dependencias.configuracion.concurrencia - this.ejecutando;
    for (let indice = 0; indice < huecos; indice += 1) {
      const reserva = this.dependencias.motor.reservarSiguienteTrabajo(
        this.dependencias.configuracion.propietario,
        this.dependencias.configuracion.leaseMs,
      );
      this.ejecutando += 1;
      const promesa = reserva
        .then((trabajo) => {
          if (!trabajo) {
            this.ejecutando -= 1;
            return;
          }
          return this.procesar(trabajo);
        })
        .catch((error) => {
          this.ejecutando -= 1;
          this.dependencias.registrador.error("motor.reserva_fallida", {
            error,
          });
        })
        .finally(() => {
          this.enVuelo.delete(promesa);
        }) as Promise<void>;
      this.enVuelo.add(promesa);
    }
  }

  private async procesar(trabajo: TrabajoEjecucionPersistido): Promise<void> {
    const inicio = Date.now();
    const logContexto = {
      trabajoId: trabajo.id,
      ejecucionReporteId: trabajo.ejecucionReporteId,
      tipo: trabajo.tipo,
      intentos: trabajo.intentos,
    };
    this.dependencias.registrador.info("motor.trabajo.inicio", logContexto);
    let reservaPerdida = false;
    const renovacion = setInterval(
      () => {
        void this.dependencias.motor
          .renovarReserva(
            trabajo.id,
            trabajo.versionReserva,
            this.dependencias.configuracion.propietario,
            this.dependencias.configuracion.leaseMs,
          )
          .then((renovada) => {
            if (!renovada) reservaPerdida = true;
          })
          .catch(() => {
            reservaPerdida = true;
          });
      },
      Math.max(1_000, Math.floor(this.dependencias.configuracion.leaseMs / 3)),
    );

    try {
      const demora = await this.ejecutarTrabajo(trabajo);
      if (reservaPerdida) return;
      const completado = await this.dependencias.motor.completarTrabajo(
        trabajo.id,
        trabajo.versionReserva,
      );
      if (completado && demora !== null && demora !== undefined) {
        await this.programarSiguiente(trabajo, demora);
      }
      this.dependencias.registrador.info("motor.trabajo.fin", {
        ...logContexto,
        completado,
        duracionMs: Date.now() - inicio,
      });
    } catch (error) {
      if (reservaPerdida) return;
      const mensaje = error instanceof Error ? error.message : String(error);
      const maxIntentosAlcanzado = trabajo.intentos >= trabajo.maxIntentos;
      const codigo = leerCodigo(error);
      const fallado = await this.dependencias.motor.fallarTrabajo({
        trabajoId: trabajo.id,
        versionReserva: trabajo.versionReserva,
        codigo,
        mensaje,
        disponibleEn: calcularReintento(
          error,
          trabajo.intentos,
          this.dependencias.configuracion,
        ),
        maxIntentosAlcanzado,
      });
      if (fallado) {
        this.dependencias.registrador.advertencia("motor.trabajo_fallido", {
          trabajoId: trabajo.id,
          ejecucionReporteId: trabajo.ejecucionReporteId,
          tipo: trabajo.tipo,
          intentos: trabajo.intentos,
          maxIntentosAlcanzado,
          codigo,
          error,
          duracionMs: Date.now() - inicio,
        });
        if (maxIntentosAlcanzado)
          await this.marcarAgotamiento(trabajo, mensaje, codigo);
      }
    } finally {
      if (reservaPerdida)
        this.dependencias.registrador.advertencia(
          "motor.trabajo.reserva_perdida",
          { ...logContexto, duracionMs: Date.now() - inicio },
        );
      clearInterval(renovacion);
      this.ejecutando -= 1;
    }
  }

  private ejecutarTrabajo(
    trabajo: TrabajoEjecucionPersistido,
  ): Promise<number | null> {
    if (trabajo.tipo === "despacho")
      return this.dependencias.despacho.ejecutar(trabajo);
    if (trabajo.tipo === "cancelacion")
      return this.dependencias.cancelacion.ejecutar(trabajo.ejecucionReporteId);
    return this.dependencias.reconciliacion.ejecutar(
      trabajo.ejecucionReporteId,
    );
  }

  private programarSiguiente(
    trabajo: TrabajoEjecucionPersistido,
    demoraMs: number,
  ) {
    return this.dependencias.motor.crearTrabajo({
      ejecucionReporteId: trabajo.ejecucionReporteId,
      organizacionId: trabajo.organizacionId,
      tenantQlikId: trabajo.tenantQlikId,
      tipo: "reconciliacion",
      disponibleEn: new Date(Date.now() + demoraMs),
    });
  }

  private async marcarAgotamiento(
    trabajo: TrabajoEjecucionPersistido,
    mensaje: string,
    codigo: string,
  ) {
    const ejecucion = await this.dependencias.motor.obtenerEjecucion(
      trabajo.ejecucionReporteId,
    );
    if (!ejecucion || esEjecucionTerminal(ejecucion.estado)) return;
    if (trabajo.tipo === "despacho") {
      if (codigo === "WORKER_BUSY") {
        await this.dependencias.motor.actualizarEjecucionCondicional(
          ejecucion.id,
          { estados: ["preparando"] },
          {
            estadoReconciliacion: "reintentando",
            reconciliacionError:
              "El worker personal sigue ocupado; la solicitud permanece en espera",
            proximaReconciliacionEn: new Date(Date.now() + 30_000),
            ultimaReconciliacionEn: new Date(),
          },
        );
        return;
      }
      if (
        ejecucion.estadoDespacho === "enviando" ||
        ejecucion.estadoDespacho === "resultado_desconocido"
      ) {
        await this.dependencias.motor.actualizarEjecucionCondicional(
          ejecucion.id,
          { estados: ["preparando", "iniciada", "cancelando"] },
          {
            estadoReconciliacion: "requiere_revision",
            reconciliacionError:
              "No se pudo confirmar el despacho remoto; revisa los runs de Qlik antes de reintentar",
            proximaReconciliacionEn: null,
            ultimaReconciliacionEn: new Date(),
          },
        );
        this.registrarIncidente(trabajo, "DESPACHO_INCIERTO", mensaje);
        return;
      }
      await this.dependencias.motor.actualizarEjecucionCondicional(
        ejecucion.id,
        { estados: ["preparando"] },
        {
          estado: "error",
          etapaError: "despacho",
          mensajeError: mensaje.slice(0, 1_000),
          estadoDespacho: "rechazado",
          estadoReconciliacion: "actualizado",
          finalizadoEn: new Date(),
        },
      );
      await this.dependencias.motor.liberarWorkerSiTerminal(ejecucion.id);
      this.registrarIncidente(trabajo, "DESPACHO_RECHAZADO", mensaje);
      return;
    }
    await this.dependencias.motor.actualizarEjecucionCondicional(
      ejecucion.id,
      { estados: ["preparando", "iniciada", "cancelando"] },
      {
        estadoReconciliacion: "requiere_revision",
        reconciliacionError: mensaje.slice(0, 1_000),
        proximaReconciliacionEn: null,
        ultimaReconciliacionEn: new Date(),
      },
    );
    this.registrarIncidente(trabajo, "RECONCILIACION_AGOTADA", mensaje);
  }

  private registrarIncidente(
    trabajo: TrabajoEjecucionPersistido,
    codigo: string,
    mensaje: string,
  ) {
    void this.dependencias.diagnostico?.registrarError({
      codigo,
      estadoHttp: 500,
      servicio: "motor_ejecuciones",
      operacion: trabajo.tipo,
      mensajeTecnico: mensaje,
      organizacionId: trabajo.organizacionId,
      tenantQlikId: trabajo.tenantQlikId,
      ejecucionId: trabajo.ejecucionReporteId,
      entidadTipo: "ejecucion",
      entidadId: trabajo.ejecucionReporteId,
      agruparPorEjecucion: true,
    });
  }

  private async registrarMetricas(): Promise<void> {
    if (Date.now() - this.ultimasMetricasEn < 30_000) return;
    this.ultimasMetricasEn = Date.now();
    try {
      const metricas = await this.dependencias.motor.obtenerMetricas();
      this.dependencias.registrador.info("motor.metricas", { ...metricas });
    } catch (error) {
      this.dependencias.registrador.advertencia("motor.metricas_fallidas", {
        error,
      });
    }
  }

  private async recuperarPendientes(): Promise<void> {
    const pendientes =
      await this.dependencias.motor.listarEjecucionesPendientesDeReconciliacion(
        this.dependencias.configuracion.concurrencia * 5,
      );
    for (const ejecucion of pendientes) {
      if (await this.dependencias.motor.tieneTrabajoActivo(ejecucion.id))
        continue;
      await this.dependencias.motor.crearTrabajo({
        ejecucionReporteId: ejecucion.id,
        organizacionId: ejecucion.organizacionId,
        tenantQlikId: ejecucion.tenantQlikId,
        tipo:
          ejecucion.estado === "cancelando"
            ? "cancelacion"
            : ejecucion.estadoDespacho === "pendiente" ||
                ejecucion.estadoDespacho === "preparando_worker"
              ? "despacho"
              : "reconciliacion",
        disponibleEn: new Date(),
      });
    }
  }
}

function leerCodigo(error: unknown): string {
  if (typeof error === "object" && error !== null && "codigo" in error) {
    const codigo = error.codigo;
    if (typeof codigo === "string") return codigo.slice(0, 100);
  }
  return "MOTOR_ERROR";
}
