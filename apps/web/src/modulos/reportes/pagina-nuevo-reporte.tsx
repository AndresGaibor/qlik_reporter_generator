import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import {
  AreaTexto,
  Campo,
  Selector,
} from "@/compartido/componentes/formulario/campos";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import type { GuardarReporteEntrada } from "@reportes/contratos/reportes";
import type { Granularidad } from "@reportes/contratos/universos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { listarCatalogoVisible } from "../catalogo/api";
import { listarUniversosVisibles } from "../universos/api";
import { crearReporte } from "./api";
import { resolverOrigenVisual } from "./resolver-origen";

export function PaginaNuevoReporte() {
  const [tipoOrigen, setTipoOrigen] = useState<"tabla" | "universo">("tabla");
  const [origenId, setOrigenId] = useState("");
  const [granularidad, setGranularidad] = useState<Granularidad>("diaria");
  const [columnas, setColumnas] = useState<string[]>([]);
  const navegar = useNavigate();
  const avisos = useNotificaciones();
  const consultas = useQueryClient();
  const catalogo = useQuery({
    queryKey: ["catalogo-visible"],
    queryFn: listarCatalogoVisible,
  });
  const universos = useQuery({
    queryKey: ["universos-visibles"],
    queryFn: listarUniversosVisibles,
  });
  const origen = resolverOrigenVisual({
    tipo: tipoOrigen,
    id: origenId,
    granularidad,
    tablas: catalogo.data ?? [],
    universos: universos.data ?? [],
  });
  const universoSeleccionado = universos.data?.find(
    (universo) => universo.id === origenId,
  );
  const granularidades = universoSeleccionado
    ? [
        ...new Set(
          universoSeleccionado.tablas.map((tabla) => tabla.granularidad),
        ),
      ]
    : [];

  const crear = useMutation({
    mutationFn: crearReporte,
    onSuccess: async ({ id }) => {
      await consultas.invalidateQueries({ queryKey: ["reportes"] });
      avisos.mostrarExito("Reporte guardado sin ejecutar BigQuery.");
      await navegar({ to: "/reportes/$id", params: { id } });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  if (catalogo.isLoading || universos.isLoading) return <EstadoCarga />;
  if (catalogo.isError || universos.isError) {
    const error = catalogo.error ?? universos.error;
    return <EstadoError mensaje={(error as Error).message} />;
  }

  const cambiarTipo = (tipo: "tabla" | "universo") => {
    setTipoOrigen(tipo);
    setOrigenId("");
    setGranularidad("diaria");
    setColumnas([]);
  };

  return (
    <PageLayout>
      <PageHeader
        title="Nuevo reporte"
        description="Elige únicamente tablas o universos autorizados. La definición no ejecuta BigQuery."
      />
      <form
        className="space-y-6"
        onSubmit={(evento) => {
          evento.preventDefault();
          if (!origenId || !origen || columnas.length === 0) {
            avisos.mostrarError(
              "Selecciona un origen válido y al menos una columna.",
            );
            return;
          }
          const datos = new FormData(evento.currentTarget);
          const entrada: GuardarReporteEntrada = {
            nombre: String(datos.get("nombre")),
            descripcion: String(datos.get("descripcion") || "") || null,
            origen:
              tipoOrigen === "tabla"
                ? { tipo: "tabla", tablaId: origenId }
                : {
                    tipo: "universo",
                    universoId: origenId,
                    granularidad,
                  },
            columnas,
            rango: {
              desde: String(datos.get("desde")),
              hasta: String(datos.get("hasta")),
            },
          };
          crear.mutate(entrada);
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Definición</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <Campo etiqueta="Nombre" name="nombre" required />
            <Selector
              etiqueta="Tipo de origen"
              value={tipoOrigen}
              onChange={(evento) =>
                cambiarTipo(evento.target.value as "tabla" | "universo")
              }
            >
              <option value="tabla">Tabla publicada</option>
              <option value="universo">Universo autorizado</option>
            </Selector>
            <Selector
              etiqueta={tipoOrigen === "tabla" ? "Tabla" : "Universo"}
              value={origenId}
              onChange={(evento) => {
                const id = evento.target.value;
                setOrigenId(id);
                setColumnas([]);
                if (tipoOrigen === "universo") {
                  const seleccionado = universos.data?.find(
                    (universo) => universo.id === id,
                  );
                  setGranularidad(
                    seleccionado?.tablas[0]?.granularidad ?? "diaria",
                  );
                }
              }}
              required
            >
              <option value="">Selecciona…</option>
              {(tipoOrigen === "tabla" ? catalogo.data : universos.data)?.map(
                (item) => (
                  <option key={item.id} value={item.id}>
                    {tipoOrigen === "tabla" && "alias" in item
                      ? item.alias
                      : "nombre" in item
                        ? item.nombre
                        : item.id}
                  </option>
                ),
              )}
            </Selector>
            {tipoOrigen === "universo" && origenId && (
              <Selector
                etiqueta="Granularidad"
                value={granularidad}
                onChange={(evento) => {
                  setGranularidad(evento.target.value as Granularidad);
                  setColumnas([]);
                }}
              >
                {granularidades.map((nivel) => (
                  <option key={nivel} value={nivel}>
                    {nivel}
                  </option>
                ))}
              </Selector>
            )}
            <AreaTexto etiqueta="Descripción" name="descripcion" />
            <div className="grid grid-cols-2 gap-4">
              <Campo etiqueta="Desde" name="desde" type="date" required />
              <Campo etiqueta="Hasta" name="hasta" type="date" required />
            </div>
          </CardContent>
        </Card>

        {origen && (
          <Card>
            <CardHeader>
              <CardTitle>Columnas de {origen.alias}</CardTitle>
              <p className="mt-1 text-sm text-ink-500">
                Campo de fecha: <code>{origen.campoFecha}</code>
              </p>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {origen.columnas.map((columna) => (
                  <label
                    key={columna}
                    className="flex items-center gap-2 rounded border border-line-200 p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={columnas.includes(columna)}
                      onChange={(evento) =>
                        setColumnas((actuales) =>
                          evento.target.checked
                            ? [...actuales, columna]
                            : actuales.filter((valor) => valor !== columna),
                        )
                      }
                      className="accent-[var(--color-brand-600)]"
                    />
                    <span className="font-mono">{columna}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
        <Button size="lg" disabled={crear.isPending || !origen}>
          {crear.isPending ? "Guardando…" : "Guardar definición"}
        </Button>
      </form>
    </PageLayout>
  );
}
