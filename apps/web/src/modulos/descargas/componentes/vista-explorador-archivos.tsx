import { ErrorClienteApi } from "@/compartido/api/cliente";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { ConfirmDialog } from "@/compartido/componentes/ui/confirm-dialog";

import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  type CarpetaUsuarioGcs,
  eliminarArchivoCarpetaUsuarioGcs,
  eliminarDirectorioCarpetaUsuarioGcs,
  firmarArchivoCarpetaUsuarioGcs,
  firmarArchivoExploradorGcs,
  listarCarpetaUsuarioGcs,
  listarCarpetasUsuariosGcs,
  listarExploradorGcs,
  urlCsvParteCarpetaUsuarioGcs,
  urlZipCarpetaUsuarioGcs,
} from "../api";
import {
  SeccionCarpetasUsuariosGcs,
  SeccionExploradorGcs,
} from "../componentes/explorador-gcs";
import type { AmbitoExplorador } from "../hooks/use-navegacion-descargas";

type ErrorSeccion = {
  mensaje: string;
  tipo: "consulta" | "acceso" | "noDisponible";
};

function errorSeccion(
  error: unknown,
  tipo: "carpeta" | "carpetas",
): ErrorSeccion | null {
  if (!error) return null;
  if (error instanceof ErrorClienteApi) {
    if (error.estado === 403) {
      return {
        mensaje:
          tipo === "carpeta"
            ? "No tienes acceso a esta carpeta"
            : "No tienes acceso a las carpetas de usuarios",
        tipo: "acceso",
      };
    }
    if (error.estado === 404) {
      return {
        mensaje: "La carpeta ya no está disponible",
        tipo: "noDisponible",
      };
    }
  }
  return {
    mensaje:
      tipo === "carpeta"
        ? "No se pudo cargar la carpeta"
        : "No se pudieron cargar las carpetas de usuarios",
    tipo: "consulta",
  };
}

export function VistaExploradorArchivos({
  tenantId,
  usuarioId,
  puedeAdministrar,
  ambito,
  rutaCarpeta,
  rutaAlmacenamiento,
  ejecucionesAccesibles,
  onCambiarAmbito,
  onIrCarpeta,
  onIrAlmacenamiento,
  onAbrirEjecucion,
}: {
  tenantId?: string;
  usuarioId?: string;
  puedeAdministrar: boolean;
  ambito: AmbitoExplorador;
  rutaCarpeta: string;
  rutaAlmacenamiento: string;
  ejecucionesAccesibles: ResumenDescargaEjecucion[];
  onCambiarAmbito: (ambito: AmbitoExplorador) => void;
  onIrCarpeta: (ruta: string) => void;
  onIrAlmacenamiento: (ruta: string) => void;
  onAbrirEjecucion: (ejecucionId: string) => void;
}) {
  const cliente = useQueryClient();
  const { mostrarError, mostrarExito } = useNotificaciones();
  const [eliminacion, setEliminacion] = useState<{
    tipo: "archivo" | "carpeta";
    nombre: string;
    ruta: string;
  } | null>(null);

  const carpeta = useQuery({
    queryKey: ["carpeta-usuario-gcs", tenantId, usuarioId, rutaCarpeta],
    queryFn: () => listarCarpetaUsuarioGcs(rutaCarpeta),
    enabled: Boolean(tenantId && usuarioId) && ambito === "personal",
    retry: false,
  });
  const carpetasUsuarios = useQuery({
    queryKey: ["carpetas-usuarios-gcs", tenantId, usuarioId],
    queryFn: listarCarpetasUsuariosGcs,
    enabled:
      Boolean(tenantId && usuarioId) &&
      puedeAdministrar &&
      ambito === "organizacion",
    retry: false,
  });
  const explorador = useQuery({
    queryKey: ["explorador-gcs", tenantId, usuarioId, rutaAlmacenamiento],
    queryFn: () => listarExploradorGcs(rutaAlmacenamiento),
    enabled:
      Boolean(tenantId && usuarioId) &&
      puedeAdministrar &&
      ambito === "organizacion",
    retry: false,
  });

  const eliminar = useMutation({
    mutationFn: async (pendiente: {
      tipo: "archivo" | "carpeta";
      nombre: string;
      ruta: string;
    }) =>
      pendiente.tipo === "archivo"
        ? eliminarArchivoCarpetaUsuarioGcs(pendiente.ruta)
        : eliminarDirectorioCarpetaUsuarioGcs(pendiente.ruta),
    onSuccess: async (_resultado, pendiente) => {
      setEliminacion(null);
      mostrarExito(
        pendiente.tipo === "archivo"
          ? `Archivo "${pendiente.nombre}" eliminado.`
          : `Carpeta "${pendiente.nombre}" eliminada con su contenido.`,
      );
      await Promise.all([
        cliente.invalidateQueries({
          queryKey: ["carpeta-usuario-gcs", tenantId, usuarioId],
        }),
        cliente.invalidateQueries({
          queryKey: ["partes-normalizadas", tenantId, usuarioId],
        }),
      ]);
    },
    onError: (error: Error, pendiente) =>
      mostrarError(
        error instanceof ErrorClienteApi && error.estado === 404
          ? "El elemento ya no está disponible."
          : pendiente.tipo === "archivo"
            ? "No se pudo eliminar el archivo."
            : "No se pudo eliminar la carpeta.",
      ),
  });

  useEffect(() => {
    // La confirmación pertenece al contexto de tenant/usuario que la abrió.
    void tenantId;
    void usuarioId;
    setEliminacion(null);
  }, [tenantId, usuarioId]);

  async function descargarArchivo(nombre: string) {
    try {
      if (/\.csv$/i.test(nombre)) {
        descargarDesdeEnlace({
          nombre,
          url: urlCsvParteCarpetaUsuarioGcs(rutaCarpeta, nombre),
        });
        return;
      }
      const firmado = await firmarArchivoCarpetaUsuarioGcs(
        `${rutaCarpeta}${nombre}`,
      );
      descargarDesdeEnlace(firmado);
    } catch (error) {
      mostrarError(
        error instanceof ErrorClienteApi && error.estado === 404
          ? "El archivo ya no está disponible."
          : "No se pudo descargar el archivo.",
      );
    }
  }

  async function descargarArchivoAdministrativo(
    nombre: string,
    prefijoBase: string,
  ) {
    try {
      const firmado = await firmarArchivoExploradorGcs(
        `${prefijoBase}${rutaAlmacenamiento}${nombre}`,
      );
      descargarDesdeEnlace(firmado);
    } catch (error) {
      mostrarError(
        error instanceof ErrorClienteApi && error.estado === 404
          ? "El archivo ya no está disponible."
          : "No se pudo descargar el archivo.",
      );
    }
  }

  return (
    <div className="space-y-6">
      {puedeAdministrar && (
        <div className="flex w-fit rounded-md border border-line-200 bg-surface p-1">
          {(
            [
              ["personal", "Mi carpeta"],
              ["organizacion", "Organización"],
            ] as const
          ).map(([id, etiqueta]) => (
            <button
              key={id}
              type="button"
              aria-pressed={ambito === id}
              onClick={() => onCambiarAmbito(id)}
              className={`rounded px-3 py-1.5 text-sm font-semibold transition-colors ${
                ambito === id
                  ? "bg-brand-50 text-brand-800"
                  : "text-ink-500 hover:text-ink-800"
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </div>
      )}

      {ambito === "personal" ? (
        <SeccionExploradorGcs
          titulo="Contenido"
          nombreRaiz="Mi carpeta"
          rutaActual={rutaCarpeta}
          datos={carpeta.data ?? null}
          cargando={carpeta.isLoading}
          error={errorSeccion(carpeta.error, "carpeta")}
          onReintentar={() => void carpeta.refetch()}
          onVolverError={rutaCarpeta ? () => onIrCarpeta("") : undefined}
          mostrarEjecucionesAmigables
          ejecucionesAccesibles={ejecucionesAccesibles}
          onNavegarRuta={onIrCarpeta}
          onAbrirCarpeta={(carpetaRuta) =>
            onIrCarpeta(`${rutaCarpeta}${carpetaRuta}`)
          }
          onDescargar={descargarArchivo}
          puedeEliminar={puedeAdministrar}
          urlDescargarTodo={urlZipCarpetaUsuarioGcs(rutaCarpeta)}
          onEliminarArchivo={(nombre) =>
            setEliminacion({
              tipo: "archivo",
              nombre,
              ruta: `${rutaCarpeta}${nombre}`,
            })
          }
          onEliminarCarpeta={(nombre) =>
            setEliminacion({
              tipo: "carpeta",
              nombre: nombre.replace(/\/$/, ""),
              ruta: `${rutaCarpeta}${nombre}`,
            })
          }
          onAbrirEjecucion={onAbrirEjecucion}
          tenantId={tenantId}
          usuarioId={usuarioId}
        />
      ) : (
        <>
          <SeccionCarpetasUsuariosGcs
            carpetas={carpetasUsuarios.data ?? []}
            cargando={carpetasUsuarios.isLoading}
            error={errorSeccion(carpetasUsuarios.error, "carpetas")}
            onReintentar={() => void carpetasUsuarios.refetch()}
            onVolver={() => onIrAlmacenamiento("")}
            onAbrir={(carpetaUsuario) =>
              onIrAlmacenamiento(`${carpetaUsuario}/`)
            }
          />
          <SeccionExploradorGcs
            titulo="Archivos de la organización"
            nombreRaiz="Organización"
            rutaActual={rutaAlmacenamiento}
            datos={explorador.data ?? null}
            cargando={explorador.isLoading}
            error={errorSeccion(explorador.error, "carpeta")}
            onReintentar={() => void explorador.refetch()}
            onVolverError={
              rutaAlmacenamiento ? () => onIrAlmacenamiento("") : undefined
            }
            onNavegarRuta={onIrAlmacenamiento}
            onAbrirCarpeta={(carpetaRuta) =>
              onIrAlmacenamiento(`${rutaAlmacenamiento}${carpetaRuta}`)
            }
            onDescargar={(nombre) =>
              descargarArchivoAdministrativo(
                nombre,
                explorador.data?.prefijoBase ?? "",
              )
            }
            onAbrirEjecucion={onAbrirEjecucion}
            tenantId={tenantId}
            usuarioId={usuarioId}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(eliminacion)}
        variant="danger"
        titulo={
          eliminacion?.tipo === "carpeta"
            ? "¿Eliminar carpeta?"
            : "¿Eliminar archivo?"
        }
        mensaje={
          eliminacion?.tipo === "carpeta"
            ? `Se eliminarán la carpeta "${eliminacion?.nombre}", sus archivos y subcarpetas. Esta acción no se puede deshacer.`
            : `Se eliminará el archivo "${eliminacion?.nombre ?? ""}". Esta acción no se puede deshacer.`
        }
        confirmText={
          eliminacion?.tipo === "carpeta"
            ? "Eliminar carpeta"
            : "Eliminar archivo"
        }
        confirmDisabled={eliminar.isPending}
        cancelDisabled={eliminar.isPending}
        onCancel={() => {
          if (!eliminar.isPending) setEliminacion(null);
        }}
        onConfirm={() => {
          if (eliminacion && !eliminar.isPending) {
            eliminar.mutate(eliminacion);
          }
        }}
      />
    </div>
  );
}

function descargarDesdeEnlace(firmado: { nombre: string; url: string }) {
  const enlace = document.createElement("a");
  enlace.href = firmado.url;
  enlace.download = firmado.nombre;
  enlace.rel = "noopener";
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
}

export type { CarpetaUsuarioGcs };
