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
import type { Granularidad } from "@reportes/contratos/universos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { listarCatalogoAdmin } from "../catalogo/api";
import { crearUniverso, listarUniversos } from "./api";
const granularidades: Granularidad[] = ["diaria", "semanal", "mensual"];
export function PaginaUniversos() {
  const [seleccion, setSeleccion] = useState<Record<Granularidad, string>>({
    diaria: "",
    semanal: "",
    mensual: "",
  });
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
      avisos.mostrarExito("Universo creado.");
      setSeleccion({ diaria: "", semanal: "", mensual: "" });
      await consultas.invalidateQueries({ queryKey: ["universos"] });
    },
    onError: (e: Error) => avisos.mostrarError(e.message),
  });
  if (lista.isLoading || catalogo.isLoading) return <EstadoCarga />;
  if (lista.isError || catalogo.isError)
    return (
      <EstadoError
        mensaje={((lista.error ?? catalogo.error) as Error).message}
      />
    );
  return (
    <PageLayout>
      <PageHeader
        title="Universos"
        description="Agrupa tablas equivalentes por granularidad y define columnas distintivas."
      />
      <Card>
        <CardHeader>
          <CardTitle>Nuevo universo</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-2"
            onSubmit={(evento) => {
              evento.preventDefault();
              const d = new FormData(evento.currentTarget);
              const tablas = granularidades.flatMap((granularidad, orden) =>
                seleccion[granularidad]
                  ? [{ tablaId: seleccion[granularidad], granularidad, orden }]
                  : [],
              );
              if (!tablas.length)
                return avisos.mostrarError("Selecciona al menos una tabla.");
              crear.mutate({
                nombre: String(d.get("nombre")),
                descripcion: String(d.get("descripcion") || "") || null,
                tablas,
                columnasDistintivas: String(d.get("columnas") || "")
                  .split(",")
                  .map((v) => v.trim())
                  .filter(Boolean),
              });
            }}
          >
            <Campo etiqueta="Nombre" name="nombre" required />
            <Campo
              etiqueta="Columnas distintivas"
              name="columnas"
              placeholder="cliente_id, sucursal"
              ayuda="Separadas por coma."
            />
            <AreaTexto etiqueta="Descripción" name="descripcion" />
            <div className="grid gap-3">
              {granularidades.map((granularidad) => (
                <Selector
                  key={granularidad}
                  etiqueta={`Tabla ${granularidad}`}
                  value={seleccion[granularidad]}
                  onChange={(e) =>
                    setSeleccion((actual) => ({
                      ...actual,
                      [granularidad]: e.target.value,
                    }))
                  }
                >
                  <option value="">No usar</option>
                  {catalogo.data
                    ?.filter((t) => t.publicada)
                    .map((tabla) => (
                      <option key={tabla.id} value={tabla.id}>
                        {tabla.alias}
                      </option>
                    ))}
                </Selector>
              ))}
            </div>
            <div className="md:col-span-2">
              <Button disabled={crear.isPending}>Crear universo</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        {lista.data?.map((universo) => (
          <Card key={universo.id}>
            <CardHeader>
              <CardTitle>{universo.nombre}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-ink-500">
                {universo.descripcion || "Sin descripción"}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </PageLayout>
  );
}
