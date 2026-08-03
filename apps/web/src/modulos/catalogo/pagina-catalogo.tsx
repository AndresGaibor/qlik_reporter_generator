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
import { listarCatalogoAdmin, publicarTabla, sincronizarCatalogo } from "./api";

export function PaginaCatalogo() {
  const consultas = useQueryClient();
  const avisos = useNotificaciones();
  const [busqueda, setBusqueda] = useState("");
  const [estado, setEstado] = useState<"todas" | "publicadas" | "pendientes">(
    "todas",
  );
  const lista = useQuery({
    queryKey: ["catalogo-admin"],
    queryFn: listarCatalogoAdmin,
  });
  const refrescar = () =>
    consultas.invalidateQueries({ queryKey: ["catalogo-admin"] });
  const sincronizar = useMutation({
    mutationFn: sincronizarCatalogo,
    onSuccess: async (resultado) => {
      avisos.mostrarExito(
        `${resultado.tablas} tabla${resultado.tablas === 1 ? "" : "s"} sincronizada${resultado.tablas === 1 ? "" : "s"}.`,
      );
      await refrescar();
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
  const publicadas = tablas.filter((tabla) => tabla.publicada).length;
  const pendientes = tablas.length - publicadas;
  const filtradas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return tablas.filter((tabla) => {
      const coincideEstado =
        estado === "todas" ||
        (estado === "publicadas" && tabla.publicada) ||
        (estado === "pendientes" && !tabla.publicada);
      const coincideTexto =
        !termino ||
        tabla.alias.toLowerCase().includes(termino) ||
        tabla.identificador.toLowerCase().includes(termino);
      return coincideEstado && coincideTexto;
    });
  }, [tablas, busqueda, estado]);

  return (
    <PageLayout>
      <PageHeader
        title="Catálogo de datos"
        description="Sincroniza metadatos de BigQuery y decide qué tablas estarán disponibles para reportes. Ninguna tabla se publica automáticamente."
        actions={
          <Button
            className="gap-2"
            onClick={() => sincronizar.mutate()}
            disabled={sincronizar.isPending}
          >
            <Icon name="cloud" size="sm" />
            {sincronizar.isPending
              ? "Consultando BigQuery…"
              : "Sincronizar catálogo"}
          </Button>
        }
      />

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
              onClick={() => sincronizar.mutate()}
              disabled={sincronizar.isPending}
            >
              <Icon name="cloud" size="sm" />
              {sincronizar.isPending
                ? "Sincronizando…"
                : "Sincronizar catálogo"}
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
            <CardContent className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <Campo
                etiqueta="Buscar tabla"
                value={busqueda}
                onChange={(evento) => setBusqueda(evento.target.value)}
                placeholder="Nombre visible o identificador técnico"
              />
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
