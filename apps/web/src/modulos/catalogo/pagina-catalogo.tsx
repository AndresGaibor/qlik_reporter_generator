import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo, Selector } from "@/compartido/componentes/formulario/campos";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  listarCatalogoAdmin,
  listarCatalogoOrigenes,
  publicarTabla,
  sincronizarCatalogo,
} from "./api";

const MAX_TABLAS_SINCRONIZACION = 100;

export function PaginaCatalogo() {
  const consultas = useQueryClient();
  const avisos = useNotificaciones();
  const [busqueda, setBusqueda] = useState("");
  const [busquedaOrigen, setBusquedaOrigen] = useState("");
  const [datasetOrigen, setDatasetOrigen] = useState("todos");
  const [datasetCatalogo, setDatasetCatalogo] = useState("todos");
  const [seleccionadas, setSeleccionadas] = useState<string[]>([]);
  const [avisoSeleccionParcial, setAvisoSeleccionParcial] = useState<
    string | null
  >(null);
  const [estado, setEstado] = useState<"todas" | "publicadas" | "pendientes">(
    "todas",
  );
  const lista = useQuery({
    queryKey: ["catalogo-admin"],
    queryFn: listarCatalogoAdmin,
  });
  const origenes = useQuery({
    queryKey: ["catalogo-origenes"],
    queryFn: listarCatalogoOrigenes,
  });
  const refrescar = () =>
    consultas.invalidateQueries({ queryKey: ["catalogo-admin"] });
  const sincronizar = useMutation({
    mutationFn: sincronizarCatalogo,
    onSuccess: async (resultado) => {
      avisos.mostrarExito(
        `${resultado.tablas} tabla${resultado.tablas === 1 ? "" : "s"} sincronizada${resultado.tablas === 1 ? "" : "s"}.`,
      );
      setSeleccionadas([]);
      await Promise.all([refrescar(), origenes.refetch()]);
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const publicar = useMutation({
    mutationFn: ({
      id,
      alias,
      campoFecha,
    }: {
      id: string;
      alias: string;
      campoFecha: string;
    }) => publicarTabla(id, { alias, campoFecha }),
    onSuccess: async () => {
      avisos.mostrarExito("La tabla quedó disponible para crear reportes.");
      await refrescar();
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  const tablas = lista.data ?? [];
  const tablasOrigen = origenes.data ?? [];
  const publicadas = tablas.filter((tabla) => tabla.publicada).length;
  const pendientes = tablas.length - publicadas;
  const datasetsOrigen = useMemo(
    () => [...new Set(tablasOrigen.map((origen) => origen.dataset))].sort(),
    [tablasOrigen],
  );
  const datasetsCatalogo = useMemo(
    () => [...new Set(tablas.map((tabla) => tabla.dataset))].sort(),
    [tablas],
  );
  const origenesFiltrados = useMemo(() => {
    const termino = busquedaOrigen.trim().toLowerCase();
    return tablasOrigen.filter(
      (origen) =>
        (datasetOrigen === "todos" || origen.dataset === datasetOrigen) &&
        (!termino ||
          origen.tabla.toLowerCase().includes(termino) ||
          origen.identificador.toLowerCase().includes(termino)),
    );
  }, [tablasOrigen, busquedaOrigen, datasetOrigen]);
  const limiteAlcanzado = seleccionadas.length >= MAX_TABLAS_SINCRONIZACION;
  const seleccionarVisibles = () => {
    setSeleccionadas((actuales) => {
      const nuevas = origenesFiltrados
        .map((origen) => origen.identificador)
        .filter((identificador) => !actuales.includes(identificador));
      const cupo = MAX_TABLAS_SINCRONIZACION - actuales.length;
      const elegidas = nuevas.slice(0, cupo);
      setAvisoSeleccionParcial(
        nuevas.length > cupo
          ? `Se seleccionaron ${elegidas.length} de ${nuevas.length} tablas visibles porque el máximo por sincronización es ${MAX_TABLAS_SINCRONIZACION}.`
          : null,
      );
      return [...actuales, ...elegidas];
    });
  };
  const alternarOrigen = (identificador: string, seleccionado: boolean) => {
    setSeleccionadas((actuales) => {
      if (!seleccionado)
        return actuales.filter((actual) => actual !== identificador);
      if (
        actuales.includes(identificador) ||
        actuales.length >= MAX_TABLAS_SINCRONIZACION
      )
        return actuales;
      return [...actuales, identificador];
    });
  };
  const filtradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return tablas.filter((tabla) => {
      const coincideEstado =
        estado === "todas" ||
        (estado === "publicadas" && tabla.publicada) ||
        (estado === "pendientes" && !tabla.publicada);
      const coincideDataset =
        datasetCatalogo === "todos" || tabla.dataset === datasetCatalogo;
      const coincideTexto =
        !termino ||
        tabla.alias.toLowerCase().includes(termino) ||
        tabla.identificador.toLowerCase().includes(termino);
      return coincideEstado && coincideDataset && coincideTexto;
    });
  }, [tablas, busqueda, estado, datasetCatalogo]);

  return (
    <PageLayout>
      <PageHeader
        title="Catálogo de datos"
        description="Sincroniza metadatos de BigQuery y decide qué tablas estarán disponibles para reportes. Ninguna tabla se publica automáticamente."
        actions={
          <Button
            className="gap-2"
            onClick={() => sincronizar.mutate(seleccionadas)}
            disabled={sincronizar.isPending || seleccionadas.length === 0}
          >
            <Icon name="cloud" size="sm" />
            {sincronizar.isPending
              ? "Consultando tablas…"
              : `Sincronizar seleccionadas (${seleccionadas.length})`}
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle>Tablas disponibles en BigQuery</CardTitle>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-500">
                Busca y selecciona únicamente las tablas que necesitas. Las
                columnas se consultan solo de las elegidas, con un máximo de 100
                por sincronización.
              </p>
            </div>
            {tablasOrigen.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={origenesFiltrados.length === 0 || limiteAlcanzado}
                  onClick={seleccionarVisibles}
                >
                  Seleccionar visibles
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={seleccionadas.length === 0}
                  onClick={() => setSeleccionadas([])}
                >
                  Limpiar selección
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {origenes.isLoading ? (
            <EstadoCarga compacto mensaje="Cargando nombres de tablas…" />
          ) : origenes.isError ? (
            <EstadoError
              mensaje={(origenes.error as Error).message}
              onReintentar={() => origenes.refetch()}
            />
          ) : tablasOrigen.length === 0 ? (
            <EstadoVacio
              compacto
              icono="db"
              titulo="No hay tablas disponibles en el dataset"
              descripcion="Revisa el dataset configurado y los permisos de la cuenta de servicio. Cuando BigQuery devuelva tablas, aparecerán aquí sin consultar sus filas."
            />
          ) : (
            <>
              <div className="mb-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem_auto] md:items-end">
                <Campo
                  etiqueta="Buscar tablas en BigQuery"
                  value={busquedaOrigen}
                  onChange={(evento) => setBusquedaOrigen(evento.target.value)}
                  placeholder="Buscar en BigQuery"
                  ayuda="Filtra por nombre de tabla o identificador completo."
                />
                <Selector
                  etiqueta="Dataset"
                  value={datasetOrigen}
                  onChange={(evento) => setDatasetOrigen(evento.target.value)}
                >
                  <option value="todos">Todos los datasets</option>
                  {datasetsOrigen.map((dataset) => (
                    <option key={dataset} value={dataset}>
                      {dataset}
                    </option>
                  ))}
                </Selector>
                <div className="rounded-xl border border-line-200 bg-app px-4 py-3 text-sm md:min-w-44">
                  <p className="font-semibold text-ink-900">
                    {seleccionadas.length} tabla
                    {seleccionadas.length === 1
                      ? " seleccionada"
                      : "s seleccionadas"}
                  </p>
                  <p className="mt-1 text-xs text-ink-500">
                    Máximo {MAX_TABLAS_SINCRONIZACION}
                  </p>
                </div>
              </div>

              {origenesFiltrados.length === 0 ? (
                <EstadoVacio
                  compacto
                  icono="search"
                  titulo="No encontramos tablas"
                  descripcion="Prueba otro término o limpia la búsqueda para ver todo el dataset."
                  accion={
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setBusquedaOrigen("")}
                    >
                      Limpiar búsqueda
                    </Button>
                  }
                />
              ) : (
                <div className="grid max-h-80 gap-2 overflow-y-auto rounded-xl border border-line-200 p-3 sm:grid-cols-2 xl:grid-cols-3">
                  {origenesFiltrados.map((origen) => {
                    const marcada = seleccionadas.includes(
                      origen.identificador,
                    );
                    const deshabilitada = !marcada && limiteAlcanzado;
                    return (
                      <label
                        key={origen.identificador}
                        className={`flex items-start gap-3 rounded-lg border px-3 py-3 transition ${deshabilitada ? "cursor-not-allowed border-line-200 bg-app opacity-55" : marcada ? "cursor-pointer border-brand-300 bg-brand-50" : "cursor-pointer border-transparent hover:border-line-200 hover:bg-app"}`}
                      >
                        <input
                          type="checkbox"
                          checked={marcada}
                          disabled={deshabilitada}
                          onChange={(evento) =>
                            alternarOrigen(
                              origen.identificador,
                              evento.target.checked,
                            )
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--color-brand-600)]"
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-ink-900">
                            {origen.tabla}
                          </span>
                          <span className="mt-1 block text-xs font-medium text-brand-700">
                            {origen.datasetNombre} · {origen.dataset}
                          </span>
                          <span className="mt-1 block break-all font-mono text-xs leading-5 text-ink-500">
                            {origen.identificador}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}

              {avisoSeleccionParcial && (
                <output className="mt-3 block text-sm font-medium text-amber-700">
                  {avisoSeleccionParcial}
                </output>
              )}
              {limiteAlcanzado && (
                <output className="mt-3 block text-sm font-medium text-amber-700">
                  Alcanzaste el máximo de {MAX_TABLAS_SINCRONIZACION} tablas.
                  Sincroniza esta selección antes de elegir otras.
                </output>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {lista.isLoading ? (
        <EstadoCarga mensaje="Cargando el catálogo…" />
      ) : lista.isError ? (
        <EstadoError
          mensaje={(lista.error as Error).message}
          onReintentar={() => lista.refetch()}
        />
      ) : tablas.length === 0 ? (
        <EstadoVacio
          icono="db"
          titulo="El catálogo todavía está vacío"
          descripcion="Conecta con Google Cloud para leer las tablas y columnas del dataset configurado. La sincronización solo importa metadatos; no consulta filas."
          accion={
            <Button
              className="gap-2"
              onClick={() => sincronizar.mutate(seleccionadas)}
              disabled={sincronizar.isPending || seleccionadas.length === 0}
            >
              <Icon name="cloud" size="sm" />
              {sincronizar.isPending
                ? "Sincronizando…"
                : "Sincronizar seleccionadas"}
            </Button>
          }
        />
      ) : (
        <>
          <section
            aria-label="Resumen del catálogo"
            className="grid gap-4 sm:grid-cols-3"
          >
            {[
              ["Tablas sincronizadas", tablas.length, "db"],
              ["Publicadas", publicadas, "check"],
              ["Pendientes de revisión", pendientes, "rows"],
            ].map(([etiqueta, valor, icono]) => (
              <Card key={String(etiqueta)}>
                <CardContent className="flex items-center gap-4">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700">
                    <Icon name={icono as "db" | "check" | "rows"} size="sm" />
                  </span>
                  <div>
                    <p className="text-sm text-ink-500">{etiqueta}</p>
                    <p className="mt-1 text-2xl font-semibold text-ink-900">
                      {valor}
                    </p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </section>

          <Card>
            <CardContent className="grid gap-4 md:grid-cols-[minmax(0,1fr)_14rem_14rem]">
              <Campo
                etiqueta="Buscar tabla"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Nombre visible o identificador técnico"
              />
              <Selector
                etiqueta="Dataset"
                value={datasetCatalogo}
                onChange={(evento) => setDatasetCatalogo(evento.target.value)}
              >
                <option value="todos">Todos los datasets</option>
                {datasetsCatalogo.map((dataset) => (
                  <option key={dataset} value={dataset}>
                    {dataset}
                  </option>
                ))}
              </Selector>
              <Selector
                etiqueta="Estado"
                value={estado}
                onChange={(evento) =>
                  setEstado(
                    evento.target.value as
                      | "todas"
                      | "publicadas"
                      | "pendientes",
                  )
                }
              >
                <option value="todas">Todas</option>
                <option value="publicadas">Publicadas</option>
                <option value="pendientes">Pendientes</option>
              </Selector>
            </CardContent>
          </Card>

          {filtradas.length === 0 ? (
            <EstadoVacio
              compacto
              icono="search"
              titulo="No encontramos coincidencias"
              descripcion="Prueba otro texto o cambia el filtro de estado."
              accion={
                <Button
                  variant="outline"
                  onClick={() => {
                    setBusqueda("");
                    setDatasetCatalogo("todos");
                    setEstado("todas");
                  }}
                >
                  Limpiar filtros
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4">
              {filtradas.map((tabla) => {
                const guardandoEsta =
                  publicar.isPending && publicar.variables?.id === tabla.id;
                return (
                  <Card key={tabla.id}>
                    <CardHeader>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle>{tabla.alias}</CardTitle>
                          <p className="mt-1 text-sm font-medium text-brand-700">
                            {tabla.proyectoId} · {tabla.dataset}
                          </p>
                          <p className="mt-1 break-all font-mono text-xs leading-5 text-ink-500">
                            {tabla.identificador}
                          </p>
                        </div>
                        <BadgeEstado
                          estado={tabla.publicada ? "publicada" : "pendiente"}
                        />
                      </div>
                    </CardHeader>
                    <CardContent>
                      <details className="rounded-xl border border-line-200 bg-app px-4 py-3">
                        <summary className="cursor-pointer text-sm font-semibold text-ink-800">
                          Ver {tabla.columnas.length} columna
                          {tabla.columnas.length === 1 ? "" : "s"}
                        </summary>
                        <div className="mt-3 flex max-h-48 flex-wrap gap-2 overflow-y-auto">
                          {tabla.columnas.map((columna) => (
                            <span
                              key={columna.nombre}
                              className="rounded-lg border border-obj-100 bg-surface px-2.5 py-1.5 font-mono text-xs text-obj-700"
                            >
                              {columna.nombre} · {columna.tipo}
                            </span>
                          ))}
                        </div>
                      </details>

                      <form
                        className="mt-5 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                        onSubmit={(evento) => {
                          evento.preventDefault();
                          const datos = new FormData(evento.currentTarget);
                          publicar.mutate({
                            id: tabla.id,
                            alias: String(datos.get("alias")),
                            campoFecha: String(datos.get("campoFecha")),
                          });
                        }}
                      >
                        <Campo
                          etiqueta="Nombre visible"
                          name="alias"
                          defaultValue={tabla.alias}
                          ayuda="Este nombre verá la persona que crea reportes."
                          required
                        />
                        <Selector
                          etiqueta="Columna de fecha"
                          name="campoFecha"
                          defaultValue={tabla.campoFecha ?? ""}
                          ayuda="Se utilizará para aplicar el rango de fechas."
                          required
                        >
                          <option value="" disabled>
                            Selecciona una columna…
                          </option>
                          {tabla.columnas.map((columna) => (
                            <option key={columna.nombre} value={columna.nombre}>
                              {columna.nombre} ({columna.tipo})
                            </option>
                          ))}
                        </Selector>
                        <div className="flex items-end">
                          <Button
                            className="w-full md:w-auto"
                            disabled={guardandoEsta}
                          >
                            {guardandoEsta
                              ? "Guardando…"
                              : tabla.publicada
                                ? "Actualizar publicación"
                                : "Publicar tabla"}
                          </Button>
                        </div>
                      </form>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}
    </PageLayout>
  );
}
