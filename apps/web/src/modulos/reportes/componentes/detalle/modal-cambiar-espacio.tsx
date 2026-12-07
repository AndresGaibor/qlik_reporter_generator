import { Button } from "@/compartido/componentes/ui/button";
import { DialogoModal } from "@/compartido/componentes/ui/dialogo-modal";
import { SelectBuscable } from "@/compartido/componentes/ui/select-buscable";
import { nombreEspacioVisible } from "@/modulos/reportes/utiles-presentacion-reporte";
import type { DetalleReporte } from "@qlik/contratos";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Info, X } from "lucide-react";
import { useEffect, useId, useState } from "react";
import {
  cambiarEspacioReporte,
  limpiarMovimientoEspacioPendiente,
  obtenerEspaciosReporte,
  obtenerMovimientoEspacioPendiente,
  obtenerReporte,
} from "../../api";

interface Props {
  abierto: boolean;
  reporte: DetalleReporte;
  tenantId?: string;
  onCerrar: () => void;
  onActualizado: (datos: {
    espacioId: string | null;
    espacioNombre: string;
    espacioTipo?: "personal" | "compartido" | "desconocido";
  }) => void;
}

interface DestinoPendiente {
  espacioId: string | null;
  espacioNombre: string;
  tipo: "personal" | "shared";
}

function clavePendiente(tenantId: string | undefined, reporteId: string) {
  return `qlik_cambio_espacio_pendiente:${tenantId ?? "sin-tenant"}:${reporteId}`;
}

function leerPendiente(
  tenantId: string | undefined,
  reporteId: string,
): DestinoPendiente | null {
  if (typeof window === "undefined") return null;
  try {
    const valor = window.localStorage.getItem(
      clavePendiente(tenantId, reporteId),
    );
    if (!valor) return null;
    const dato = JSON.parse(valor) as Partial<DestinoPendiente>;
    if (
      (dato.espacioId === null || typeof dato.espacioId === "string") &&
      typeof dato.espacioNombre === "string" &&
      (dato.tipo === "personal" || dato.tipo === "shared")
    ) {
      return {
        espacioId: dato.espacioId,
        espacioNombre: dato.espacioNombre,
        tipo: dato.tipo,
      };
    }
  } catch {
    // Estado local no disponible: se conserva la incertidumbre en memoria.
  }
  return null;
}

function guardarPendiente(
  tenantId: string | undefined,
  reporteId: string,
  destino: DestinoPendiente,
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      clavePendiente(tenantId, reporteId),
      JSON.stringify(destino),
    );
  } catch {
    // Sin almacenamiento, el estado sigue visible mientras el modal esté abierto.
  }
}

function limpiarPendiente(tenantId: string | undefined, reporteId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(clavePendiente(tenantId, reporteId));
  } catch {
    // Nada que limpiar.
  }
}

function tipoDesdeReporte(reporte: DetalleReporte) {
  if (reporte.espacioTipo) return reporte.espacioTipo;
  if (reporte.espacioId) return "compartido" as const;
  if (reporte.espacioNombre === "Personal") return "personal" as const;
  return "desconocido" as const;
}

export function ModalCambiarEspacio({
  abierto,
  reporte,
  tenantId,
  onCerrar,
  onActualizado,
}: Props) {
  const tituloId = useId();
  const avisoId = useId();
  const [espacioId, setEspacioId] = useState("");
  const [error, setError] = useState<string>();
  const [pendiente, setPendiente] = useState<DestinoPendiente | null>(() =>
    abierto ? leerPendiente(tenantId, reporte.id) : null,
  );
  const [comprobando, setComprobando] = useState(false);
  const [mensajeComprobacion, setMensajeComprobacion] = useState<string>();

  const espacios = useQuery({
    queryKey: ["reportes-espacios-disponibles", tenantId],
    queryFn: obtenerEspaciosReporte,
    enabled: abierto && Boolean(tenantId),
    retry: false,
  });

  const tipoDelReporte = tipoDesdeReporte(reporte);
  const destinos = (espacios.data ?? []).filter(
    (espacio) =>
      espacio.puedeMover === true &&
      !(espacio.id === reporte.espacioId && espacio.tipo === "shared") &&
      !(tipoDelReporte === "personal" && espacio.tipo === "personal"),
  );
  const espacioSeleccionado = destinos.find(
    (espacio) => espacio.id === espacioId,
  );

  useEffect(() => {
    if (!abierto) return;
    const guardado = leerPendiente(tenantId, reporte.id);
    setPendiente(guardado);
    setEspacioId("");
    setError(undefined);
    setMensajeComprobacion(undefined);
    setComprobando(false);
  }, [abierto, tenantId, reporte.id]);

  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    void obtenerMovimientoEspacioPendiente(reporte.id)
      .then(({ pendiente: servidor }) => {
        if (cancelado) return;
        if (!servidor) {
          const local = leerPendiente(tenantId, reporte.id);
          if (local) {
            limpiarPendiente(tenantId, reporte.id);
            setPendiente(null);
          }
          return;
        }
        const destino: DestinoPendiente = {
          espacioId: servidor.espacioDestinoId,
          espacioNombre: servidor.espacioDestinoNombre,
          tipo: servidor.espacioDestinoId ? "shared" : "personal",
        };
        guardarPendiente(tenantId, reporte.id, destino);
        setPendiente(destino);
        setEspacioId("");
      })
      .catch(() => {
        // El almacenamiento local sigue siendo solo una ayuda de interfaz.
      });
    return () => {
      cancelado = true;
    };
  }, [abierto, reporte.id, tenantId]);

  useEffect(() => {
    if (!abierto || pendiente || espacioId || destinos.length !== 1) return;
    setEspacioId(destinos[0].id);
  }, [abierto, pendiente, destinos, espacioId]);

  const cambiar = useMutation({
    mutationFn: () =>
      cambiarEspacioReporte(
        reporte.id,
        espacioSeleccionado?.tipo === "personal"
          ? null
          : (espacioSeleccionado?.id ?? null),
      ),
    onSuccess: (datos) => {
      limpiarPendiente(tenantId, reporte.id);
      void limpiarMovimientoEspacioPendiente(reporte.id).catch(() => undefined);
      onActualizado({
        espacioId: datos.espacioId,
        espacioNombre: datos.espacioNombre,
      });
      onCerrar();
    },
    onError: (
      causa: Error & {
        estado?: number;
        codigo?: string;
        retryAfterSeconds?: number;
      },
    ) => {
      if (
        causa.codigo === "CAMBIO_ESPACIO_NO_CONFIRMADO" ||
        causa.estado === 0 ||
        causa.estado === 504
      ) {
        const destino = espacioSeleccionado
          ? {
              espacioId:
                espacioSeleccionado.tipo === "personal"
                  ? null
                  : espacioSeleccionado.id,
              espacioNombre: espacioSeleccionado.nombre,
              tipo: espacioSeleccionado.tipo,
            }
          : null;
        if (destino) {
          guardarPendiente(tenantId, reporte.id, destino);
          setPendiente(destino);
        }
        setError(undefined);
        return;
      }
      if (causa.codigo === "CAPACIDAD_NO_HABILITADA") {
        setError("El cambio de espacio no está habilitado para este entorno");
        return;
      }
      if (causa.codigo === "MOVIMIENTO_EN_CURSO") {
        setError("Ya hay un cambio de espacio pendiente para este reporte");
        return;
      }
      if (causa.codigo === "SIN_PERMISO_DESTINO") {
        setError("No tienes permiso para mover el reporte a este espacio");
        return;
      }
      if (causa.codigo === "SESION_EXPIRADA" || causa.estado === 401) {
        setError("Tu sesión ha caducado");
        return;
      }
      if (causa.codigo === "LIMITE_QLIK" || causa.estado === 429) {
        const espera = causa.retryAfterSeconds;
        setError(
          espera
            ? `Qlik limitó la solicitud. Espera ${espera} segundos antes de reintentar.`
            : "Qlik limitó la solicitud. Espera un momento antes de reintentar.",
        );
        return;
      }
      if (causa.codigo === "UBICACION_DESCONOCIDA") {
        setError(
          "No se pudo confirmar la ubicación actual del reporte. Actualiza e inténtalo de nuevo.",
        );
        return;
      }
      if (causa.codigo === "ESPACIO_NO_DISPONIBLE" || causa.estado === 404) {
        setError("Este espacio ya no está disponible");
        return;
      }
      if (causa.codigo === "EJECUCION_ACTIVA") {
        setError(
          "No puedes cambiar el espacio mientras hay una ejecución activa",
        );
        return;
      }
      if (causa.codigo === "MISMO_ESPACIO") {
        setError("El reporte ya está en ese espacio");
        return;
      }
      if (causa.estado === 403 || causa.codigo === "FORBIDDEN") {
        setError("No tienes permiso para mover este reporte");
        return;
      }
      if (causa.codigo === "CONFLICTO_MOVIMIENTO") {
        setError(
          "El reporte no se pudo mover porque cambió de estado. Actualiza e inténtalo de nuevo.",
        );
        return;
      }
      if (causa.codigo === "ESPACIO_PERSONAL_NO_CONFIRMADO") {
        setError("No se pudo confirmar el espacio personal del usuario");
        return;
      }
      setError("No se pudo cambiar el espacio");
    },
  });
  const cambiando = cambiar.isPending;

  const comprobar = async () => {
    if (!pendiente || comprobando) return;
    setComprobando(true);
    setMensajeComprobacion(undefined);
    try {
      const actual = await obtenerReporte(reporte.id);
      const tipo = tipoDesdeReporte(actual);
      const coincide =
        pendiente.tipo === "personal"
          ? tipo === "personal"
          : actual.espacioId === pendiente.espacioId;
      if (coincide) {
        limpiarPendiente(tenantId, reporte.id);
        void limpiarMovimientoEspacioPendiente(reporte.id).catch(
          () => undefined,
        );
        setPendiente(null);
        onActualizado({
          espacioId: actual.espacioId,
          espacioNombre: actual.espacioNombre ?? pendiente.espacioNombre,
          espacioTipo: tipo,
        });
        onCerrar();
        return;
      }
      if (tipo !== "desconocido") {
        limpiarPendiente(tenantId, reporte.id);
        void limpiarMovimientoEspacioPendiente(reporte.id).catch(
          () => undefined,
        );
        setPendiente(null);
        setError(
          "La ubicación actual no coincide con el destino solicitado. No se realizará otro movimiento automáticamente.",
        );
        return;
      }
      setMensajeComprobacion(
        "No se pudo confirmar el cambio. Comprueba la ubicación del reporte antes de volver a intentarlo",
      );
    } catch {
      setMensajeComprobacion(
        "No se pudo confirmar el cambio. Comprueba la ubicación del reporte antes de volver a intentarlo",
      );
    } finally {
      setComprobando(false);
    }
  };

  const tipoActual = tipoDesdeReporte(reporte);
  const mostrarAdvertenciaAcceso =
    Boolean(espacioSeleccionado) &&
    (tipoActual === "personal" ||
      espacioSeleccionado?.tipo === "personal" ||
      (tipoActual === "compartido" && espacioSeleccionado?.tipo === "shared"));
  const puedeCambiar =
    Boolean(espacioSeleccionado) &&
    espacioSeleccionado?.id !== reporte.espacioId &&
    !cambiando &&
    !pendiente;
  const espacioActual = nombreEspacioVisible(
    reporte.espacioNombre,
    reporte.espacioId,
    tipoActual,
  );
  const textoAdvertenciaAcceso =
    tipoActual === "personal"
      ? "Los permisos del espacio de destino determinarán quién puede acceder al Dataflow."
      : espacioSeleccionado?.tipo === "personal"
        ? "Otros usuarios podrían perder el acceso al Dataflow en Qlik Cloud."
        : "Los permisos del espacio de destino determinarán quién puede acceder al Dataflow.";

  return (
    <DialogoModal
      abierto={abierto}
      tituloId={tituloId}
      descripcionId={avisoId}
      cerrando={cambiando}
      onCerrar={onCerrar}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={tituloId} className="text-[22px] font-semibold text-ink-900">
          Cambiar espacio
        </h2>
        <button
          type="button"
          onClick={onCerrar}
          disabled={cambiando}
          aria-label="Cerrar"
          className="rounded-md p-1.5 text-ink-500 hover:bg-hover hover:text-ink-800 disabled:pointer-events-none disabled:opacity-50"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-3 break-words text-sm font-medium text-ink-900">
        {reporte.nombre}
      </p>
      <p className="mt-1 text-sm text-ink-600">
        Espacio actual:{" "}
        <span className="font-medium text-ink-900">{espacioActual}</span>
      </p>

      {pendiente ? (
        <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <p className="font-semibold">Cambio de espacio sin confirmar</p>
          <p className="mt-1 text-[13px]">
            No se pudo confirmar el cambio. Comprueba la ubicación del reporte
            antes de volver a intentarlo.
          </p>
          <p className="mt-1 text-[13px]">
            Destino solicitado:{" "}
            <span className="font-medium">{pendiente.espacioNombre}</span>
          </p>
          <Button
            variant="outline"
            className="mt-3"
            disabled={comprobando}
            onClick={() => void comprobar()}
          >
            {comprobando ? "Comprobando…" : "Comprobar espacio"}
          </Button>
          {mensajeComprobacion && (
            <p aria-live="polite" className="mt-2 text-[13px]">
              {mensajeComprobacion}
            </p>
          )}
        </div>
      ) : (
        <>
          <div className="mt-5">
            <SelectBuscable
              etiqueta="Nuevo espacio"
              placeholder="Selecciona un espacio"
              searchPlaceholder="Buscar espacio"
              textoBusquedaSinResultados="No hay coincidencias"
              opciones={destinos.map((espacio) => ({
                id: espacio.id,
                nombre: espacio.nombre,
                tipo: espacio.tipo === "personal" ? "Personal" : "Compartido",
              }))}
              valorSeleccionado={espacioId}
              onSeleccionar={setEspacioId}
              cargando={espacios.isLoading}
              multilinea
              pesoSeleccion="normal"
              anunciarValorSeleccionado
              autoFocusTrigger
            />
          </div>

          {espacios.isError && (
            <div role="alert" className="mt-3 text-sm text-danger-700">
              No se pudieron cargar los espacios.{" "}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => void espacios.refetch()}
              >
                Reintentar
              </button>
            </div>
          )}
          {!espacios.isLoading &&
            !espacios.isError &&
            destinos.length === 0 && (
              <p className="mt-3 text-sm text-ink-600">
                No hay otros espacios disponibles.
              </p>
            )}
        </>
      )}

      {mostrarAdvertenciaAcceso && (
        <div className="mt-4 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{textoAdvertenciaAcceso}</span>
        </div>
      )}
      <p id={avisoId} className="mt-3 text-[13px] text-ink-500">
        No se puede comprobar desde Qlik Report si el Dataflow tiene una
        programación. Si la tiene, tendrás que configurarla nuevamente en Qlik.
        Las conexiones permanecerán en su ubicación actual; comprueba que las
        fuentes estén disponibles desde el nuevo espacio.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          className="min-h-11 w-full sm:h-9 sm:min-h-9 sm:w-auto"
          disabled={cambiando}
          onClick={onCerrar}
        >
          Cancelar
        </Button>
        <Button
          className="min-h-11 w-full sm:h-9 sm:min-h-9 sm:w-auto"
          disabled={!puedeCambiar}
          onClick={() => cambiar.mutate()}
        >
          {cambiando ? "Cambiando espacio…" : "Cambiar espacio"}
        </Button>
      </div>
      <output aria-live="polite" className="sr-only">
        {pendiente
          ? "Cambio de espacio sin confirmar"
          : cambiando
            ? "Cambiando espacio"
            : ""}
      </output>
    </DialogoModal>
  );
}
