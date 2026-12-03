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
  runId: string;
  ejecucionReporteId: string;
  carpetaDescargas: string;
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

  const mutacion = useMutation({
    mutationFn: (confirmacion?: { hashDataflowSha256: string }) => {
      if (!reporteId) {
        return Promise.reject(
          new Error("El reporte no está disponible para ejecutarse."),
        );
      }
      return ejecutarReporte(reporteId, confirmacion);
    },
    onSuccess: (resultado) => {
      if (!reporteId) return;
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
      onError?.(error.message);
    },
    onSettled: () => {
      enVuelo.current = false;
    },
  });

  function ejecutar() {
    if (enVuelo.current || mutacion.isPending || !reporteId) return;
    enVuelo.current = true;
    mutacion.mutate(undefined);
  }

  function confirmarRiesgo() {
    if (enVuelo.current || mutacion.isPending || !riesgoPendiente) return;
    enVuelo.current = true;
    mutacion.mutate({
      hashDataflowSha256: riesgoPendiente.hashDataflowSha256,
    });
  }

  function volverALaConfirmacion() {
    setRiesgoPendiente(null);
  }

  function limpiar() {
    setRiesgoPendiente(null);
    mutacion.reset();
  }

  return {
    ejecutar,
    confirmarRiesgo,
    volverALaConfirmacion,
    limpiar,
    riesgoPendiente,
    ejecutando: mutacion.isPending,
    error: mutacion.error,
  };
}
