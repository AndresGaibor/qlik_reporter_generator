import { useContextoVista } from "@/app/contexto-vista";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import { useDescargas } from "@/modulos/descargas/hooks/use-descargas";
import { presentarEstadoAdministracion } from "@/modulos/descargas/presentacion-administracion";
import { formatearFechaISO } from "@/modulos/descargas/presentacion-ejecucion";
import { obtenerReportes } from "@/modulos/reportes/api";
import { ModalConfirmarEjecucion } from "@/modulos/reportes/componentes/modal-confirmar-ejecucion";
import { ModalEjecucionIniciada } from "@/modulos/reportes/componentes/modal-ejecucion-iniciada";
import { useEjecutarReporte } from "@/modulos/reportes/hooks/use-ejecutar-reporte";
import type { ResumenReporte } from "@qlik/contratos";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  type DatosInicio,
  type EjecucionInicio,
  InicioOperativo,
  type ReporteInicio,
} from "./componentes/inicio-operativo";

function datos<T>(
  consulta: {
    data: unknown[] | undefined;
    isError: boolean;
    refetch: () => unknown;
  },
  items: T[],
): DatosInicio<T> {
  if (consulta.isError) {
    return { estado: "error", onReintentar: () => void consulta.refetch() };
  }
  if (!consulta.data) return { estado: "cargando" };
  return { estado: "listo", items };
}

export function PaginaInicio() {
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const { mostrarError } = useNotificaciones();
  const { modoUsuarioFinal } = useContextoVista();
  const { tenant } = useTenantActivo();
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const reportes = useQuery({
    queryKey: ["reportes", tenant?.id, modoUsuarioFinal],
    queryFn: () => obtenerReportes(undefined, undefined, modoUsuarioFinal),
    enabled: Boolean(tenant?.id),
    retry: false,
  });
  const descargas = useDescargas({
    tenantId: tenant?.id,
    usuarioId: sesion.data?.usuario?.id,
  });
  const [reporteAConfirmar, setReporteAConfirmar] =
    useState<ResumenReporte | null>(null);
  const [reporteIniciado, setReporteIniciado] = useState<{
    id: string;
    nombre: string;
  } | null>(null);
  const ejecucion = useEjecutarReporte({
    reporteId: reporteAConfirmar?.id ?? null,
    tenantId: tenant?.id,
    onIniciada: () => {
      if (reporteAConfirmar) {
        setReporteIniciado({
          id: reporteAConfirmar.id,
          nombre: reporteAConfirmar.nombre,
        });
      }
      setReporteAConfirmar(null);
      void cliente.invalidateQueries({ queryKey: ["descargas"] });
    },
    onError: mostrarError,
  });

  const reportesInicio: ReporteInicio[] = (reportes.data ?? [])
    .slice()
    .sort(
      (a, b) =>
        new Date(b.modificadoEn ?? b.creadoEn ?? 0).getTime() -
        new Date(a.modificadoEn ?? a.creadoEn ?? 0).getTime(),
    )
    .map((reporte) => ({
      id: reporte.id,
      nombre: reporte.nombre,
      espacio: reporte.espacioNombre ?? undefined,
      onAbrir: () =>
        void navegar({
          to: "/reportes/$id",
          params: { id: reporte.id },
        }),
      onEjecutar: () => setReporteAConfirmar(reporte),
    }));

  const ejecucionesInicio: EjecucionInicio[] = (descargas.data ?? [])
    .slice()
    .sort(
      (a, b) =>
        new Date(b.finalizadoEn ?? b.creadoEn).getTime() -
        new Date(a.finalizadoEn ?? a.creadoEn).getTime(),
    )
    .map((item) => {
      const estado = presentarEstadoAdministracion(item);
      const accion =
        estado.accion === "Ver archivos"
          ? "Ver descargas"
          : estado.accion === "Ver resultados"
            ? "Ver resultados"
            : estado.accion === "Ver progreso"
              ? "Ver progreso"
              : "Ver detalle";
      return {
        id: item.id,
        reporte: item.reporteNombre,
        fecha: formatearFechaISO(item.creadoEn),
        estado: estado.etiqueta,
        accion,
        onAbrir: () =>
          void navegar({
            to: "/descargas/ejecuciones/$ejecucionId",
            params: { ejecucionId: item.id },
          }),
      };
    });

  return (
    <>
      <InicioOperativo
        reportes={datos(reportes, reportesInicio)}
        ejecuciones={datos(descargas, ejecucionesInicio)}
        onVerReportes={() => void navegar({ to: "/reportes" })}
        onVerDescargas={() => void navegar({ to: "/descargas" })}
        onCrearReporte={() =>
          void navegar({ to: "/reportes", search: { crear: true } })
        }
      />
      <ModalConfirmarEjecucion
        abierto={reporteAConfirmar !== null}
        reporte={reporteAConfirmar}
        tenant={tenant}
        ejecutando={ejecucion.ejecutando}
        riesgoPendiente={ejecucion.riesgoPendiente}
        onCerrar={() => {
          if (ejecucion.ejecutando) return;
          setReporteAConfirmar(null);
          ejecucion.limpiar();
        }}
        onEjecutar={ejecucion.ejecutar}
        onConfirmarRiesgo={ejecucion.confirmarRiesgo}
        onVolverALaConfirmacion={ejecucion.volverALaConfirmacion}
      />
      {ejecucion.resultado && reporteIniciado && (
        <ModalEjecucionIniciada
          resultado={ejecucion.resultado}
          reporteId={reporteIniciado.id}
          reporteNombre={reporteIniciado.nombre}
          onCerrar={() => {
            ejecucion.cerrarResultado();
            setReporteIniciado(null);
          }}
        />
      )}
    </>
  );
}
