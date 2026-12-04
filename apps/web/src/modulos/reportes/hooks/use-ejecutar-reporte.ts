import type { RiesgoEjecucionReporte } from "@qlik/contratos";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ejecutarReporte } from "../api";
import {
  hashRiesgoDevuelto,
  riesgosRiesgoDevueltos,
} from "../utiles-riesgo-ejecucion";

export interface RiesgoConfirmacionPendiente {
  hashDataflowSha256: string;
  riesgos: RiesgoEjecucionReporte[];
}

export interface ResultadoInicioEjecucion {
  runId: string | null;
  ejecucionReporteId: string;
  estado: string;
  carpetaDescargas: string;
  estadoDespacho?: string;
  mensaje?: string;
}

interface Opciones {
  reporteId: string | null;
  tenantId?: string;
  onIniciada?: (resultado: ResultadoInicioEjecucion) => void;
  onError?: (mensaje: string) => void;
}

export function useEjecutarReporte({
  reporteId,
  tenantId,
  onIniciada,
  onError,
}: Opciones) {
  const cliente = useQueryClient();
  const navegar = useNavigate();
  const [riesgoPendiente, setRiesgoPendiente] =
    useState<RiesgoConfirmacionPendiente | null>(null);
  const enVuelo = useRef(false);
  const claveIdempotencia = useRef<string | null>(null);
  const reintentoAutomatico = useRef(false);

  const mutacion = useMutation({
    mutationFn: (entrada: {
      confirmacion?: { hashDataflowSha256: string };
      reintento?: boolean;
    }) => {
      if (!reporteId) {
        return Promise.reject(
          new Error("El reporte no está disponible para ejecutarse."),
        );
      }
      if (!claveIdempotencia.current)
        claveIdempotencia.current = generarClaveIdempotencia();
      return ejecutarReporte(
        reporteId,
        claveIdempotencia.current,
        entrada.confirmacion,
      );
    },
    onSuccess: (resultado) => {
      if (!reporteId) return;
      claveIdempotencia.current = null;
      reintentoAutomatico.current = false;
      setRiesgoPendiente(null);
      void cliente.invalidateQueries({ queryKey: ["reportes"] });
      void cliente.invalidateQueries({
        queryKey: ["ejecuciones-reporte", tenantId, reporteId],
      });
      void cliente.invalidateQueries({
        queryKey: ["reporte", tenantId, reporteId],
      });
      void cliente.invalidateQueries({
        queryKey: ["ejecucion-reporte", tenantId, reporteId],
      });
      void cliente.invalidateQueries({ queryKey: ["descargas-accesibles"] });
      onIniciada?.(resultado);
      void navegar({
        to: "/reportes/$id/ejecuciones/$ejecucionId",
        params: {
          id: reporteId,
          ejecucionId: resultado.ejecucionReporteId,
        },
      });
    },
    onError: (error: Error) => {
      const hash = hashRiesgoDevuelto(error);
      if (hash) {
        setRiesgoPendiente({
          hashDataflowSha256: hash,
          riesgos: riesgosRiesgoDevueltos(error),
        });
        return;
      }
      if (esSolicitudIndeterminada(error) && !reintentoAutomatico.current) {
        reintentoAutomatico.current = true;
        setTimeout(() => {
          mutacion.mutate({ reintento: true });
        }, 1_000);
        return;
      }
      if (esSolicitudIndeterminada(error)) {
        reintentoAutomatico.current = false;
        onError?.(
          "No pudimos confirmar si la solicitud fue procesada. Vuelve a intentarlo y verificaremos la misma solicitud.",
        );
        return;
      }
      claveIdempotencia.current = null;
      reintentoAutomatico.current = false;
      onError?.(error.message);
    },
    onSettled: () => {
      enVuelo.current = false;
    },
  });

  function ejecutar() {
    if (enVuelo.current || mutacion.isPending || !reporteId) return;
    enVuelo.current = true;
    reintentoAutomatico.current = false;
    mutacion.mutate({});
  }

  function confirmarRiesgo() {
    if (enVuelo.current || mutacion.isPending || !riesgoPendiente) return;
    enVuelo.current = true;
    mutacion.mutate({
      confirmacion: { hashDataflowSha256: riesgoPendiente.hashDataflowSha256 },
    });
  }

  function verificarSolicitud() {
    if (enVuelo.current || mutacion.isPending || !reporteId) return;
    enVuelo.current = true;
    reintentoAutomatico.current = true;
    mutacion.mutate({ reintento: true });
  }

  function volverALaConfirmacion() {
    setRiesgoPendiente(null);
  }

  function limpiar() {
    claveIdempotencia.current = null;
    reintentoAutomatico.current = false;
    setRiesgoPendiente(null);
    mutacion.reset();
  }

  return {
    ejecutar,
    confirmarRiesgo,
    verificarSolicitud,
    volverALaConfirmacion,
    limpiar,
    riesgoPendiente,
    ejecutando: mutacion.isPending,
    error: mutacion.error,
  };
}

function generarClaveIdempotencia(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
    return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

function esSolicitudIndeterminada(error: Error): boolean {
  if (!("estado" in error)) return false;
  return (
    typeof error.estado === "number" &&
    (error.estado === 0 || error.estado >= 500)
  );
}
