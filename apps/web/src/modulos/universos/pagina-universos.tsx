import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { AreaTexto, Campo } from "@/compartido/componentes/formulario/campos";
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
import { Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { listarCatalogoAdmin } from "../catalogo/api";
import { crearUniverso, listarUniversos } from "./api";

export function PaginaUniversos() {
  const formularioRef = useRef<HTMLFormElement>(null);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const avisos = useNotificaciones();
  const consultas = useQueryClient();
  const lista = useQuery({ queryKey: ["universos"], queryFn: listarUniversos });
  const catalogo = useQuery({
    queryKey: ["catalogo-admin"],
    queryFn: listarCatalogoAdmin,
  });
  const crear = useMutation({
    mutationFn: crearUniverso,
    onSuccess: async () => {
      avisos.mostrarExito(
        "Universo creado. Ya puedes asignarlo a personas usuarias.",
      );
      setSeleccion([]);
      formularioRef.current?.reset();
      await consultas.invalidateQueries({ queryKey: ["universos"] });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  if (lista.isLoading || catalogo.isLoading)
    return <EstadoCarga mensaje="Cargando universos y tablas publicadas…" />;
  if (lista.isError || catalogo.isError)
    return (
      <EstadoError
        mensaje={((lista.error ?? catalogo.error) as Error).message}
        onReintentar={() => {
          lista.refetch();
          catalogo.refetch();
        }}
      />
    );

  const tablasPublicadas =
    catalogo.data?.filter((tabla) => tabla.publicada) ?? [];
  const universos = lista.data ?? [];
  const columnasCalculadas = useMemo(() => {
    const conjuntos = tablasPublicadas
      .filter((tabla) => seleccion.includes(tabla.id))
      .map((tabla) => new Set(tabla.columnas.map((columna) => columna.nombre)));
    const comunes =
      tablasPublicadas
        .find((tabla) => seleccion.includes(tabla.id))
        ?.columnas.map((columna) => columna.nombre)
        .filter((nombre) =>
          conjuntos.every((conjunto) => conjunto.has(nombre)),
        ) ?? [];
    const comunesSet = new Set(comunes);
    const distintivas = tablasPublicadas
      .filter((tabla) => seleccion.includes(tabla.id))
      .flatMap((tabla) =>
        tabla.columnas
          .map((columna) => columna.nombre)
          .filter((nombre) => !comunesSet.has(nombre)),
      );
    return { comunes, distintivas: [...new Set(distintivas)] };
  }, [tablasPublicadas, seleccion]);

  return (
    <PageLayout>
      <PageHeader
        title="Universos"
        description="Agrupa tablas equivalentes para que una misma definición de reporte pueda elegir detalle diario, semanal o mensual."
      />

      {tablasPublicadas.length === 0 ? (
        <EstadoVacio
          icono="grid"
          titulo="Primero publica una tabla"
          descripcion="Los universos solo pueden construirse con tablas revisadas y publicadas en el catálogo. Sin esa base no podemos garantizar columnas ni campo de fecha compatibles."
          accion={
            <Button asChild>
              <Link to="/catalogo">
                <Icon name="db" size="sm" />
                Ir al catálogo
              </Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                <Icon name="grid" size="sm" />
              </span>
              <div>
                <CardTitle>Crear universo</CardTitle>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Selecciona al menos un nivel. Puedes completar los demás
                  cuando existan tablas equivalentes.
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form
              ref={formularioRef}
              className="space-y-6"
              aria-busy={crear.isPending}
              onSubmit={(evento) => {
                evento.preventDefault();
                const datos = new FormData(evento.currentTarget);
                if (seleccion.length < 2) {
                  avisos.mostrarError(
                    "Selecciona al menos dos tablas para crear el universo.",
                  );
                  return;
                }
                crear.mutate({
                  nombre: String(datos.get("nombre")),
                  descripcion:
                    String(datos.get("descripcion") || "").trim() || null,
                  tablaIds: seleccion,
                });
              }}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <Campo
                  etiqueta="Nombre del universo"
                  name="nombre"
                  placeholder="ej. Ventas consolidadas"
                  ayuda="Usa un nombre que describa el mismo concepto en todos los niveles."
                  required
                />
                <div className="md:col-span-2">
                  <AreaTexto
                    etiqueta="Descripción"
                    name="descripcion"
                    placeholder="Explica cuándo conviene usar este universo."
                    ayuda="Esta descripción será visible para quienes creen reportes."
                    className="min-h-24"
                  />
                </div>
              </div>

              <fieldset>
                <legend className="text-sm font-semibold text-ink-900">
                  Tablas de la familia
                </legend>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Selecciona las tablas equivalentes. El sistema calculará el
                  orden y las columnas distintivas automáticamente.
                </p>
                <div className="mt-4 grid gap-2 md:grid-cols-2">
                  {tablasPublicadas.map((tabla) => {
                    const activa = seleccion.includes(tabla.id);
                    return (
                      <label
                        key={tabla.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition ${activa ? "border-brand-300 bg-brand-50/50" : "border-line-200 bg-app hover:border-line-300"}`}
                      >
                        <input
                          type="checkbox"
                          checked={activa}
                          onChange={() =>
                            setSeleccion((actual) =>
                              activa
                                ? actual.filter((id) => id !== tabla.id)
                                : [...actual, tabla.id],
                            )
                          }
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink-900">
                            {tabla.alias}
                          </span>
                          <span className="mt-1 block font-mono text-xs text-ink-500">
                            {tabla.identificador}
                          </span>
                          <span className="mt-2 block text-xs text-ink-500">
                            {tabla.columnas.length} columnas
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid gap-4 border-t border-line-200 pt-5 md:grid-cols-2">
                <div className="rounded-xl border border-line-200 bg-app p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                    Columnas comunes
                  </p>
                  <p className="mt-2 text-sm text-ink-700">
                    {columnasCalculadas.comunes.join(", ") ||
                      "Se calcularán al guardar"}
                  </p>
                </div>
                <div className="rounded-xl border border-line-200 bg-app p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                    Columnas distintivas detectadas
                  </p>
                  <p className="mt-2 text-sm text-ink-700">
                    {columnasCalculadas.distintivas.join(", ") ||
                      "Se calcularán al guardar"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink-500">
                  {seleccion.length < 2
                    ? "Selecciona al menos dos tablas."
                    : `${seleccion.length} tablas seleccionadas.`}
                </p>
                <Button disabled={crear.isPending || seleccion.length < 2}>
                  {crear.isPending ? "Creando universo…" : "Crear universo"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="universos-existentes">
        <div className="mb-4">
          <h2
            id="universos-existentes"
            className="text-lg font-semibold text-ink-900"
          >
            Universos existentes
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            Los universos activos pueden asignarse a personas usuarias.
          </p>
        </div>
        {universos.length === 0 ? (
          <EstadoVacio
            compacto
            icono="grid"
            titulo="Todavía no hay universos"
            descripcion={
              tablasPublicadas.length === 0
                ? "Publica una tabla para poder crear el primer universo."
                : "Completa el formulario superior para crear el primer universo."
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {universos.map((universo) => (
              <Card key={universo.id} className="h-full">
                <CardContent className="flex h-full flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-obj-50 text-obj-700">
                      <Icon name="grid" size="sm" />
                    </span>
                    <BadgeEstado
                      estado={universo.activo ? "activa" : "inactiva"}
                    />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold text-ink-900">
                    {universo.nombre}
                  </h3>
                  <p className="mt-2 flex-1 text-sm leading-6 text-ink-500">
                    {universo.descripcion ||
                      "Sin descripción. Añade contexto para facilitar su uso."}
                  </p>
                  <p className="mt-5 border-t border-line-200 pt-4 text-xs font-medium text-ink-500">
                    {universo.activo
                      ? "Disponible para asignar"
                      : "No disponible para nuevas asignaciones"}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </PageLayout>
  );
}
