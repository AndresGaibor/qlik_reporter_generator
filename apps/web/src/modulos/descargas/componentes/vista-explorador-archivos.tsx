import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Button } from "@/compartido/componentes/ui/button";
import { ConfirmDialog } from "@/compartido/componentes/ui/confirm-dialog";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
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
  rutaPadreRuta,
} from "../componentes/explorador-gcs";
import type { AmbitoExplorador } from "../hooks/use-navegacion-descargas";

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
    onError: (error: Error) =>
      mostrarError(error.message || "No se pudo eliminar el elemento."),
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
        error instanceof Error
          ? error.message
          : "No se pudo preparar la descarga.",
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
        error instanceof Error
          ? error.message
          : "No se pudo preparar la descarga.",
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
              ["organizacion", "Almacenamiento de la organización"],
            ] as const
          ).map(([id, etiqueta]) => (
            <Tooltip
              key={id}
              contenido={
                id === "personal"
                  ? "Consulta únicamente tu carpeta privada."
                  : "Explora el almacenamiento técnico de la organización."
              }
            >
              <button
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
            </Tooltip>
          ))}
        </div>
      )}

      {ambito === "personal" ? (
        <SeccionExploradorGcs
          titulo="Mi carpeta"
          descripcion="Navega por tus carpetas y descarga los archivos disponibles."
          nombreRaiz={carpeta.data?.carpetaUsuario ?? "Tu carpeta"}
          datos={carpeta.data ?? null}
          cargando={carpeta.isLoading}
          error={carpeta.error instanceof Error ? carpeta.error.message : null}
          mostrarEjecucionesAmigables
          ejecucionesAccesibles={ejecucionesAccesibles}
          onNavegarRuta={onIrCarpeta}
          onAbrirCarpeta={(carpetaRuta) =>
            onIrCarpeta(`${rutaCarpeta}${carpetaRuta}`)
          }
          onSubir={() => onIrCarpeta(rutaPadreRuta(rutaCarpeta))}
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
            onAbrir={(carpetaUsuario) =>
              onIrAlmacenamiento(`${carpetaUsuario}/`)
            }
          />
          <SeccionExploradorGcs
            titulo="Almacenamiento de la organización"
            descripcion="Explora la estructura técnica del almacenamiento y revisa archivos fuera de los accesos de usuario."
            nombreRaiz="Raíz de reportes"
            mostrarBucket
            mostrarRutaTecnica
            datos={explorador.data ?? null}
            cargando={explorador.isLoading}
            error={
              explorador.error instanceof Error
                ? explorador.error.message
                : null
            }
            onNavegarRuta={onIrAlmacenamiento}
            onAbrirCarpeta={(carpetaRuta) =>
              onIrAlmacenamiento(`${rutaAlmacenamiento}${carpetaRuta}`)
            }
            onSubir={() =>
              onIrAlmacenamiento(rutaPadreRuta(rutaAlmacenamiento))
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
            ? "¿Eliminar esta carpeta y todo su contenido?"
            : "¿Eliminar este archivo?"
        }
        mensaje={
          eliminacion?.tipo === "carpeta"
            ? `Se eliminará "${eliminacion?.nombre}" y todos los archivos y subcarpetas que contiene. Esta acción no se puede deshacer.`
            : `¿Eliminar "${eliminacion?.nombre ?? ""}"? Esta acción no se puede deshacer.`
        }
        confirmText={
          eliminacion?.tipo === "carpeta"
            ? "Eliminar carpeta y todo su contenido"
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
