import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import {
  AreaTexto,
  Campo,
  Selector,
} from "@/compartido/componentes/formulario/campos";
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
import type { Granularidad } from "@reportes/contratos/universos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { listarCatalogoAdmin } from "../catalogo/api";
import { crearUniverso, listarUniversos } from "./api";

const granularidades: Array<{
  id: Granularidad;
  etiqueta: string;
  descripcion: string;
}> = [
  {
    id: "diaria",
    etiqueta: "Detalle diario",
    descripcion: "Una fila o agregado por día.",
  },
  {
    id: "semanal",
    etiqueta: "Resumen semanal",
    descripcion: "Datos consolidados por semana.",
  },
  {
    id: "mensual",
    etiqueta: "Resumen mensual",
    descripcion: "Datos consolidados por mes.",
  },
];

const seleccionVacia: Record<Granularidad, string> = {
  diaria: "",
  semanal: "",
  mensual: "",
};

export function PaginaUniversos() {
  const formularioRef = useRef<HTMLFormElement>(null);
  const [seleccion, setSeleccion] =
    useState<Record<Granularidad, string>>(seleccionVacia);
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
      setSeleccion(seleccionVacia);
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
  const nivelesSeleccionados = granularidades.filter(
    ({ id }) => seleccion[id],
  ).length;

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
                const tablas = granularidades.flatMap(
                  ({ id: granularidad }, orden) =>
                    seleccion[granularidad]
                      ? [
                          {
                            tablaId: seleccion[granularidad],
                            granularidad,
                            orden,
                          },
                        ]
                      : [],
                );
                if (!tablas.length) {
                  avisos.mostrarError(
                    "Selecciona al menos una tabla para crear el universo.",
                  );
                  return;
                }
                crear.mutate({
                  nombre: String(datos.get("nombre")),
                  descripcion:
                    String(datos.get("descripcion") || "").trim() || null,
                  tablas,
                  columnasDistintivas: String(datos.get("columnas") || "")
                    .split(",")
                    .map((valor) => valor.trim())
                    .filter(Boolean),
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
                <Campo
                  etiqueta="Columnas distintivas"
                  name="columnas"
                  placeholder="cliente_id, sucursal"
                  ayuda="Opcional. Separa por comas las columnas que identifican cada registro."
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
                  Tablas por nivel de detalle
                </legend>
                <p className="mt-1 text-sm leading-6 text-ink-500">
                  Cada nivel debe representar el mismo conjunto de datos con una
                  agregación diferente.
                </p>
                <div className="mt-4 grid gap-4 lg:grid-cols-3">
                  {granularidades.map((nivel) => (
                    <div
                      key={nivel.id}
                      className={`rounded-xl border p-4 transition ${seleccion[nivel.id] ? "border-brand-300 bg-brand-50/50" : "border-line-200 bg-app"}`}
                    >
                      <div className="mb-3 flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold text-ink-900">
                            {nivel.etiqueta}
                          </h3>
                          <p className="mt-1 text-xs leading-5 text-ink-500">
                            {nivel.descripcion}
                          </p>
                        </div>
                        {seleccion[nivel.id] && (
                          <Icon
                            name="check"
                            size="sm"
                            className="shrink-0 text-brand-600"
                          />
                        )}
                      </div>
                      <Selector
                        etiqueta="Tabla"
                        value={seleccion[nivel.id]}
                        onChange={(evento) =>
                          setSeleccion((actual) => ({
                            ...actual,
                            [nivel.id]: evento.target.value,
                          }))
                        }
                      >
                        <option value="">No usar este nivel</option>
                        {tablasPublicadas.map((tabla) => (
                          <option key={tabla.id} value={tabla.id}>
                            {tabla.alias}
                          </option>
                        ))}
                      </Selector>
                    </div>
                  ))}
                </div>
              </fieldset>

              <div className="flex flex-col gap-3 border-t border-line-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-ink-500">
                  {nivelesSeleccionados === 0
                    ? "Selecciona al menos un nivel."
                    : `${nivelesSeleccionados} nivel${nivelesSeleccionados === 1 ? "" : "es"} seleccionado${nivelesSeleccionados === 1 ? "" : "s"}.`}
                </p>
                <Button
                  disabled={crear.isPending || nivelesSeleccionados === 0}
                >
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
