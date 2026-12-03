import { useQuery } from "@tanstack/react-query";
import {
  listarDescargas,
  listarDescargasAdministracion,
  listarPartesNormalizadas,
} from "../api";
import { esEstadoActivo } from "../presentacion-ejecucion";

export function useDescargas({
  tenantId,
  usuarioId,
  habilitado = true,
}: {
  tenantId?: string;
  usuarioId?: string;
  habilitado?: boolean;
}) {
  return useQuery({
    queryKey: ["descargas", tenantId, usuarioId],
    queryFn: listarDescargas,
    enabled: Boolean(tenantId && usuarioId && habilitado),
    retry: false,
    refetchInterval: (consulta) =>
      consulta.state.data?.some((ejecucion) => esEstadoActivo(ejecucion.estado))
        ? 5_000
        : false,
  });
}

export function useDescargasAdministracion({
  tenantId,
  usuarioId,
  habilitado,
}: {
  tenantId?: string;
  usuarioId?: string;
  habilitado: boolean;
}) {
  return useQuery({
    queryKey: ["descargas", "administracion", tenantId, usuarioId],
    queryFn: listarDescargasAdministracion,
    enabled: Boolean(tenantId && usuarioId && habilitado),
    retry: false,
    refetchInterval: (consulta) =>
      consulta.state.data?.some((ejecucion) => esEstadoActivo(ejecucion.estado))
        ? 5_000
        : false,
  });
}

export function usePartesNormalizadas({
  tenantId,
  usuarioId,
  ejecucionId,
  habilitado = true,
}: {
  tenantId?: string;
  usuarioId?: string;
  ejecucionId?: string | null;
  habilitado?: boolean;
}) {
  return useQuery({
    queryKey: ["partes-normalizadas", tenantId, usuarioId, ejecucionId],
    queryFn: () => {
      if (!ejecucionId) {
        return Promise.reject(new Error("Ejecución no disponible"));
      }
      return listarPartesNormalizadas(ejecucionId);
    },
    enabled: Boolean(tenantId && usuarioId && ejecucionId && habilitado),
    retry: false,
    refetchInterval: (consulta) =>
      consulta.state.data?.estado === "preparando" ? 2_000 : false,
  });
}
