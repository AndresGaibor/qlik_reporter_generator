import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Select } from "@/compartido/componentes/ui/select";
import { Skeleton } from "@/compartido/componentes/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/compartido/componentes/ui/table";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import {
  CircleAlert,
  Download,
  Ellipsis,
  FileArchive,
  FileText,
  Folder,
  Search,
  Trash2,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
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

type ErrorSeccion = {
  mensaje: string;
  tipo: "consulta" | "acceso" | "noDisponible";
};

type Orden = "nombre" | "fecha" | "tamano";

export function SeccionCarpetasUsuariosGcs({
  carpetas,
  cargando = false,
  error = null,
  onReintentar,
  onVolver,
  onAbrir,
}: {
  carpetas: CarpetaRegistradaGcs[];
  cargando?: boolean;
  error?: ErrorSeccion | null;
  onReintentar?: () => void;
  onVolver?: () => void;
  onAbrir: (carpeta: string) => void;
}) {
  const id = useId();
  return (
    <section className="space-y-3" aria-labelledby={`${id}-titulo`}>
      <h2 id={`${id}-titulo`} className="text-lg font-semibold text-ink-900">
        Carpetas de usuarios
      </h2>
      {cargando ? (
        <TablaCargando />
      ) : error ? (
        <ErrorExplorador
          error={error}
          onReintentar={onReintentar}
          onVolver={onVolver}
        />
      ) : carpetas.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line-300 p-6 text-center text-sm text-ink-500">
          No hay carpetas de usuarios.
        </p>
      ) : (
        <Table aria-label="Carpetas de usuarios">
          <TableHeader>
            <TableRow>
              <TableHead style={ENCABEZADO}>Usuario</TableHead>
              <TableHead style={ENCABEZADO}>Carpeta</TableHead>
              <TableHead className="text-right" style={ENCABEZADO}>
                Acción
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {carpetas.map((item) => (
              <TableRow key={`${item.usuarioId}:${item.carpeta}`}>
                <TableCell className="align-top">
                  <span className="break-words text-sm font-medium text-ink-800">
                    {item.correo ?? "Sin correo"}
                  </span>
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  <span className="break-words">
                    {item.carpeta.replace(/\/$/, "")}
                  </span>
                </TableCell>
                <TableCell className="text-right align-top">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="whitespace-nowrap"
                    onClick={() => onAbrir(item.carpeta)}
                  >
                    Abrir
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

export function SeccionExploradorGcs({
  titulo,
  nombreRaiz,
  rutaActual,
  mostrarEjecucionesAmigables = false,
  ejecucionesAccesibles = [],
  datos,
  cargando,
  error,
  onAbrirCarpeta,
  onDescargar,
  onNavegarRuta,
  onVolverError,
  onReintentar,
  puedeEliminar = false,
  onEliminarArchivo,
  onEliminarCarpeta,
  urlDescargarTodo,
  onAbrirEjecucion,
  tenantId,
  usuarioId,
}: {
  titulo: string;
  nombreRaiz: string;
  rutaActual: string;
  mostrarEjecucionesAmigables?: boolean;
  ejecucionesAccesibles?: ResumenDescargaEjecucion[];
  datos: ExploradorGcs | CarpetaUsuarioGcs | null;
  cargando: boolean;
  error: ErrorSeccion | null;
  onAbrirCarpeta: (carpeta: string) => void;
  onDescargar: (nombre: string) => Promise<void>;
  onNavegarRuta: (ruta: string) => void;
  onVolverError?: () => void;
  onReintentar: () => void;
  puedeEliminar?: boolean;
  onEliminarArchivo?: (nombre: string) => void;
  onEliminarCarpeta?: (carpeta: string) => void;
  urlDescargarTodo?: string;
  onAbrirEjecucion?: (ejecucionId: string) => void;
  tenantId?: string;
  usuarioId?: string;
}) {
  const [busqueda, setBusqueda] = useState("");
  const [orden, setOrden] = useState<Orden>("nombre");
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const [descargando, setDescargando] = useState<string | null>(null);
  const idBusqueda = useId();

  useEffect(() => {
    void rutaActual;
    setBusqueda("");
    setMenuAbierto(null);
    setDescargando(null);
  }, [rutaActual]);

  const ruta = datos?.ruta ?? rutaActual ?? "";
  const segmentos = ruta.split("/").filter(Boolean);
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

  const carpetas = useMemo(
    () =>
      (datos?.carpetas ?? []).map((carpeta) => {
        const nombre = carpeta.replace(/\/$/, "");
        const ejecucion = ejecucionPorCarpeta.get(carpeta);
        const pareceEjecucion = esUuid(nombre);
        return {
          tipo: "carpeta" as const,
          clave: carpeta,
          nombre: ejecucion
            ? formatearFechaISO(ejecucion.ejecutadoEn)
            : pareceEjecucion
              ? `Ejecución ${abreviarUuid(nombre)}`
              : nombre,
          nombreAccesible: ejecucion
            ? `Ejecución del ${formatearFechaISO(ejecucion.ejecutadoEn)}`
            : nombre,
          fecha: ejecucion?.ejecutadoEn ?? null,
          tamano: null,
          esEjecucion: pareceEjecucion,
          abrir: () => onAbrirCarpeta(carpeta),
          eliminar:
            puedeEliminar && !pareceEjecucion
              ? () => onEliminarCarpeta?.(carpeta)
              : undefined,
        };
      }),
    [
      datos?.carpetas,
      ejecucionPorCarpeta,
      puedeEliminar,
      onAbrirCarpeta,
      onEliminarCarpeta,
    ],
  );

  const archivos = useMemo(
    () =>
      (datos?.archivos ?? []).map((archivo) => ({
        tipo: "archivo" as const,
        clave: archivo.nombre,
        nombre: archivo.nombre,
        archivo,
        fecha: archivo.fecha,
        tamano: archivo.tamano,
        eliminar:
          puedeEliminar && onEliminarArchivo
            ? () => onEliminarArchivo(archivo.nombre)
            : undefined,
      })),
    [datos?.archivos, puedeEliminar, onEliminarArchivo],
  );

  async function descargarArchivo(nombre: string) {
    if (descargando) return;
    setDescargando(nombre);
    try {
      await onDescargar(nombre);
    } finally {
      setDescargando(null);
    }
  }

  const consulta = normalizar(busqueda.trim());
  const carpetasFiltradas = carpetas.filter((item) =>
    normalizar(item.nombreAccesible).includes(consulta),
  );
  const archivosFiltrados = archivos.filter((item) =>
    normalizar(item.nombre).includes(consulta),
  );
  const ordenar = <
    T extends { nombre: string; fecha: string | null; tamano: number | null },
  >(
    items: T[],
  ) =>
    [...items].sort((a, b) => {
      if (orden === "fecha") {
        const fechaA = a.fecha ? new Date(a.fecha).getTime() : 0;
        const fechaB = b.fecha ? new Date(b.fecha).getTime() : 0;
        return fechaA - fechaB || a.nombre.localeCompare(b.nombre, "es");
      }
      if (orden === "tamano") {
        return (
          (a.tamano ?? -1) - (b.tamano ?? -1) ||
          a.nombre.localeCompare(b.nombre, "es")
        );
      }
      return a.nombre.localeCompare(b.nombre, "es");
    });
  const carpetasVisibles = ordenar(carpetasFiltradas);
  const archivosVisibles = ordenar(archivosFiltrados);
  const totalElementos = carpetas.length + archivos.length;
  const elementosVisibles = carpetasVisibles.length + archivosVisibles.length;

  return (
    <section className="space-y-4" aria-label={titulo}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-ink-900">{titulo}</h2>
          {totalElementos > 0 && (
            <p className="mt-0.5 text-[13px] text-ink-500">
              {consulta
                ? `${elementosVisibles} coincidencias`
                : `${carpetas.length} ${carpetas.length === 1 ? "carpeta" : "carpetas"} · ${archivos.length} ${archivos.length === 1 ? "archivo" : "archivos"}`}
            </p>
          )}
        </div>
        {urlDescargarTodo && datos?.ruta && datos.archivos.length > 0 && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="whitespace-nowrap"
          >
            <a href={urlDescargarTodo}>Descargar carpeta (.zip)</a>
          </Button>
        )}
      </div>

      <nav
        aria-label="Ruta actual"
        className="flex flex-wrap items-center gap-1.5 text-sm text-ink-500"
      >
        <button
          type="button"
          onClick={() => onNavegarRuta("")}
          className="rounded px-1 font-semibold text-ink-700 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {nombreRaiz}
        </button>
        {segmentos.map((segmento, indice) => {
          const destino = `${segmentos.slice(0, indice + 1).join("/")}/`;
          const esUltimo = indice === segmentos.length - 1;
          const etiqueta = etiquetaSegmentoRuta(
            segmento,
            indice,
            segmentos.length,
            datosUsuario?.ejecucionActual ?? null,
          );
          return (
            <span key={destino} className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="text-ink-300">
                /
              </span>
              {esUltimo ? (
                <span aria-current="page" className="text-ink-800">
                  {etiqueta}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavegarRuta(destino)}
                  className="rounded px-1 font-medium text-ink-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  {etiqueta}
                </button>
              )}
            </span>
          );
        })}
      </nav>

      {datos && !error && !cargando && totalElementos > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label htmlFor={idBusqueda} className="sr-only">
            Buscar en esta carpeta
          </label>
          <div className="relative min-w-[240px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
              aria-hidden="true"
            />
            <Input
              id={idBusqueda}
              type="search"
              value={busqueda}
              placeholder="Buscar en esta carpeta"
              className="pl-9"
              onChange={(evento) => setBusqueda(evento.target.value)}
            />
          </div>
          <label htmlFor={`${idBusqueda}-orden`} className="sr-only">
            Ordenar por
          </label>
          <span className="pb-2 text-[13px] text-ink-500">Ordenar</span>
          <Select
            id={`${idBusqueda}-orden`}
            value={orden}
            aria-label="Ordenar por"
            onChange={(evento) => setOrden(evento.target.value as Orden)}
          >
            <option value="nombre">Nombre</option>
            <option value="fecha">Fecha</option>
            <option value="tamano">Tamaño</option>
          </Select>
        </div>
      )}

      {cargando ? (
        <TablaCargando />
      ) : error ? (
        <ErrorExplorador
          error={error}
          onReintentar={onReintentar}
          onVolver={onVolverError}
        />
      ) : elementosVisibles === 0 && consulta ? (
        <div className="rounded-lg border border-dashed border-line-300 p-8 text-center">
          <p className="text-sm font-medium text-ink-700">
            No hay coincidencias
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => setBusqueda("")}
          >
            Limpiar búsqueda
          </Button>
        </div>
      ) : totalElementos === 0 && !esCarpetaEjecucion ? (
        <p className="rounded-lg border border-dashed border-line-300 p-8 text-center text-sm text-ink-500">
          Esta carpeta está vacía.
        </p>
      ) : (
        <Table aria-label={`Contenido de ${titulo}`}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[46%]" style={ENCABEZADO}>
                Nombre
              </TableHead>
              <TableHead className="w-[14%]" style={ENCABEZADO}>
                Formato
              </TableHead>
              <TableHead className="w-[12%]" style={ENCABEZADO}>
                Tamaño
              </TableHead>
              <TableHead className="w-[16%]" style={ENCABEZADO}>
                Fecha
              </TableHead>
              <TableHead className="w-[12%] text-right" style={ENCABEZADO}>
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {carpetasVisibles.map((carpeta) => (
              <TableRow key={`carpeta:${carpeta.clave}`}>
                <TableCell className="align-top">
                  <button
                    type="button"
                    onClick={carpeta.abrir}
                    className="flex items-start gap-2 text-left font-medium text-ink-800 hover:text-brand-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    <Folder
                      className="mt-0.5 h-4 w-4 shrink-0 text-ink-400"
                      aria-hidden="true"
                    />
                    <span className="break-words">{carpeta.nombre}</span>
                  </button>
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  Carpeta
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  —
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  {carpeta.fecha ? formatearFechaISO(carpeta.fecha) : "—"}
                </TableCell>
                <TableCell className="align-top text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={carpeta.abrir}>
                      Abrir
                    </Button>
                    {carpeta.eliminar && (
                      <MenuAcciones
                        etiqueta={carpeta.nombre}
                        abierto={menuAbierto === carpeta.clave}
                        onAbrir={() => setMenuAbierto(carpeta.clave)}
                        onCerrar={() => setMenuAbierto(null)}
                        onEliminar={carpeta.eliminar}
                      />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {archivosVisibles.map((archivo) => (
              <TableRow key={`archivo:${archivo.clave}`}>
                <TableCell className="align-top">
                  <span className="flex items-start gap-2">
                    {iconoArchivo(archivo.archivo)}
                    <span className="break-words font-medium text-ink-800">
                      {archivo.nombre}
                    </span>
                  </span>
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  {formatoArchivo(archivo.archivo)}
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  {formatearTamano(archivo.tamano)}
                </TableCell>
                <TableCell className="align-top text-[13px] text-ink-500">
                  {archivo.fecha ? formatearFechaISO(archivo.fecha) : "—"}
                </TableCell>
                <TableCell className="align-top text-right">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="whitespace-nowrap"
                      disabled={descargando !== null}
                      aria-busy={descargando === archivo.clave}
                      onClick={() => void descargarArchivo(archivo.nombre)}
                    >
                      <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      {descargando === archivo.clave
                        ? "Solicitando…"
                        : "Descargar"}
                    </Button>
                    {archivo.eliminar && (
                      <MenuAcciones
                        etiqueta={archivo.nombre}
                        abierto={menuAbierto === archivo.clave}
                        onAbrir={() => setMenuAbierto(archivo.clave)}
                        onCerrar={() => setMenuAbierto(null)}
                        onEliminar={archivo.eliminar}
                      />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {esCarpetaEjecucion && datosUsuario?.ejecucionActual && (
        <PartesEnCarpeta
          ejecucionId={datosUsuario.ejecucionActual.ejecucionId}
          resumen={descargaPorId.get(datosUsuario.ejecucionActual.ejecucionId)}
          onAbrirEjecucion={onAbrirEjecucion}
          tenantId={tenantId}
          usuarioId={usuarioId}
        />
      )}
    </section>
  );
}

const ENCABEZADO = { textTransform: "none" as const, letterSpacing: "normal" };

function TablaCargando() {
  return (
    <Table aria-hidden="true">
      <TableHeader>
        <TableRow>
          {["Nombre", "Formato", "Tamaño", "Fecha", "Acciones"].map(
            (columna) => (
              <TableHead key={columna} style={ENCABEZADO}>
                {columna}
              </TableHead>
            ),
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {[1, 2, 3, 4].map((fila) => (
          <TableRow key={fila}>
            <TableCell colSpan={5}>
              <Skeleton className="h-8 w-full" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ErrorExplorador({
  error,
  onReintentar,
  onVolver,
}: {
  error: ErrorSeccion;
  onReintentar?: () => void;
  onVolver?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800"
    >
      <span className="flex items-center gap-2">
        <CircleAlert className="h-4 w-4" aria-hidden="true" />
        {error.mensaje}
      </span>
      {error.tipo === "consulta"
        ? onReintentar && (
            <Button variant="outline" size="sm" onClick={onReintentar}>
              Reintentar
            </Button>
          )
        : onVolver && (
            <Button variant="outline" size="sm" onClick={onVolver}>
              Volver
            </Button>
          )}
    </div>
  );
}

function MenuAcciones({
  etiqueta,
  abierto,
  onAbrir,
  onCerrar,
  onEliminar,
}: {
  etiqueta: string;
  abierto: boolean;
  onAbrir: () => void;
  onCerrar: () => void;
  onEliminar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const primerElemento = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (abierto) primerElemento.current?.focus();
  }, [abierto]);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (evento: MouseEvent) => {
      if (ref.current && !ref.current.contains(evento.target as Node))
        onCerrar();
    };
    const alEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") onCerrar();
    };
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", alEscape);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", alEscape);
    };
  }, [abierto, onCerrar]);
  return (
    <div ref={ref} className="relative">
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Más acciones para ${etiqueta}`}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={abierto ? onCerrar : onAbrir}
      >
        <Ellipsis className="h-4 w-4" aria-hidden="true" />
      </Button>
      {abierto && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 min-w-40 rounded-md border border-line-200 bg-surface p-1 shadow-panel"
        >
          <button
            ref={primerElemento}
            type="button"
            role="menuitem"
            onClick={() => {
              onCerrar();
              onEliminar();
            }}
            className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left text-sm text-danger-700 hover:bg-danger-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Eliminar
          </button>
        </div>
      )}
    </div>
  );
}

function iconoArchivo(archivo: ArchivoExploradorGcs) {
  const formato = formatoArchivo(archivo);
  const Icono =
    formato.includes("comprimido") || formato === "ZIP" || formato === "Parquet"
      ? FileArchive
      : FileText;
  return (
    <Icono
      className="mt-0.5 h-4 w-4 shrink-0 text-ink-400"
      aria-hidden="true"
    />
  );
}

function formatoArchivo(archivo: ArchivoExploradorGcs) {
  const nombre = archivo.nombre.toLowerCase();
  if (nombre.endsWith(".csv.gz")) return "CSV comprimido";
  if (nombre.endsWith(".zip")) return "ZIP";
  if (nombre.endsWith(".csv")) return "CSV";
  if (nombre.endsWith(".parquet")) return "Parquet";
  return archivo.formato === "CSV.GZ" ? "CSV comprimido" : archivo.formato;
}

function normalizar(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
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
