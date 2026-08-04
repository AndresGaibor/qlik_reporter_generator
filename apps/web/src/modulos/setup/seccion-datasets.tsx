import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo } from "@/compartido/componentes/formulario/campos";
import { BadgeEstado } from "@/compartido/componentes/ui/badge-estado";
import { Button } from "@/compartido/componentes/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/compartido/componentes/ui/card";
import { EstadoCarga } from "@/compartido/componentes/ui/estado-carga";
import type {
  ActualizarDatasetDatos,
  DatasetDatos,
} from "@reportes/contratos/configuracion";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  actualizarDatasetDatos,
  crearDatasetDatos,
  listarDatasetsDatos,
} from "./api";

export function ListaDatasets({
  datasets,
  guardando,
  onActualizar,
}: {
  datasets: DatasetDatos[];
  guardando: boolean;
  onActualizar: (id: string, entrada: ActualizarDatasetDatos) => void;
}) {
  if (datasets.length === 0)
    return (
      <p className="rounded-xl border border-dashed border-line-300 p-5 text-sm text-ink-500">
        Todavía no hay fuentes de datos registradas.
      </p>
    );

  return (
    <div className="overflow-x-auto rounded-xl border border-line-200">
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <thead className="bg-app text-xs uppercase tracking-wide text-ink-500">
          <tr>
            <th className="px-4 py-3 font-semibold">Fuente</th>
            <th className="px-4 py-3 font-semibold">Ubicación</th>
            <th className="px-4 py-3 font-semibold">Estado</th>
            <th className="px-4 py-3 text-right font-semibold">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line-200">
          {datasets.map((dataset) => (
            <tr key={dataset.id}>
              <td className="px-4 py-4">
                <p className="font-semibold text-ink-900">
                  {dataset.nombreVisible}
                </p>
                <p className="mt-1 font-mono text-xs text-ink-500">
                  {dataset.proyectoId} · {dataset.dataset}
                </p>
              </td>
              <td className="px-4 py-4 text-ink-700">
                {dataset.ubicacion ?? "Sin determinar"}
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-wrap gap-2">
                  <BadgeEstado
                    estado={dataset.activo ? "activo" : "inactivo"}
                    etiqueta={dataset.activo ? "Activo" : "Desactivado"}
                  />
                  {dataset.predeterminado && (
                    <BadgeEstado estado="publicada" etiqueta="Predeterminado" />
                  )}
                </div>
              </td>
              <td className="px-4 py-4 text-right">
                <div className="flex justify-end gap-2">
                  {!dataset.predeterminado && dataset.activo && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={guardando}
                      onClick={() =>
                        onActualizar(dataset.id, { predeterminado: true })
                      }
                    >
                      Usar por defecto
                    </Button>
                  )}
                  {!dataset.predeterminado && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={guardando}
                      onClick={() =>
                        onActualizar(dataset.id, { activo: !dataset.activo })
                      }
                    >
                      {dataset.activo ? "Desactivar" : "Activar"}
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function SeccionDatasets() {
  const avisos = useNotificaciones();
  const cliente = useQueryClient();
  const [mostrandoFormulario, setMostrandoFormulario] = useState(false);
  const [proyectoId, setProyectoId] = useState("");
  const [dataset, setDataset] = useState("");
  const [nombreVisible, setNombreVisible] = useState("");
  const consulta = useQuery({
    queryKey: ["datasets-datos"],
    queryFn: listarDatasetsDatos,
  });
  const refrescar = () =>
    cliente.invalidateQueries({ queryKey: ["datasets-datos"] });
  const crear = useMutation({
    mutationFn: crearDatasetDatos,
    onSuccess: async () => {
      avisos.mostrarExito("Fuente de datos añadida.");
      setProyectoId("");
      setDataset("");
      setNombreVisible("");
      setMostrandoFormulario(false);
      await refrescar();
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const actualizar = useMutation({
    mutationFn: ({
      id,
      entrada,
    }: { id: string; entrada: ActualizarDatasetDatos }) =>
      actualizarDatasetDatos(id, entrada),
    onSuccess: async () => {
      avisos.mostrarExito("Fuente de datos actualizada.");
      await Promise.all([
        refrescar(),
        cliente.invalidateQueries({ queryKey: ["catalogo-origenes"] }),
      ]);
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <CardTitle>Fuentes de datos</CardTitle>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-500">
              Habilita los datasets que podrán incorporarse al catálogo. Añadir
              uno no modifica ni elimina los anteriores.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => setMostrandoFormulario((actual) => !actual)}
          >
            {mostrandoFormulario ? "Cancelar" : "Añadir dataset"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {mostrandoFormulario && (
          <form
            className="mb-6 grid gap-4 rounded-xl border border-line-200 bg-app p-4 md:grid-cols-3"
            onSubmit={(evento) => {
              evento.preventDefault();
              crear.mutate({ proyectoId, dataset, nombreVisible });
            }}
          >
            <Campo
              etiqueta="Proyecto de Google Cloud"
              value={proyectoId}
              onChange={(evento) => setProyectoId(evento.target.value)}
              required
            />
            <Campo
              etiqueta="Dataset"
              value={dataset}
              onChange={(evento) => setDataset(evento.target.value)}
              required
            />
            <Campo
              etiqueta="Nombre visible"
              value={nombreVisible}
              onChange={(evento) => setNombreVisible(evento.target.value)}
              required
            />
            <div className="md:col-span-3 flex justify-end">
              <Button disabled={crear.isPending}>
                {crear.isPending ? "Validando acceso…" : "Validar y añadir"}
              </Button>
            </div>
          </form>
        )}
        {consulta.isLoading ? (
          <EstadoCarga compacto mensaje="Cargando fuentes de datos…" />
        ) : consulta.isError ? (
          <p className="text-sm text-red-700">
            {(consulta.error as Error).message}
          </p>
        ) : (
          <ListaDatasets
            datasets={consulta.data ?? []}
            guardando={actualizar.isPending}
            onActualizar={(id, entrada) => actualizar.mutate({ id, entrada })}
          />
        )}
      </CardContent>
    </Card>
  );
}
