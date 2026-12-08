import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { ChevronRight, Download, Ellipsis, FileArchive, FileText, Folder, Search, Trash2 } from "lucide-react";
import { useState } from "react";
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

export function SeccionCarpetasUsuariosGcs({
  carpetas,
  onAbrir,
}: {
  carpetas: CarpetaRegistradaGcs[];
  onAbrir: (carpeta: string) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const visibles = carpetas.filter((item) =>
    normalizar(`${item.carpeta} ${item.correo ?? ""}`).includes(normalizar(busqueda)),
  );
  if (carpetas.length === 0) return null;
  return (
    <section className="rounded-lg border border-line-200 bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-200 px-4 py-3">
        <h2 className="text-base font-semibold text-ink-900">Carpetas de usuarios</h2>
        <input aria-label="Buscar carpeta de usuario" type="search" value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar carpeta o correo"
          className="h-9 w-full rounded-md border border-line-200 bg-surface px-3 text-sm focus-visible:ring-2 focus-visible:ring-brand-500 sm:w-72" />
      </div>
      <div className="divide-y divide-line-200">
        {visibles.map((item) => (
          <button key={item.usuarioId} type="button" onClick={() => onAbrir(item.carpeta)}
            className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-app focus-visible:ring-2 focus-visible:ring-brand-500">
            <Folder className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block break-words text-sm font-medium text-ink-900">{item.carpeta}</span>
              {item.correo && <span className="block break-all text-xs text-ink-500">{item.correo}</span>}
            </span>
            <span className="hidden text-sm text-ink-600 sm:inline">Abrir carpeta</span>
            <ChevronRight className="h-4 w-4 text-ink-500" aria-hidden="true" />
          </button>
        ))}
        {visibles.length === 0 && <div className="p-6 text-center text-sm text-ink-600">No hay coincidencias. <button type="button" className="underline" onClick={() => setBusqueda("")}>Limpiar búsqueda</button></div>}
      </div>
    </section>
  );
}

export function SeccionExploradorGcs({
  titulo,
  nombreRaiz,
  mostrarEjecucionesAmigables = false,
  ejecucionesAccesibles = [],
  datos,
  cargando,
  error,
  onAbrirCarpeta,
  onSubir,
  onDescargar,
  onNavegarRuta,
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
  onReintentar?: () => void;
  puedeEliminar?: boolean;
  onEliminarArchivo?: (nombre: string) => void;
  onEliminarCarpeta?: (carpeta: string) => void;
  urlDescargarTodo?: string;
  onAbrirEjecucion?: (ejecucionId: string) => void;
  tenantId?: string;
  usuarioId?: string;
}) {
  const [filtro, setFiltro] = useState({ ruta: "", texto: "" });
  const [orden, setOrden] = useState<"nombre" | "fecha" | "tamano">("nombre");
  const ruta = datos?.ruta ?? "";
  const busqueda = filtro.ruta === ruta ? filtro.texto : "";
  const limpiar = () => setFiltro({ ruta, texto: "" });
  if (!datos && !cargando && !error) return null;
  const segmentos = ruta.split("/").filter(Boolean);
  const datosUsuario = mostrarEjecucionesAmigables && datos && "carpetaUsuario" in datos ? datos : null;
  const ejecucionPorCarpeta = new Map((datosUsuario?.carpetasEjecucion ?? []).map((item) => [item.carpeta, item]));
  const descargaPorId = new Map(ejecucionesAccesibles.map((e) => [e.id, e]));
  const esCarpetaEjecucion = mostrarEjecucionesAmigables && segmentos.some(esUuid);
  const carpetas = (datos?.carpetas ?? []).map((carpeta) => {
    const nombre = carpeta.replace(/\/$/, "");
    const ejecucion = ejecucionPorCarpeta.get(carpeta);
    const pareceEjecucion = esUuid(nombre);
    return { carpeta, nombre, pareceEjecucion, ejecucion, etiqueta: ejecucion ? formatearFechaISO(ejecucion.ejecutadoEn) : pareceEjecucion ? `Ejecución ${abreviarUuid(nombre)}` : nombre };
  }).filter((c) => normalizar(`${c.nombre} ${c.etiqueta}`).includes(normalizar(busqueda)))
    .sort((a,b) => a.etiqueta.localeCompare(b.etiqueta, "es", {numeric:true}));
  const archivos = (datos?.archivos ?? []).filter((a) => normalizar(a.nombre).includes(normalizar(busqueda)))
    .sort((a,b) => (orden === "tamano" ? b.tamano-a.tamano : orden === "fecha" ? (b.fecha ?? "").localeCompare(a.fecha ?? "") : 0) || a.nombre.localeCompare(b.nombre,"es",{numeric:true}));
  const navegar = (accion: () => void) => { limpiar(); accion(); };
  return (
    <section className="rounded-lg border border-line-200 bg-surface">
      <div className="space-y-3 border-b border-line-200 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink-900">{titulo}</h2>
          {!error && !cargando && !esCarpetaEjecucion && urlDescargarTodo && datos && datos.archivos.length > 0 && ruta && (
            <Button asChild variant="outline" size="sm"><a href={urlDescargarTodo}><Download className="mr-1.5 h-4 w-4" aria-hidden="true" />Descargar carpeta (.zip)</a></Button>
          )}
        </div>
        {datos && <nav aria-label="Ruta actual" className="flex flex-wrap items-center gap-1 text-sm text-ink-600">
          {ruta && <Button variant="ghost" size="sm" aria-label="Subir a la carpeta anterior" onClick={() => navegar(onSubir)}><Icon name="chev" size="sm" /></Button>}
          {segmentos.length ? <button type="button" className="rounded px-1 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500" onClick={() => navegar(() => onNavegarRuta(""))}>{nombreRaiz}</button> : <span aria-current="page" className="font-medium text-ink-900">{nombreRaiz}</span>}
          {segmentos.map((segmento, indice) => {
            const destino = `${segmentos.slice(0,indice+1).join("/")}/`;
            const etiqueta = etiquetaSegmentoRuta(segmento, indice, segmentos.length, datosUsuario?.ejecucionActual ?? null);
            return <span key={destino} className="inline-flex min-w-0 items-center gap-1"><ChevronRight className="h-3 w-3 shrink-0 text-ink-400" aria-hidden="true" />{indice === segmentos.length-1 ? <span aria-current="page" className="break-all font-medium text-ink-900">{etiqueta}</span> : <button type="button" className="break-all rounded px-1 hover:underline focus-visible:ring-2 focus-visible:ring-brand-500" onClick={() => navegar(() => onNavegarRuta(destino))}>{etiqueta}</button>}</span>;
          })}
        </nav>}
        {datos && !error && !esCarpetaEjecucion && <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-48 max-w-md flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-400" aria-hidden="true"/><input aria-label="Buscar en esta carpeta" placeholder="Buscar en esta carpeta" type="search" value={busqueda} onChange={(e) => setFiltro({ruta,texto:e.target.value})} className="h-9 w-full rounded-md border border-line-200 bg-surface pl-9 pr-3 text-sm focus-visible:ring-2 focus-visible:ring-brand-500"/></div>
          <select aria-label="Ordenar archivos" value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)} className="h-9 rounded-md border border-line-200 bg-surface px-3 text-sm text-ink-800 focus-visible:ring-2 focus-visible:ring-brand-500"><option value="nombre">Nombre (A–Z)</option><option value="fecha">Más recientes</option><option value="tamano">Mayor tamaño</option></select>
          <span className="text-xs text-ink-500" aria-live="polite">{carpetas.length+archivos.length} {carpetas.length+archivos.length===1?"elemento":"elementos"}</span>
        </div>}
      </div>
      {cargando && <div className="p-4"><EstadoCargando /></div>}
      {error && <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5" role="alert"><p className="text-sm text-danger-700">{/^acceso denegado[.!]?$/i.test(error.trim()) ? "No tienes acceso a esta carpeta" : "No se pudo cargar la carpeta"}</p><div className="flex gap-2">{ruta && <Button variant="outline" size="sm" onClick={() => navegar(onSubir)}>Volver</Button>}{onReintentar && <Button variant="outline" size="sm" onClick={onReintentar}>Reintentar</Button>}</div></div>}
      {datos && !error && !cargando && !esCarpetaEjecucion && <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="hidden border-b border-line-200 bg-app text-xs font-medium text-ink-600 lg:table-header-group"><tr><th scope="col" className="w-[46%] px-4 py-3 font-medium">Nombre</th><th scope="col" className="px-3 py-3 font-medium">Formato</th><th scope="col" className="px-3 py-3 text-right font-medium">Tamaño</th><th scope="col" className="px-3 py-3 font-medium">Fecha</th><th scope="col" className="px-4 py-3 text-right font-medium">Acciones</th></tr></thead>
          <tbody className="divide-y divide-line-200">
            {carpetas.map((c) => <tr key={c.carpeta} className="block hover:bg-app lg:table-row"><td className="block px-4 py-2 lg:table-cell"><button type="button" onClick={() => navegar(() => onAbrirCarpeta(c.carpeta))} className="flex w-full items-center gap-2 text-left text-ink-800 focus-visible:ring-2 focus-visible:ring-brand-500"><Folder className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true"/><span className="min-w-0 flex-1 break-all font-medium">{c.etiqueta}{c.ejecucion?.esMasReciente && <span className="ml-2 text-xs font-normal text-ink-500">Más reciente</span>}</span><ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true"/></button></td><td className="hidden px-3 py-2 text-ink-500 lg:table-cell">Carpeta</td><td className="hidden px-3 py-2 text-right text-ink-400 lg:table-cell">—</td><td className="hidden px-3 py-2 text-ink-400 lg:table-cell">—</td><td className="block px-4 py-2 text-right lg:table-cell">{puedeEliminar && !c.pareceEjecucion && onEliminarCarpeta && <AccionEliminar nombre={c.etiqueta} onEliminar={() => onEliminarCarpeta(c.carpeta)}/>}</td></tr>)}
            {archivos.map((archivo) => <FilaArchivo key={archivo.nombre} archivo={archivo} puedeEliminar={puedeEliminar} onDescargar={onDescargar} onEliminarArchivo={onEliminarArchivo}/>)}
            {carpetas.length+archivos.length===0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-600">{busqueda ? <><p>No hay coincidencias</p><Button variant="ghost" size="sm" onClick={limpiar}>Limpiar búsqueda</Button></> : "Esta carpeta está vacía"}</td></tr>}
          </tbody>
        </table>
      </div>}
      {datos && !error && !cargando && esCarpetaEjecucion && datosUsuario?.ejecucionActual && <div className="p-4"><PartesEnCarpeta ejecucionId={datosUsuario.ejecucionActual.ejecucionId} resumen={descargaPorId.get(datosUsuario.ejecucionActual.ejecucionId)} onAbrirEjecucion={onAbrirEjecucion} tenantId={tenantId} usuarioId={usuarioId}/></div>}
      {datos && !error && !cargando && esCarpetaEjecucion && !datosUsuario?.ejecucionActual && <p className="p-4 text-sm text-ink-600">No se pudo identificar esta ejecución.</p>}
    </section>
  );
}

function normalizar(valor: string) { return valor.normalize("NFD").replace(/\p{M}+/gu, "").toLocaleLowerCase("es"); }

function AccionEliminar({ nombre, onEliminar }: { nombre: string; onEliminar: () => void }) {
  return <details className="inline-block text-left"><summary className="inline-flex cursor-pointer list-none items-center rounded p-2 text-ink-600 hover:bg-app focus-visible:ring-2 focus-visible:ring-brand-500" aria-label={`Más acciones de ${nombre}`}><Ellipsis className="h-4 w-4" aria-hidden="true"/></summary><button type="button" className="flex items-center gap-1.5 rounded px-2 py-2 text-sm text-danger-700 hover:bg-danger-50 focus-visible:ring-2 focus-visible:ring-brand-500" onClick={(e) => { e.currentTarget.closest("details")?.removeAttribute("open"); onEliminar(); }}><Trash2 className="h-4 w-4" aria-hidden="true"/>Eliminar</button></details>;
}

function FilaArchivo({ archivo, puedeEliminar, onDescargar, onEliminarArchivo }: { archivo: ArchivoExploradorGcs; puedeEliminar: boolean; onDescargar: (nombre:string)=>Promise<void>; onEliminarArchivo?: (nombre:string)=>void }) {
  const [solicitando,setSolicitando]=useState(false);
  const [fallo,setFallo]=useState(false);
  const comprimido=/\.(gz|zip)$/i.test(archivo.nombre);
  const formato=/\.csv\.gz$/i.test(archivo.nombre)?"CSV comprimido":archivo.formato;
  const descargar=async()=>{ setSolicitando(true); setFallo(false); try { await onDescargar(archivo.nombre); } catch { setFallo(true); } finally {setSolicitando(false);} };
  const ArchivoIcono=comprimido?FileArchive:FileText;
  return <tr className="block hover:bg-app lg:table-row"><td className="block px-4 py-2 lg:table-cell"><div className="flex items-center gap-2"><ArchivoIcono className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true"/><span className="min-w-0 break-all text-ink-800">{archivo.nombre}</span></div>{fallo && <p className="mt-1 text-xs text-danger-700" role="alert">No se pudo solicitar la descarga.</p>}</td><td className="inline-block px-3 py-2 text-xs text-ink-600 lg:table-cell">{formato}</td><td className="inline-block whitespace-nowrap px-3 py-2 text-right text-xs tabular-nums text-ink-600 lg:table-cell">{formatearTamano(archivo.tamano)}</td><td className="inline-block whitespace-nowrap px-3 py-2 text-xs text-ink-600 lg:table-cell">{archivo.fecha ? formatearFechaISO(archivo.fecha) : "—"}</td><td className="block whitespace-nowrap px-4 py-2 text-right lg:table-cell"><div className="flex items-center justify-end gap-1"><Button variant="ghost" size="sm" disabled={solicitando} onClick={()=>void descargar()} aria-label={`Descargar ${archivo.nombre}`}><Download className="mr-1 h-4 w-4" aria-hidden="true"/>{solicitando?"Solicitando…":"Descargar"}</Button>{puedeEliminar && onEliminarArchivo && <AccionEliminar nombre={archivo.nombre} onEliminar={()=>onEliminarArchivo(archivo.nombre)}/>}</div></td></tr>;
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
          Los archivos individuales todavía se están preparando.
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
              ? ` · ${formatearCantidadGrande(partes.data.filas)} registros`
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
