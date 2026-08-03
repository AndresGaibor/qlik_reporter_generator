import { EstadoError } from "@/compartido/componentes/feedback/estado-error";
import { useNotificaciones } from "@/compartido/componentes/feedback/notificaciones";
import { Campo, Selector } from "@/compartido/componentes/formulario/campos";
import { Avatar, inicialesDe } from "@/compartido/componentes/ui/avatar";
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
import type { Rol } from "@reportes/contratos/autenticacion-local";
import type { UsuarioResumen } from "@reportes/contratos/usuarios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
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

function permisosIguales(a: PermisosUsuario, b: PermisosUsuario): boolean {
  return (
    [...a.tablaIds].sort().join("|") === [...b.tablaIds].sort().join("|") &&
    [...a.universoIds].sort().join("|") === [...b.universoIds].sort().join("|")
  );
}

function formatearLimite(valor: number | null): string {
  return valor === null
    ? "Sin límite individual"
    : new Intl.NumberFormat("es-EC", {
        style: "currency",
        currency: "USD",
      }).format(valor);
}

function AccionesUsuario({
  usuario,
  cambiando,
  onPermisos,
  onCambiarEstado,
}: {
  usuario: UsuarioResumen;
  cambiando: boolean;
  onPermisos: () => void;
  onCambiarEstado: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {usuario.rol === "usuario" && (
        <Button
          className="gap-2"
          size="sm"
          variant="outline"
          onClick={onPermisos}
        >
          <Icon name="gear" size="sm" />
          Permisos
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        disabled={cambiando}
        onClick={onCambiarEstado}
      >
        {cambiando ? "Guardando…" : usuario.activo ? "Desactivar" : "Activar"}
      </Button>
    </div>
  );
}

export function PaginaUsuarios() {
  const formularioRef = useRef<HTMLFormElement>(null);
  const consultas = useQueryClient();
  const avisos = useNotificaciones();
  const [usuarioSeleccionadoId, setUsuarioSeleccionadoId] = useState("");
  const [permisos, setPermisos] = useState<PermisosUsuario>(permisosVacios);
  const [permisosOriginales, setPermisosOriginales] =
    useState<PermisosUsuario>(permisosVacios);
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
      setPermisosOriginales(permisosVacios);
      return;
    }
    if (tablasAsignadas.data && universosAsignados.data) {
      const siguientes = {
        tablaIds: tablasAsignadas.data.tablaIds,
        universoIds: universosAsignados.data.universoIds,
      };
      setPermisos(siguientes);
      setPermisosOriginales(siguientes);
    }
  }, [usuarioSeleccionadoId, tablasAsignadas.data, universosAsignados.data]);

  const refrescarUsuarios = () =>
    consultas.invalidateQueries({ queryKey: ["usuarios"] });
  const crear = useMutation({
    mutationFn: crearUsuario,
    onSuccess: async () => {
      formularioRef.current?.reset();
      avisos.mostrarExito(
        "Cuenta creada. Enviamos un correo para establecer la contraseña.",
      );
      await refrescarUsuarios();
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });
  const cambiar = useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) =>
      editarUsuario(id, { activo }),
    onSuccess: async (usuario) => {
      avisos.mostrarExito(
        usuario.activo ? "Cuenta activada." : "Cuenta desactivada.",
      );
      await refrescarUsuarios();
    },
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
      setPermisosOriginales(permisos);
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

  const usuarios = lista.data ?? [];
  const usuarioSeleccionado = usuarios.find(
    (usuario) => usuario.id === usuarioSeleccionadoId,
  );
  const permisosCargando =
    tablasAsignadas.isLoading || universosAsignados.isLoading;
  const permisosError = tablasAsignadas.error ?? universosAsignados.error;
  const tablasPublicadas =
    catalogo.data?.filter((tabla) => tabla.publicada) ?? [];
  const universosActivos =
    universos.data?.filter((universo) => universo.activo) ?? [];
  const hayCambios = !permisosIguales(permisos, permisosOriginales);

  const seleccionarUsuario = (id: string) => {
    setUsuarioSeleccionadoId(id);
    setPermisos(permisosVacios);
    setPermisosOriginales(permisosVacios);
    requestAnimationFrame(() =>
      document.getElementById("panel-permisos")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      }),
    );
  };

  return (
    <PageLayout>
      <PageHeader
        title="Usuarios y permisos"
        description="Crea cuentas locales, controla su estado y limita qué fuentes puede utilizar cada persona."
      />

      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <Icon name="plus" size="sm" />
            </span>
            <div>
              <CardTitle>Crear usuario</CardTitle>
              <p className="mt-1 text-sm leading-6 text-ink-500">
                La persona recibirá un enlace de activación para crear su propia
                contraseña.
              </p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form
            ref={formularioRef}
            className="grid gap-5 md:grid-cols-2 xl:grid-cols-4"
            aria-busy={crear.isPending}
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
            }}
          >
            <Campo
              etiqueta="Nombre completo"
              name="nombre"
              placeholder="ej. María Andrade"
              ayuda="Se mostrará en la sesión y en el historial."
              required
            />
            <Campo
              etiqueta="Correo"
              name="correo"
              type="email"
              placeholder="nombre@empresa.com"
              ayuda="Será el identificador para iniciar sesión."
              required
            />
            <Selector
              etiqueta="Rol"
              name="rol"
              ayuda="El administrador gestiona catálogo, usuarios y límites."
            >
              <option value="usuario">Usuario de reportes</option>
              <option value="admin">Administrador</option>
            </Selector>
            <Campo
              etiqueta="Límite diario individual"
              name="limite"
              type="number"
              min="0"
              step="0.01"
              placeholder="Sin límite"
              ayuda="Opcional. Se aplica además de los límites globales."
            />
            <div className="md:col-span-2 xl:col-span-4">
              <Button className="gap-2" disabled={crear.isPending}>
                <Icon name="users" size="sm" />
                {crear.isPending
                  ? "Creando cuenta…"
                  : "Crear y enviar activación"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {lista.isLoading ? (
        <EstadoCarga mensaje="Cargando personas con acceso…" />
      ) : lista.isError ? (
        <EstadoError
          mensaje={(lista.error as Error).message}
          onReintentar={() => lista.refetch()}
        />
      ) : usuarios.length === 0 ? (
        <EstadoVacio
          icono="users"
          titulo="Todavía no hay personas con acceso"
          descripcion="Completa el formulario superior para crear la primera cuenta. Podrás asignar tablas y universos después de la activación."
        />
      ) : (
        <section aria-labelledby="personas-acceso">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2
                id="personas-acceso"
                className="text-lg font-semibold text-ink-900"
              >
                Personas con acceso
              </h2>
              <p className="mt-1 text-sm text-ink-500">
                {usuarios.length} cuenta{usuarios.length === 1 ? "" : "s"} en
                esta instalación.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:hidden">
            {usuarios.map((usuario) => {
              const cambiandoEsta =
                cambiar.isPending && cambiar.variables?.id === usuario.id;
              return (
                <Card key={usuario.id}>
                  <CardContent>
                    <div className="flex items-start gap-3">
                      <Avatar
                        iniciales={inicialesDe(usuario.nombre)}
                        tam="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-ink-900">
                          {usuario.nombre}
                        </p>
                        <p className="mt-0.5 truncate text-sm text-ink-500">
                          {usuario.correo}
                        </p>
                      </div>
                      <BadgeEstado
                        estado={usuario.activo ? "activo" : "desactivado"}
                      />
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-app p-4 text-sm">
                      <div>
                        <dt className="text-xs text-ink-500">Rol</dt>
                        <dd className="mt-1 font-semibold capitalize text-ink-800">
                          {usuario.rol}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-ink-500">Límite diario</dt>
                        <dd className="mt-1 font-semibold text-ink-800">
                          {formatearLimite(usuario.limiteDolaresDiarios)}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-4">
                      <AccionesUsuario
                        usuario={usuario}
                        cambiando={cambiandoEsta}
                        onPermisos={() => seleccionarUsuario(usuario.id)}
                        onCambiarEstado={() =>
                          cambiar.mutate({
                            id: usuario.id,
                            activo: !usuario.activo,
                          })
                        }
                      />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card className="hidden md:block">
            <CardContent className="overflow-x-auto p-0 sm:p-0">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-line-200 bg-app text-xs uppercase tracking-wide text-ink-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Persona</th>
                    <th className="px-5 py-3 font-semibold">Rol</th>
                    <th className="px-5 py-3 font-semibold">Límite diario</th>
                    <th className="px-5 py-3 font-semibold">Estado</th>
                    <th className="px-5 py-3 text-right font-semibold">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {usuarios.map((usuario) => {
                    const cambiandoEsta =
                      cambiar.isPending && cambiar.variables?.id === usuario.id;
                    return (
                      <tr
                        key={usuario.id}
                        className="border-b border-line-200 last:border-0 hover:bg-hover/50"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <Avatar
                              iniciales={inicialesDe(usuario.nombre)}
                              tam="sm"
                            />
                            <div>
                              <p className="font-semibold text-ink-900">
                                {usuario.nombre}
                              </p>
                              <p className="mt-0.5 text-xs text-ink-500">
                                {usuario.correo}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 capitalize">{usuario.rol}</td>
                        <td className="px-5 py-4">
                          {formatearLimite(usuario.limiteDolaresDiarios)}
                        </td>
                        <td className="px-5 py-4">
                          <BadgeEstado
                            estado={usuario.activo ? "activo" : "desactivado"}
                          />
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end">
                            <AccionesUsuario
                              usuario={usuario}
                              cambiando={cambiandoEsta}
                              onPermisos={() => seleccionarUsuario(usuario.id)}
                              onCambiarEstado={() =>
                                cambiar.mutate({
                                  id: usuario.id,
                                  activo: !usuario.activo,
                                })
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </section>
      )}

      {usuarioSeleccionado && (
        <div id="panel-permisos" className="scroll-mt-24">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Avatar
                    iniciales={inicialesDe(usuarioSeleccionado.nombre)}
                    tam="md"
                  />
                  <div>
                    <CardTitle>
                      Permisos de {usuarioSeleccionado.nombre}
                    </CardTitle>
                    <p className="mt-1 text-sm leading-6 text-ink-500">
                      Las tablas directas se combinan con las incluidas en sus
                      universos.
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Cerrar edición de permisos"
                  onClick={() => setUsuarioSeleccionadoId("")}
                >
                  <Icon name="x" size="sm" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {permisosCargando || catalogo.isLoading || universos.isLoading ? (
                <EstadoCarga compacto mensaje="Cargando permisos actuales…" />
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
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-ink-900">
                          Tablas publicadas
                        </h3>
                        <p className="mt-1 text-sm text-ink-500">
                          Acceso directo a fuentes individuales.
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-brand-700">
                        {permisos.tablaIds.length} seleccionada
                        {permisos.tablaIds.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {tablasPublicadas.length === 0 ? (
                      <EstadoVacio
                        compacto
                        icono="db"
                        titulo="No hay tablas publicadas"
                        descripcion="Publica tablas en el catálogo antes de asignarlas."
                      />
                    ) : (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {tablasPublicadas.map((tabla) => {
                          const marcada = permisos.tablaIds.includes(tabla.id);
                          return (
                            <label
                              key={tabla.id}
                              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${marcada ? "border-brand-300 bg-brand-50 text-brand-800" : "border-line-200 hover:bg-hover"}`}
                            >
                              <input
                                type="checkbox"
                                checked={marcada}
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
                                className="h-4 w-4 accent-[var(--color-brand-600)]"
                              />
                              <span>{tabla.alias}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <section>
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-ink-900">
                          Universos
                        </h3>
                        <p className="mt-1 text-sm text-ink-500">
                          Acceso a varias granularidades relacionadas.
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-brand-700">
                        {permisos.universoIds.length} seleccionado
                        {permisos.universoIds.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {universosActivos.length === 0 ? (
                      <EstadoVacio
                        compacto
                        icono="grid"
                        titulo="No hay universos activos"
                        descripcion="Crea un universo antes de asignarlo."
                      />
                    ) : (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {universosActivos.map((universo) => {
                          const marcado = permisos.universoIds.includes(
                            universo.id,
                          );
                          return (
                            <label
                              key={universo.id}
                              className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${marcado ? "border-brand-300 bg-brand-50 text-brand-800" : "border-line-200 hover:bg-hover"}`}
                            >
                              <input
                                type="checkbox"
                                checked={marcado}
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
                                className="h-4 w-4 accent-[var(--color-brand-600)]"
                              />
                              <span>{universo.nombre}</span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  <div className="flex flex-col gap-3 border-t border-line-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-ink-500">
                      {hayCambios
                        ? "Hay cambios pendientes de guardar."
                        : "Los permisos están actualizados."}
                    </p>
                    <Button
                      disabled={guardarPermisos.isPending || !hayCambios}
                      onClick={() => guardarPermisos.mutate()}
                    >
                      {guardarPermisos.isPending
                        ? "Guardando permisos…"
                        : "Guardar permisos"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </PageLayout>
  );
}
