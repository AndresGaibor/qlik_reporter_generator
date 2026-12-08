import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { Download } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  SeccionCarpetasUsuariosGcs as CarpetasEscritorio,
  SeccionExploradorGcs as ExploradorEscritorio,
} from "./explorador-gcs-escritorio";
import type {
  ArchivoExploradorGcs,
  CarpetaRegistradaGcs,
  CarpetaUsuarioGcs,
  ExploradorGcs,
} from "../api";
import { urlZipEjecucion } from "../api";
import { usePartesNormalizadas } from "../hooks/use-descargas";
import { presentarNombreArchivo } from "../modelo-presentacion";
import {
  formatearCantidadGrande,
  formatearFechaISO,
  formatearTamano,
} from "../presentacion-ejecucion";
import { EstadoCargando } from "./estado-descarga";

const MEDIA_ESCRITORIO = "(min-width: 1024px)";
function suscribirEscritorio(cambio: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(MEDIA_ESCRITORIO);
  media.addEventListener("change", cambio);
  return () => media.removeEventListener("change", cambio);
}
function leerEscritorio() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia(MEDIA_ESCRITORIO).matches
    : true;
}
function usarEscritorio() {
  return useSyncExternalStore(suscribirEscritorio, leerEscritorio, () => true);
}
export function SeccionCarpetasUsuariosGcs(props: Parameters<typeof CarpetasCompactas>[0]) {
  const escritorio = usarEscritorio();
  return escritorio ? <CarpetasEscritorio {...props} /> : <CarpetasCompactas {...props} />;
}
export function SeccionExploradorGcs(props: Parameters<typeof ExploradorCompacto>[0] & { onReintentar?: () => void }) {
  const escritorio = usarEscritorio();
  return escritorio ? <ExploradorEscritorio {...props} /> : <ExploradorCompacto {...props} />;
}

export function rutaPadreRuta(ruta: string) {
  const partes = ruta.split("/").filter(Boolean);
  partes.pop();
  return partes.length ? `${partes.join("/")}/` : "";
}

function CarpetasCompactas({
  carpetas,
  onAbrir,
}: {
  carpetas: CarpetaRegistradaGcs[];
  onAbrir: (carpeta: string) => void;
}) {
  if (carpetas.length === 0) return null;
  return (
    <section className="rounded-lg border border-line-200 bg-surface p-5">
      <h2 className="text-xl font-semibold text-ink-900">
        Usuarios con almacenamiento
      </h2>
      <p className="mt-1 text-sm text-ink-500">
        Accede a las carpetas registradas de otros usuarios sin mezclar su
        contenido con tu espacio personal.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {carpetas.map((item) => (
          <button
            key={item.usuarioId}
            type="button"
            onClick={() => onAbrir(item.carpeta)}
            className="group flex items-center justify-between gap-3 rounded-md border border-line-200 bg-surface px-4 py-3 text-left transition hover:border-brand-200 hover:bg-brand-50/40"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-app text-brand-700">
                <Icon name="folder" size="sm" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink-900">
                  {item.carpeta}
                </span>
                <span className="mt-0.5 block truncate text-xs text-ink-500">
                  {item.correo ?? "Sin correo"}
                </span>
              </span>
            </span>
            <Icon
              name="chev"
              size="sm"
              className="rotate-180 text-ink-300 group-hover:text-brand-600"
            />
          </button>
        ))}
      </div>
    </section>
  );
}

function ExploradorCompacto({
  titulo,
  descripcion,
  nombreRaiz,
  mostrarBucket = false,
  mostrarRutaTecnica = false,
  mostrarEjecucionesAmigables = false,
  ejecucionesAccesibles = [],
  datos,
  cargando,
  error,
  onAbrirCarpeta,
  onSubir,
  onDescargar,
  onNavegarRuta,
  puedeEliminar = false,
  onEliminarArchivo,
  onEliminarCarpeta,
  urlDescargarTodo,
  onAbrirEjecucion,
  tenantId,
  usuarioId,
}: {
  titulo: string;
  descripcion?: string;
  nombreRaiz: string;
  mostrarBucket?: boolean;
  mostrarRutaTecnica?: boolean;
  mostrarEjecucionesAmigables?: boolean;
  ejecucionesAccesibles?: ResumenDescargaEjecucion[];
  datos: ExploradorGcs | CarpetaUsuarioGcs | null;
  cargando: boolean;
  error: string | null;
  onAbrirCarpeta: (carpeta: string) => void;
  onSubir: () => void;
  onDescargar: (nombre: string) => Promise<void>;
  onNavegarRuta: (ruta: string) => void;
  puedeEliminar?: boolean;
  onEliminarArchivo?: (nombre: string) => void;
  onEliminarCarpeta?: (carpeta: string) => void;
  urlDescargarTodo?: string;
  onAbrirEjecucion?: (ejecucionId: string) => void;
  tenantId?: string;
  usuarioId?: string;
}) {
  if (!datos && !cargando && !error) return null;
  const segmentos = datos?.ruta.split("/").filter(Boolean) ?? [];
  const datosUsuario =
    mostrarEjecucionesAmigables && datos && "carpetaUsuario" in datos
      ? datos
      : null;
  const ejecucionPorCarpeta = new Map(
    (datosUsuario?.carpetasEjecucion ?? []).map((item) => [item.carpeta, item]),
  );
  const descargaPorId = new Map(
    ejecucionesAccesibles.map((ejecucion) => [ejecucion.id, ejecucion]),
  );
  const esCarpetaEjecucion =
    mostrarEjecucionesAmigables && segmentos.some(esUuid);

  return (
    <section className="rounded-lg border border-line-200 bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-app text-brand-700">
            <Icon name="folder" />
          </span>
          <div className="min-w-0">
            <h2 className="text-xl font-semibold text-ink-900">{titulo}</h2>
            {descripcion && (
              <p className="mt-1 max-w-3xl text-sm text-ink-500">
                {descripcion}
              </p>
            )}
            {mostrarBucket && datos && (
              <p className="mt-1 font-mono text-xs text-ink-400">
                GCS · {datos.bucket}
              </p>
            )}
          </div>
        </div>
        {datos?.ruta && (
          <Tooltip contenido="Sube a la carpeta anterior.">
            <Button variant="outline" size="sm" onClick={onSubir}>
              <Icon name="chev" size="sm" /> Atrás
            </Button>
          </Tooltip>
        )}
      </div>

      {datos && (
        <div className="mt-4">
          <nav
            aria-label="Ruta actual"
            className="flex flex-wrap items-center gap-1.5 text-sm"
          >
            <button
              type="button"
              onClick={() => onNavegarRuta("")}
              className="rounded px-1 font-semibold text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {nombreRaiz}
            </button>
            {segmentos.map((segmento, indice) => {
              const ruta = `${segmentos.slice(0, indice + 1).join("/")}/`;
              return (
                <span key={ruta} className="inline-flex items-center gap-1.5">
                  <span className="text-ink-300">/</span>
                  <button
                    type="button"
                    onClick={() => onNavegarRuta(ruta)}
                    className={
                      indice === segmentos.length - 1
                        ? "font-semibold text-ink-800"
                        : "rounded px-1 text-brand-700 hover:underline"
                    }
                  >
                    {etiquetaSegmentoRuta(
                      segmento,
                      indice,
                      segmentos.length,
                      datosUsuario?.ejecucionActual ?? null,
                    )}
                  </button>
                </span>
              );
            })}
          </nav>
          {mostrarRutaTecnica && (
            <p className="mt-2 truncate font-mono text-xs text-ink-400">
              /{datos.prefijoBase}
              {datos.ruta}
            </p>
          )}
          {!esCarpetaEjecucion &&
            urlDescargarTodo &&
            datos.archivos.length > 0 &&
            datos.ruta && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand-100 bg-brand-50/40 px-4 py-3">
                <p className="text-sm font-semibold text-ink-800">
                  {datos.archivos.length}{" "}
                  {datos.archivos.length === 1 ? "archivo" : "archivos"} ·{" "}
                  {formatearTamano(
                    datos.archivos.reduce(
                      (total, archivo) => total + archivo.tamano,
                      0,
                    ),
                  )}
                </p>
                <Tooltip contenido="Descarga esta carpeta completa en un ZIP.">
                  <Button asChild size="sm">
                    <a href={urlDescargarTodo}>
                      <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      Descargar carpeta (.zip)
                    </a>
                  </Button>
                </Tooltip>
              </div>
            )}
        </div>
      )}

      {cargando && <EstadoCargando />}
      {error && (
        <p
          role="alert"
          className="mt-5 rounded-md border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-700"
        >
          {error}
        </p>
      )}

      {datos && !error && (
        <div className="mt-5 space-y-2">
          {datos.carpetas.map((carpeta) => {
            const ejecucion = ejecucionPorCarpeta.get(carpeta);
            const nombreCarpeta = carpeta.replace(/\/$/, "");
            const pareceEjecucion = esUuid(nombreCarpeta);
            return (
              <div
                key={carpeta}
                className="group flex w-full items-center gap-2 rounded-md border border-line-200 bg-surface p-1.5 transition hover:border-brand-200 hover:bg-brand-50/30"
              >
                <Tooltip contenido={`Abrir carpeta ${nombreCarpeta}`}>
                  <button
                    type="button"
                    onClick={() => onAbrirCarpeta(carpeta)}
                    className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded px-2.5 py-2 text-left"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-app text-brand-700">
                        <Icon name="folder" size="sm" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold text-ink-800">
                            {ejecucion
                              ? formatearFechaISO(ejecucion.ejecutadoEn)
                              : pareceEjecucion
                                ? `Ejecución ${abreviarUuid(nombreCarpeta)}`
                                : nombreCarpeta}
                          </span>
                          {ejecucion?.esMasReciente && (
                            <span className="rounded-full bg-success-50 px-2 py-0.5 text-xs font-semibold text-success-700">
                              Más reciente
                            </span>
                          )}
                        </span>
                        {(ejecucion || pareceEjecucion) && (
                          <span className="mt-0.5 block text-xs text-ink-500">
                            {ejecucion
                              ? "Ejecución del reporte"
                              : "Sin fecha registrada"}
                          </span>
                        )}
                      </span>
                    </span>
                    <Icon
                      name="chev"
                      size="sm"
                      className="rotate-180 text-ink-300 group-hover:text-brand-600"
                    />
                  </button>
                </Tooltip>
                {puedeEliminar && !pareceEjecucion && (
                  <Tooltip contenido="Elimina esta carpeta y todo su contenido.">
                    <button
                      type="button"
                      onClick={() => onEliminarCarpeta?.(carpeta)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded px-3 py-2 text-sm font-semibold text-danger-600 hover:bg-danger-50"
                    >
                      <Icon name="trash" size="sm" /> Eliminar
                    </button>
                  </Tooltip>
                )}
              </div>
            );
          })}

          {!esCarpetaEjecucion &&
            datos.archivos.map((archivo) => (
              <FilaArchivo
                key={archivo.nombre}
                archivo={archivo}
                puedeEliminar={puedeEliminar}
                onDescargar={onDescargar}
                onEliminarArchivo={onEliminarArchivo}
              />
            ))}

          {esCarpetaEjecucion && datosUsuario?.ejecucionActual && (
            <PartesEnCarpeta
              ejecucionId={datosUsuario.ejecucionActual.ejecucionId}
              resumen={descargaPorId.get(
                datosUsuario.ejecucionActual.ejecucionId,
              )}
              onAbrirEjecucion={onAbrirEjecucion}
              tenantId={tenantId}
              usuarioId={usuarioId}
            />
          )}

          {!esCarpetaEjecucion &&
            datos.carpetas.length === 0 &&
            datos.archivos.length === 0 && (
              <div className="rounded-md border border-dashed border-line-300 p-6 text-center text-sm text-ink-500">
                Esta carpeta está vacía.
              </div>
            )}
        </div>
      )}
    </section>
  );
}

function FilaArchivo({
  archivo,
  puedeEliminar,
  onDescargar,
  onEliminarArchivo,
}: {
  archivo: ArchivoExploradorGcs;
  puedeEliminar: boolean;
  onDescargar: (nombre: string) => Promise<void>;
  onEliminarArchivo?: (nombre: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line-200 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-app text-ink-500">
          <Icon name="file-text" size="sm" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink-800">
            {archivo.nombre}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            {archivo.formato} · {formatearTamano(archivo.tamano)}
            {archivo.fecha ? ` · ${formatearFechaISO(archivo.fecha)}` : ""}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Tooltip contenido="Descarga este archivo del almacenamiento.">
          <button
            type="button"
            className="rounded px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            onClick={() => void onDescargar(archivo.nombre)}
          >
            <span className="inline-flex items-center gap-1.5">
              <Icon name="download" size="sm" /> Descargar
            </span>
          </button>
        </Tooltip>
        {puedeEliminar && (
          <Tooltip contenido="Elimina este archivo de forma permanente.">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-semibold text-danger-600 hover:bg-danger-50"
              onClick={() => onEliminarArchivo?.(archivo.nombre)}
            >
              <Icon name="trash" size="sm" /> Eliminar
            </button>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

function PartesEnCarpeta({
  ejecucionId,
  resumen,
  onAbrirEjecucion,
  tenantId,
  usuarioId,
}: {
  ejecucionId: string;
  resumen?: ResumenDescargaEjecucion;
  onAbrirEjecucion?: (ejecucionId: string) => void;
  tenantId?: string;
  usuarioId?: string;
}) {
  const partes = usePartesNormalizadas({
    tenantId,
    usuarioId,
    ejecucionId,
  });
  return (
    <div className="rounded-md border border-line-200 bg-app/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink-800">
            {resumen?.reporteNombre ?? "Ejecución del reporte"}
          </p>
          <p className="mt-0.5 text-xs text-ink-500">
            {partes.data?.estado === "preparando"
              ? "Preparando archivos para descarga"
              : "Archivos de esta ejecución"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onAbrirEjecucion && (
            <Tooltip contenido="Abre el detalle de esta ejecución y sus archivos.">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onAbrirEjecucion(ejecucionId)}
              >
                Ver detalle de ejecución
              </Button>
            </Tooltip>
          )}
          <Tooltip contenido="Descarga todos los archivos de esta ejecución en un ZIP.">
            <Button asChild size="sm">
              <a href={urlZipEjecucion(ejecucionId)}>
                <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Descargar todo (.zip)
              </a>
            </Button>
          </Tooltip>
        </div>
      </div>
      {partes.isLoading ? (
        <p className="mt-3 text-sm text-ink-500">Consultando archivos…</p>
      ) : partes.isError ? (
        <div className="mt-3 text-sm text-danger-700">
          No se pudieron consultar los archivos.{" "}
          <Tooltip contenido="Vuelve a consultar los archivos de la ejecución.">
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => void partes.refetch()}
            >
              Reintentar
            </button>
          </Tooltip>
        </div>
      ) : partes.data?.estado === "preparando" ? (
        <p className="mt-3 text-sm text-ink-600">
          La descarga ZIP ya está disponible. Las partes individuales aparecerán
          cuando finalice la preparación.
        </p>
      ) : partes.data ? (
        <div className="mt-3 space-y-1">
          <p className="text-sm font-medium text-ink-700">
            {partes.data.partes.length} archivos ·{" "}
            {formatearTamano(
              partes.data.partes.reduce(
                (total, parte) => total + parte.tamano,
                0,
              ),
            )}
            {partes.data.filas
              ? ` · ${formatearCantidadGrande(partes.data.filas)} filas`
              : ""}
          </p>
          {partes.data.partes.map((parte, indice) => (
            <div
              key={parte.nombre}
              className="flex items-center justify-between gap-3 py-1 text-sm"
            >
              <span className="truncate text-ink-700">
                {presentarNombreArchivo(
                  parte.nombre,
                  indice,
                  partes.data?.partes.length ?? 0,
                )}
              </span>
              <a
                className="shrink-0 font-semibold text-brand-700 hover:underline"
                href={parte.url}
                download={parte.nombre}
              >
                Descargar
              </a>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function esUuid(valor: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    valor,
  );
}

function abreviarUuid(valor: string) {
  return `${valor.slice(0, 8)}…`;
}

function etiquetaSegmentoRuta(
  segmento: string,
  indice: number,
  total: number,
  ejecucionActual: { ejecucionId: string; ejecutadoEn: string } | null,
) {
  const esActual = indice === total - 1;
  if (esActual && ejecucionActual?.ejecucionId === segmento) {
    return `Ejecución · ${formatearFechaISO(ejecucionActual.ejecutadoEn)}`;
  }
  if (esActual && esUuid(segmento)) {
    return `Ejecución ${abreviarUuid(segmento)}`;
  }
  return segmento;
}
