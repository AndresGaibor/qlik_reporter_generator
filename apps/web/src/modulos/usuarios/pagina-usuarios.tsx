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
import type { Rol } from "@reportes/contratos/autenticacion-local";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  asignarTablas,
  listarCatalogoAdmin,
  obtenerTablasAsignadas,
} from "../catalogo/api";
import {
  asignarUniversos,
  listarUniversos,
  obtenerUniversosAsignados,
} from "../universos/api";
import { crearUsuario, editarUsuario, listarUsuarios } from "./api";
import { type PermisosUsuario, alternarPermiso } from "./permisos-usuario";

const permisosVacios: PermisosUsuario = { tablaIds: [], universoIds: [] };

export function PaginaUsuarios() {
  const consultas = useQueryClient();
  const avisos = useNotificaciones();
  const [usuarioSeleccionadoId, setUsuarioSeleccionadoId] = useState("");
  const [permisos, setPermisos] = useState<PermisosUsuario>(permisosVacios);
  const lista = useQuery({ queryKey: ["usuarios"], queryFn: listarUsuarios });
  const catalogo = useQuery({
    queryKey: ["catalogo-admin"],
    queryFn: listarCatalogoAdmin,
  });
  const universos = useQuery({
    queryKey: ["universos"],
    queryFn: listarUniversos,
  });
  const tablasAsignadas = useQuery({
    queryKey: ["permisos-tablas", usuarioSeleccionadoId],
    queryFn: () => obtenerTablasAsignadas(usuarioSeleccionadoId),
    enabled: Boolean(usuarioSeleccionadoId),
  });
  const universosAsignados = useQuery({
    queryKey: ["permisos-universos", usuarioSeleccionadoId],
    queryFn: () => obtenerUniversosAsignados(usuarioSeleccionadoId),
    enabled: Boolean(usuarioSeleccionadoId),
  });

  useEffect(() => {
    if (!usuarioSeleccionadoId) {
      setPermisos(permisosVacios);
      return;
    }
    if (tablasAsignadas.data && universosAsignados.data) {
      setPermisos({
        tablaIds: tablasAsignadas.data.tablaIds,
        universoIds: universosAsignados.data.universoIds,
      });
    }
  }, [usuarioSeleccionadoId, tablasAsignadas.data, universosAsignados.data]);

  const refrescarUsuarios = () =>
    consultas.invalidateQueries({ queryKey: ["usuarios"] });
  const crear = useMutation({
    mutationFn: crearUsuario,
    onSuccess: async () => {
      avisos.mostrarExito("Usuario creado y correo de activación enviado.");
      await refrescarUsuarios();
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const cambiar = useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) =>
      editarUsuario(id, { activo }),
    onSuccess: refrescarUsuarios,
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const guardarPermisos = useMutation({
    mutationFn: async () => {
      if (!usuarioSeleccionadoId) throw new Error("Selecciona un usuario");
      await Promise.all([
        asignarTablas(usuarioSeleccionadoId, permisos.tablaIds),
        asignarUniversos(usuarioSeleccionadoId, permisos.universoIds),
      ]);
    },
    onSuccess: async () => {
      avisos.mostrarExito("Permisos actualizados.");
      await Promise.all([
        consultas.invalidateQueries({
          queryKey: ["permisos-tablas", usuarioSeleccionadoId],
        }),
        consultas.invalidateQueries({
          queryKey: ["permisos-universos", usuarioSeleccionadoId],
        }),
      ]);
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  const usuarioSeleccionado = lista.data?.find(
    (usuario) => usuario.id === usuarioSeleccionadoId,
  );
  const permisosCargando =
    tablasAsignadas.isLoading || universosAsignados.isLoading;
  const permisosError = tablasAsignadas.error ?? universosAsignados.error;
  const tablasPublicadas =
    catalogo.data?.filter((tabla) => tabla.publicada) ?? [];
  const universosActivos =
    universos.data?.filter((universo) => universo.activo) ?? [];

  return (
    <PageLayout>
      <PageHeader
        title="Usuarios"
        description="Administra roles, límites de costo y permisos normalizados de tablas y universos."
      />
      <Card>
        <CardHeader>
          <CardTitle>Crear usuario</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="grid gap-4 md:grid-cols-4"
            onSubmit={(evento) => {
              evento.preventDefault();
              const datos = new FormData(evento.currentTarget);
              crear.mutate({
                nombre: String(datos.get("nombre")),
                correo: String(datos.get("correo")),
                rol: String(datos.get("rol")) as Rol,
                limiteDolaresDiarios: datos.get("limite")
                  ? Number(datos.get("limite"))
                  : null,
              });
              evento.currentTarget.reset();
            }}
          >
            <Campo etiqueta="Nombre" name="nombre" required />
            <Campo etiqueta="Correo" name="correo" type="email" required />
            <Selector etiqueta="Rol" name="rol">
              <option value="usuario">Usuario</option>
              <option value="admin">Administrador</option>
            </Selector>
            <Campo
              etiqueta="Límite diario USD"
              name="limite"
              type="number"
              min="0"
              step="0.01"
            />
            <div className="md:col-span-4">
              <Button disabled={crear.isPending}>
                Crear y enviar activación
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {lista.isLoading ? (
        <EstadoCarga />
      ) : lista.isError ? (
        <EstadoError
          mensaje={(lista.error as Error).message}
          onReintentar={() => lista.refetch()}
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Personas con acceso</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line-200 text-ink-500">
                <tr>
                  <th className="p-3">Nombre</th>
                  <th className="p-3">Correo</th>
                  <th className="p-3">Rol</th>
                  <th className="p-3">Límite diario</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {lista.data?.map((usuario) => (
                  <tr
                    key={usuario.id}
                    className="border-b border-line-200 last:border-0"
                  >
                    <td className="p-3 font-medium">{usuario.nombre}</td>
                    <td className="p-3">{usuario.correo}</td>
                    <td className="p-3 capitalize">{usuario.rol}</td>
                    <td className="p-3">
                      {usuario.limiteDolaresDiarios === null
                        ? "Sin límite"
                        : `$${usuario.limiteDolaresDiarios.toFixed(2)}`}
                    </td>
                    <td className="p-3">
                      {usuario.activo ? "Activo" : "Desactivado"}
                    </td>
                    <td className="p-3">
                      <div className="flex justify-end gap-2">
                        {usuario.rol === "usuario" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setUsuarioSeleccionadoId(usuario.id);
                              setPermisos(permisosVacios);
                            }}
                          >
                            Permisos
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={cambiar.isPending}
                          onClick={() =>
                            cambiar.mutate({
                              id: usuario.id,
                              activo: !usuario.activo,
                            })
                          }
                        >
                          {usuario.activo ? "Desactivar" : "Activar"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {usuarioSeleccionado && (
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div>
                <CardTitle>Permisos de {usuarioSeleccionado.nombre}</CardTitle>
                <p className="mt-1 text-sm text-ink-500">
                  Los permisos directos se combinan con las tablas incluidas en
                  sus universos.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setUsuarioSeleccionadoId("")}
              >
                Cerrar
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {permisosCargando || catalogo.isLoading || universos.isLoading ? (
              <EstadoCarga compacto mensaje="Cargando permisos…" />
            ) : permisosError || catalogo.isError || universos.isError ? (
              <EstadoError
                mensaje={
                  (
                    (permisosError ??
                      catalogo.error ??
                      universos.error) as Error
                  ).message
                }
              />
            ) : (
              <div className="space-y-6">
                <section>
                  <h3 className="font-semibold text-ink-900">
                    Tablas publicadas
                  </h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {tablasPublicadas.map((tabla) => (
                      <label
                        key={tabla.id}
                        className="flex items-center gap-3 rounded border border-line-200 p-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={permisos.tablaIds.includes(tabla.id)}
                          onChange={(evento) =>
                            setPermisos((actuales) =>
                              alternarPermiso(
                                actuales,
                                "tabla",
                                tabla.id,
                                evento.target.checked,
                              ),
                            )
                          }
                          className="accent-[var(--color-brand-600)]"
                        />
                        <span>{tabla.alias}</span>
                      </label>
                    ))}
                    {tablasPublicadas.length === 0 && (
                      <p className="text-sm text-ink-500">
                        Publica tablas en el catálogo antes de asignarlas.
                      </p>
                    )}
                  </div>
                </section>
                <section>
                  <h3 className="font-semibold text-ink-900">Universos</h3>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {universosActivos.map((universo) => (
                      <label
                        key={universo.id}
                        className="flex items-center gap-3 rounded border border-line-200 p-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={permisos.universoIds.includes(universo.id)}
                          onChange={(evento) =>
                            setPermisos((actuales) =>
                              alternarPermiso(
                                actuales,
                                "universo",
                                universo.id,
                                evento.target.checked,
                              ),
                            )
                          }
                          className="accent-[var(--color-brand-600)]"
                        />
                        <span>{universo.nombre}</span>
                      </label>
                    ))}
                    {universosActivos.length === 0 && (
                      <p className="text-sm text-ink-500">
                        Crea un universo antes de asignarlo.
                      </p>
                    )}
                  </div>
                </section>
                <Button
                  disabled={guardarPermisos.isPending}
                  onClick={() => guardarPermisos.mutate()}
                >
                  {guardarPermisos.isPending
                    ? "Guardando…"
                    : "Guardar permisos"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </PageLayout>
  );
}
