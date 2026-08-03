import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo, Selector } from "@/compartido/componentes/formulario/campos";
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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listarCatalogoAdmin, publicarTabla, sincronizarCatalogo } from "./api";
export function PaginaCatalogo() {
  const consultas = useQueryClient();
  const avisos = useNotificaciones();
  const lista = useQuery({
    queryKey: ["catalogo-admin"],
    queryFn: listarCatalogoAdmin,
  });
  const refrescar = () =>
    consultas.invalidateQueries({ queryKey: ["catalogo-admin"] });
  const sincronizar = useMutation({
    mutationFn: sincronizarCatalogo,
    onSuccess: async (r) => {
      avisos.mostrarExito(`${r.tablas} tablas sincronizadas.`);
      await refrescar();
    },
    onError: (e: Error) => avisos.mostrarError(e.message),
  });
  const publicar = useMutation({
    mutationFn: ({
      id,
      alias,
      campoFecha,
    }: { id: string; alias: string; campoFecha: string }) =>
      publicarTabla(id, { alias, campoFecha }),
    onSuccess: async () => {
      avisos.mostrarExito("Tabla publicada.");
      await refrescar();
    },
    onError: (e: Error) => avisos.mostrarError(e.message),
  });
  return (
    <PageLayout>
      <PageHeader
        title="Catálogo BigQuery"
        description="Única lista permitida de tablas y columnas para construir reportes."
        actions={
          <Button
            onClick={() => sincronizar.mutate()}
            disabled={sincronizar.isPending}
          >
            {sincronizar.isPending ? "Sincronizando…" : "Sincronizar BigQuery"}
          </Button>
        }
      />
      {lista.isLoading ? (
        <EstadoCarga />
      ) : lista.isError ? (
        <EstadoError
          mensaje={(lista.error as Error).message}
          onReintentar={() => lista.refetch()}
        />
      ) : (
        <div className="grid gap-4">
          {lista.data?.map((tabla) => (
            <Card key={tabla.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{tabla.alias}</CardTitle>
                    <p className="mt-1 font-mono text-xs text-ink-500">
                      {tabla.identificador}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-semibold ${tabla.publicada ? "bg-brand-50 text-brand-700" : "bg-hover text-ink-500"}`}
                  >
                    {tabla.publicada ? "Publicada" : "Pendiente"}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-brand-700">
                    Ver {tabla.columnas.length} columnas
                  </summary>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {tabla.columnas.map((c) => (
                      <span
                        key={c.nombre}
                        className="rounded bg-obj-50 px-2 py-1 font-mono text-xs text-obj-600"
                      >
                        {c.nombre} · {c.tipo}
                      </span>
                    ))}
                  </div>
                </details>
                <form
                  className="mt-5 grid gap-3 md:grid-cols-[1fr_1fr_auto]"
                  onSubmit={(evento) => {
                    evento.preventDefault();
                    const d = new FormData(evento.currentTarget);
                    publicar.mutate({
                      id: tabla.id,
                      alias: String(d.get("alias")),
                      campoFecha: String(d.get("campoFecha")),
                    });
                  }}
                >
                  <Campo
                    etiqueta="Alias"
                    name="alias"
                    defaultValue={tabla.alias}
                    required
                  />
                  <Selector
                    etiqueta="Campo de fecha"
                    name="campoFecha"
                    defaultValue={tabla.campoFecha ?? ""}
                  >
                    <option value="" disabled>
                      Selecciona…
                    </option>
                    {tabla.columnas.map((c) => (
                      <option key={c.nombre} value={c.nombre}>
                        {c.nombre} ({c.tipo})
                      </option>
                    ))}
                  </Selector>
                  <div className="flex items-end">
                    <Button disabled={publicar.isPending}>
                      {tabla.publicada ? "Actualizar" : "Publicar"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageLayout>
  );
}
