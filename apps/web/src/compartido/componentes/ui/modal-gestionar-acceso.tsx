import { ErrorClienteApi } from "@/compartido/api/cliente";
import type { UsuarioCompartible } from "@qlik/contratos/descargas";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Building2,
  FileArchive,
  FileText,
  Lock,
  Search,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Avatar, inicialesDe } from "./avatar";
import { Button } from "./button";
import { ConfirmDialog } from "./confirm-dialog";

export interface PermisosRecurso {
  todaOrganizacion: boolean;
  usuarios: string[];
}

export interface RecursoGestionAcceso {
  tipo: "reporte" | "descarga";
  id: string;
  nombre: string;
  detalle?: string;
  propietarioId?: string | null;
  propietarioNombre?: string | null;
  propietarioCorreo?: string | null;
}

export interface ContextoGestionAcceso {
  tenantId?: string;
  organizacionId?: string;
  usuarioId?: string;
  modoUsuarioFinal: boolean;
  tenantNombre?: string | null;
  tenantHost?: string | null;
}

interface Props {
  abierto: boolean;
  titulo?: string;
  recurso: RecursoGestionAcceso;
  contexto: ContextoGestionAcceso;
  queryKeyPermisos: readonly unknown[];
  queryKeyUsuarios: readonly unknown[];
  consultarPermisos: () => Promise<PermisosRecurso>;
  consultarUsuarios: () => Promise<UsuarioCompartible[]>;
  guardarPermisos: (entrada: PermisosRecurso) => Promise<unknown>;
  invalidarConsultas: () => Promise<unknown> | unknown;
  onCerrar: () => void;
  onGuardado: (aviso?: string) => void;
}

type Confirmacion = "organizacion" | "revocacion" | "descartar" | null;

const TEXTO_ALCANCE: Record<RecursoGestionAcceso["tipo"], string> = {
  reporte: "No incluye los archivos de las ejecuciones.",
  descarga:
    "Solo se comparten los resultados de esta ejecución. No incluye el reporte original ni otras ejecuciones.",
};

function normalizarSnapshot(permisos: PermisosRecurso): PermisosRecurso {
  return {
    todaOrganizacion: permisos.todaOrganizacion,
    usuarios: [...new Set(permisos.usuarios)].sort(),
  };
}

function permisosIguales(a: PermisosRecurso, b: PermisosRecurso): boolean {
  return (
    a.todaOrganizacion === b.todaOrganizacion &&
    a.usuarios.join("\u0000") === b.usuarios.join("\u0000")
  );
}

function normalizarTexto(texto: string): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
}

function mensajeErrorGuardado(error: unknown): string {
  if (error instanceof ErrorClienteApi) {
    if (error.estado === 401) {
      return "Tu sesión expiró. Inicia sesión nuevamente para guardar los cambios.";
    }
    if (error.estado === 403) {
      return "No tienes permiso para modificar el acceso.";
    }
    if (error.estado === 404) {
      return "El recurso ya no está disponible.";
    }
  }
  return "No se pudieron guardar los cambios. Tus cambios siguen pendientes.";
}

export function ModalGestionarAcceso({
  abierto,
  titulo,
  recurso,
  contexto,
  queryKeyPermisos,
  queryKeyUsuarios,
  consultarPermisos,
  consultarUsuarios,
  guardarPermisos,
  invalidarConsultas,
  onCerrar,
  onGuardado,
}: Props) {
  const tituloId = useId();
  const descripcionId = useId();
  const listboxId = useId();
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const busquedaRef = useRef<HTMLInputElement>(null);
  const focoAplicadoRef = useRef(false);
  const enviandoRef = useRef(false);
  const solicitarCierreRef = useRef<() => void>(() => {});
  const confirmacionRef = useRef<Confirmacion>(null);
  const guardandoRef = useRef(false);
  const onCerrarRef = useRef(onCerrar);
  onCerrarRef.current = onCerrar;

  const [inicial, setInicial] = useState<PermisosRecurso | null>(null);
  const [borrador, setBorrador] = useState<PermisosRecurso | null>(null);
  const [cambioExterno, setCambioExterno] = useState(false);
  const [confirmacion, setConfirmacion] = useState<Confirmacion>(null);
  const [errorGuardado, setErrorGuardado] = useState<string>();
  const [bloqueoPermisos, setBloqueoPermisos] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [listaAbierta, setListaAbierta] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(0);

  const claveContexto = [
    recurso.tipo,
    recurso.id,
    contexto.tenantId,
    contexto.organizacionId,
    contexto.usuarioId,
    contexto.modoUsuarioFinal,
  ].join("|");

  const permisos = useQuery({
    queryKey: queryKeyPermisos,
    queryFn: consultarPermisos,
    enabled: abierto && Boolean(contexto.tenantId) && Boolean(recurso.id),
    retry: false,
  });
  const usuarios = useQuery({
    queryKey: queryKeyUsuarios,
    queryFn: consultarUsuarios,
    enabled:
      abierto && Boolean(contexto.tenantId) && Boolean(contexto.organizacionId),
    retry: false,
  });

  const mutacion = useMutation({
    mutationFn: (entrada: PermisosRecurso) => guardarPermisos(entrada),
    onSuccess: async () => {
      setConfirmacion(null);
      let aviso: string | undefined;
      try {
        await invalidarConsultas();
      } catch {
        aviso = "Acceso guardado. No se pudo actualizar la lista.";
      }
      onGuardado(aviso);
    },
    onError: (error) => {
      setErrorGuardado(mensajeErrorGuardado(error));
      if (
        error instanceof ErrorClienteApi &&
        (error.estado === 403 || error.estado === 404)
      ) {
        setBloqueoPermisos(true);
      }
    },
    onSettled: () => {
      enviandoRef.current = false;
    },
  });

  // Reinicia el formulario al abrir, cerrar o cambiar de contexto o recurso.
  // biome-ignore lint/correctness/useExhaustiveDependencies: la clave resume todo el contexto.
  useEffect(() => {
    setInicial(null);
    setBorrador(null);
    setCambioExterno(false);
    setConfirmacion(null);
    setErrorGuardado(undefined);
    setBloqueoPermisos(false);
    setBusqueda("");
    setListaAbierta(false);
    setIndiceActivo(0);
    focoAplicadoRef.current = false;
    enviandoRef.current = false;
    mutacion.reset();
  }, [abierto, claveContexto]);

  // El borrador solo nace de una consulta exitosa de permisos.
  useEffect(() => {
    if (!abierto || !permisos.isSuccess || !permisos.data || borrador) return;
    const snapshot = normalizarSnapshot(permisos.data);
    setInicial(snapshot);
    setBorrador(snapshot);
  }, [abierto, permisos.isSuccess, permisos.data, borrador]);

  // Detecta cambios externos sin pisar el borrador.
  useEffect(() => {
    if (!abierto || !inicial || !borrador || !permisos.data) return;
    if (!permisosIguales(normalizarSnapshot(permisos.data), inicial)) {
      setCambioExterno(true);
    }
  }, [abierto, inicial, borrador, permisos.data]);

  // Foco inicial una vez disponibles los permisos.
  useEffect(() => {
    if (!abierto || focoAplicadoRef.current || permisos.isLoading) return;
    const temporizador = window.setTimeout(() => {
      const objetivo =
        busquedaRef.current ??
        dialogoRef.current?.querySelector<HTMLElement>(
          'input[type="radio"], button',
        ) ??
        cerrarRef.current;
      objetivo?.focus();
      focoAplicadoRef.current = true;
    }, 0);
    return () => window.clearTimeout(temporizador);
  }, [abierto, permisos.isLoading]);

  // Escape, trampa de foco y restauración al cerrar.
  useEffect(() => {
    if (!abierto) return;
    const focoPrevio = document.activeElement as HTMLElement | null;
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        if (confirmacionRef.current || guardandoRef.current) return;
        evento.preventDefault();
        solicitarCierreRef.current();
        return;
      }
      if (evento.key !== "Tab" || !dialogoRef.current) return;
      const focos = dialogoRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focos.length) return;
      const primero = focos[0];
      const ultimo = focos[focos.length - 1];
      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    };
    document.addEventListener("keydown", alPresionar);
    return () => {
      document.removeEventListener("keydown", alPresionar);
      focoPrevio?.focus();
    };
  }, [abierto]);

  const habilitado =
    Boolean(permisos.isSuccess) &&
    Boolean(borrador) &&
    Boolean(inicial) &&
    !permisos.isError &&
    !cambioExterno &&
    Boolean(contexto.tenantId) &&
    Boolean(contexto.organizacionId);

  const hayCambios = Boolean(
    borrador && inicial && !permisosIguales(borrador, inicial),
  );

  const guardando = mutacion.isPending;
  guardandoRef.current = guardando;
  confirmacionRef.current = confirmacion;

  function solicitarCierre() {
    if (guardando) return;
    if (hayCambios) {
      setConfirmacion("descartar");
      return;
    }
    onCerrarRef.current();
  }
  solicitarCierreRef.current = solicitarCierre;

  const usuariosDisponibles = useMemo(() => {
    const excluidos = new Set(borrador?.usuarios ?? []);
    if (recurso.propietarioId) excluidos.add(recurso.propietarioId);
    return (usuarios.data ?? []).filter(
      (usuario) => !excluidos.has(usuario.id),
    );
  }, [usuarios.data, borrador?.usuarios, recurso.propietarioId]);

  const busquedaNormalizada = normalizarTexto(busqueda.trim());
  const coincidencias = useMemo(() => {
    if (!busquedaNormalizada) return usuariosDisponibles;
    return usuariosDisponibles.filter(
      (usuario) =>
        normalizarTexto(usuario.nombre).includes(busquedaNormalizada) ||
        normalizarTexto(usuario.correo ?? "").includes(busquedaNormalizada),
    );
  }, [usuariosDisponibles, busquedaNormalizada]);
  const resultados = coincidencias.slice(0, 8);
  const hayMasCoincidencias = coincidencias.length > 8;

  if (!abierto) return null;

  const todaOrganizacion = borrador?.todaOrganizacion ?? false;
  const seleccionados = borrador?.usuarios ?? [];
  const accesosIndividuales = inicial?.usuarios.length ?? 0;
  const sustitucionIndividuales =
    accesosIndividuales === 1
      ? "Se sustituirá 1 acceso individual actual."
      : accesosIndividuales > 1
        ? `Se sustituirán ${accesosIndividuales} accesos individuales actuales.`
        : "";
  const cambioAOrganizacion =
    Boolean(borrador?.todaOrganizacion) &&
    Boolean(inicial && !inicial.todaOrganizacion);
  const revocaTodo =
    Boolean(borrador) &&
    !borrador?.todaOrganizacion &&
    (borrador?.usuarios.length ?? 0) === 0 &&
    Boolean(
      inicial && (inicial.todaOrganizacion || inicial.usuarios.length > 0),
    );
  const puedeGuardar =
    habilitado && hayCambios && !guardando && !bloqueoPermisos;

  const aplicaCambio = (siguiente: PermisosRecurso) => {
    setBorrador(normalizarSnapshot(siguiente));
    setErrorGuardado(undefined);
    if (siguiente.todaOrganizacion) {
      setBusqueda("");
      setListaAbierta(false);
    }
  };

  const seleccionarUsuario = (usuario: UsuarioCompartible) => {
    if (!borrador || guardando) return;
    aplicaCambio({
      todaOrganizacion: false,
      usuarios: [...borrador.usuarios, usuario.id],
    });
    setBusqueda("");
    setListaAbierta(false);
    busquedaRef.current?.focus();
  };

  const retirarUsuario = (id: string) => {
    if (!borrador || guardando) return;
    aplicaCambio({
      todaOrganizacion: borrador.todaOrganizacion,
      usuarios: borrador.usuarios.filter((usuarioId) => usuarioId !== id),
    });
  };

  const guardar = () => {
    if (!borrador || !puedeGuardar || enviandoRef.current) return;
    enviandoRef.current = true;
    setErrorGuardado(undefined);
    mutacion.mutate({
      todaOrganizacion: borrador.todaOrganizacion,
      usuarios: borrador.todaOrganizacion
        ? []
        : [...new Set(borrador.usuarios)].sort(),
    });
  };

  const intentarGuardar = () => {
    if (!puedeGuardar) return;
    if (cambioAOrganizacion) {
      setConfirmacion("organizacion");
      return;
    }
    if (revocaTodo) {
      setConfirmacion("revocacion");
      return;
    }
    guardar();
  };

  const revisarPermisos = () => {
    if (!permisos.data) return;
    const snapshot = normalizarSnapshot(permisos.data);
    setInicial(snapshot);
    setBorrador(snapshot);
    setCambioExterno(false);
    setErrorGuardado(undefined);
    setBloqueoPermisos(false);
  };

  const IconoRecurso = recurso.tipo === "reporte" ? FileText : FileArchive;
  const propietarioUsuario = recurso.propietarioId
    ? usuarios.data?.find((usuario) => usuario.id === recurso.propietarioId)
    : undefined;
  const nombrePropietario =
    propietarioUsuario?.nombre ?? recurso.propietarioNombre?.trim();
  const correoPropietario =
    propietarioUsuario?.correo ?? recurso.propietarioCorreo?.trim();
  const propietarioVisible =
    recurso.tipo === "reporte"
      ? Boolean(nombrePropietario)
      : Boolean(nombrePropietario || correoPropietario);
  const propietarioEsUsuarioActual =
    Boolean(recurso.propietarioId) &&
    recurso.propietarioId === contexto.usuarioId;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-900/40 p-4"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !guardando) {
          solicitarCierre();
        }
      }}
    >
      <dialog
        open
        ref={dialogoRef}
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        aria-busy={guardando || permisos.isLoading}
        className="relative m-0 flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden rounded-xl border border-line-200 bg-surface shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <IconoRecurso
                className="h-5 w-5 shrink-0 text-brand-700"
                aria-hidden="true"
              />
              <h2 id={tituloId} className="text-lg font-semibold text-ink-900">
                {titulo ?? "Compartir"}
              </h2>
            </div>
            <p className="mt-1 break-words text-sm font-semibold text-ink-900">
              {recurso.nombre}
            </p>
            {recurso.detalle && (
              <p className="mt-0.5 break-words text-[13px] text-ink-500">
                {recurso.detalle}
              </p>
            )}
            <p id={descripcionId} className="mt-1 text-[13px] text-ink-500">
              {TEXTO_ALCANCE[recurso.tipo]}
            </p>
          </div>
          <button
            ref={cerrarRef}
            type="button"
            onClick={solicitarCierre}
            disabled={guardando}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-ink-500 hover:bg-hover hover:text-ink-800 disabled:pointer-events-none disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {permisos.isLoading ? (
            <div className="space-y-3" aria-busy="true">
              <output className="block text-[13px] text-ink-500">
                Consultando permisos actuales…
              </output>
              <div className="h-11 animate-pulse rounded-md bg-app" />
              <div className="h-24 animate-pulse rounded-lg bg-app" />
            </div>
          ) : permisos.isError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-4"
            >
              <p className="text-sm font-semibold text-red-800">
                No se pudo consultar quién tiene acceso
              </p>
              <button
                type="button"
                className="mt-2 text-sm font-semibold underline"
                onClick={() => void permisos.refetch()}
              >
                Reintentar
              </button>
            </div>
          ) : (
            <>
              {cambioExterno && (
                <div
                  role="alert"
                  className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900"
                >
                  <p className="font-semibold">
                    El acceso cambió mientras editabas.
                  </p>
                  <button
                    type="button"
                    className="mt-2 text-sm font-semibold underline"
                    onClick={revisarPermisos}
                  >
                    Revisar acceso
                  </button>
                </div>
              )}

              <fieldset className="mt-4">
                <legend className="text-sm font-medium text-ink-800">
                  Acceso general
                </legend>
                <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-800">
                    <input
                      type="radio"
                      name="acceso-general"
                      className="h-4 w-4 accent-brand-600"
                      checked={!todaOrganizacion}
                      disabled={!habilitado || guardando}
                      onChange={() =>
                        aplicaCambio({
                          todaOrganizacion: false,
                          usuarios: [],
                        })
                      }
                    />
                    <Lock
                      className="h-4 w-4 shrink-0 text-ink-500"
                      aria-hidden="true"
                    />
                    <span>Personas seleccionadas</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-800">
                    <input
                      type="radio"
                      name="acceso-general"
                      className="h-4 w-4 accent-brand-600"
                      checked={todaOrganizacion}
                      disabled={!habilitado || guardando}
                      onChange={() =>
                        aplicaCambio({
                          todaOrganizacion: true,
                          usuarios: [],
                        })
                      }
                    />
                    <Building2
                      className="h-4 w-4 shrink-0 text-ink-500"
                      aria-hidden="true"
                    />
                    <span>Toda la organización</span>
                  </label>
                </div>
              </fieldset>

              {todaOrganizacion ? (
                <>
                  {sustitucionIndividuales && (
                    <p className="mt-3 rounded-md border border-line-200 bg-app/30 px-3 py-2 text-[13px] text-ink-600">
                      Al guardar,{" "}
                      {sustitucionIndividuales.charAt(0).toLowerCase()}
                      {sustitucionIndividuales.slice(1)}
                    </p>
                  )}
                  {propietarioVisible && (
                    <div className="mt-3 flex min-h-[48px] items-center gap-3 rounded-lg border border-line-200 bg-app/20 px-3 py-2">
                      <Avatar
                        iniciales={inicialesDe(
                          nombrePropietario || correoPropietario || "P",
                        )}
                        tam="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-sm font-medium text-ink-800">
                          {nombrePropietario || "Propietario"}
                          {propietarioEsUsuarioActual && (
                            <span className="ml-1 text-[13px] font-normal text-ink-500">
                              (tú)
                            </span>
                          )}
                        </p>
                        {correoPropietario && (
                          <p className="break-all text-[13px] text-ink-400">
                            {correoPropietario}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full bg-app px-2 py-0.5 text-[11px] font-semibold text-ink-500">
                        Propietario
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="mt-4">
                    <label
                      htmlFor={`${listboxId}-buscador`}
                      className="text-sm font-medium text-ink-800"
                    >
                      Añadir personas
                    </label>
                    <div className="relative mt-1.5">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400"
                        aria-hidden="true"
                      />
                      <input
                        ref={busquedaRef}
                        id={`${listboxId}-buscador`}
                        type="text"
                        role="combobox"
                        aria-expanded={listaAbierta}
                        aria-controls={listboxId}
                        aria-autocomplete="list"
                        aria-activedescendant={
                          listaAbierta && resultados[indiceActivo]
                            ? `${listboxId}-opcion-${indiceActivo}`
                            : undefined
                        }
                        value={busqueda}
                        disabled={
                          !habilitado || guardando || usuarios.isLoading
                        }
                        placeholder="Buscar por nombre o correo"
                        onFocus={() => {
                          if (!usuarios.isError && resultados.length > 0) {
                            setListaAbierta(true);
                          }
                        }}
                        onBlur={() => setListaAbierta(false)}
                        onChange={(evento) => {
                          setBusqueda(evento.target.value);
                          setIndiceActivo(0);
                          setListaAbierta(true);
                        }}
                        onKeyDown={(evento) => {
                          if (evento.key === "Escape" && listaAbierta) {
                            evento.preventDefault();
                            evento.stopPropagation();
                            setListaAbierta(false);
                            return;
                          }
                          if (!resultados.length) return;
                          if (evento.key === "ArrowDown") {
                            evento.preventDefault();
                            setListaAbierta(true);
                            setIndiceActivo(
                              (indiceActivo + 1) % resultados.length,
                            );
                          } else if (evento.key === "ArrowUp") {
                            evento.preventDefault();
                            setListaAbierta(true);
                            setIndiceActivo(
                              (indiceActivo - 1 + resultados.length) %
                                resultados.length,
                            );
                          } else if (evento.key === "Enter" && listaAbierta) {
                            evento.preventDefault();
                            const usuario = resultados[indiceActivo];
                            if (usuario) seleccionarUsuario(usuario);
                          }
                        }}
                        className="h-10 w-full rounded-md border border-line-200 bg-surface pl-9 pr-3 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:opacity-60"
                      />
                      {listaAbierta && !usuarios.isError && (
                        <div
                          id={listboxId}
                          role="listbox"
                          tabIndex={-1}
                          aria-label="Usuarios disponibles"
                          className="absolute inset-x-0 top-full z-20 mt-1 max-h-40 overflow-y-auto rounded-lg border border-line-200 bg-surface p-1 shadow-panel"
                        >
                          {hayMasCoincidencias && (
                            <p className="border-b border-line-200 px-3 py-2 text-[12px] text-ink-500">
                              Mostrando las primeras 8 coincidencias. Escribe un
                              nombre o correo más específico.
                            </p>
                          )}
                          {usuarios.isLoading ? (
                            <p className="px-3 py-2 text-[13px] text-ink-500">
                              Cargando accesos…
                            </p>
                          ) : resultados.length === 0 ? (
                            <p className="px-3 py-2 text-[13px] text-ink-500">
                              No se encontraron personas.
                            </p>
                          ) : (
                            resultados.map((usuario, indice) => (
                              <div
                                key={usuario.id}
                                id={`${listboxId}-opcion-${indice}`}
                                role="option"
                                tabIndex={-1}
                                aria-selected={indice === indiceActivo}
                                onMouseDown={(evento) =>
                                  evento.preventDefault()
                                }
                                onMouseEnter={() => setIndiceActivo(indice)}
                                onClick={() => seleccionarUsuario(usuario)}
                                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 ${
                                  indice === indiceActivo
                                    ? "bg-brand-50"
                                    : "hover:bg-hover"
                                }`}
                              >
                                <Avatar
                                  iniciales={inicialesDe(usuario.nombre)}
                                  tam="md"
                                />
                                <span className="min-w-0">
                                  <span className="block break-words text-sm font-medium text-ink-800">
                                    {usuario.nombre}
                                  </span>
                                  {usuario.correo && (
                                    <span className="block break-all text-[13px] text-ink-400">
                                      {usuario.correo}
                                    </span>
                                  )}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                    {usuarios.isError && (
                      <div
                        role="alert"
                        className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800"
                      >
                        No se pudieron buscar personas.{" "}
                        <button
                          type="button"
                          className="font-semibold underline"
                          onClick={() => void usuarios.refetch()}
                        >
                          Reintentar
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-4">
                    <p className="text-sm font-medium text-ink-800">
                      Personas con acceso
                    </p>
                    {seleccionados.length > 0 && (
                      <p className="mt-0.5 text-[13px] text-ink-500">
                        {recurso.tipo === "reporte"
                          ? "Pueden acceder al reporte."
                          : "Pueden descargar los resultados."}
                      </p>
                    )}
                    <ul
                      aria-label="Personas con acceso"
                      className="mt-2 max-h-56 divide-y divide-line-200 overflow-y-auto rounded-lg border border-line-200"
                    >
                      {propietarioVisible && (
                        <li className="flex min-h-[48px] items-center gap-3 bg-app/20 px-3 py-2">
                          <Avatar
                            iniciales={inicialesDe(
                              nombrePropietario || correoPropietario || "P",
                            )}
                            tam="md"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-medium text-ink-800">
                              {nombrePropietario || "Propietario"}
                              {propietarioEsUsuarioActual && (
                                <span className="ml-1 text-[13px] font-normal text-ink-500">
                                  (tú)
                                </span>
                              )}
                            </p>
                            {correoPropietario && (
                              <p className="break-all text-[13px] text-ink-400">
                                {correoPropietario}
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 rounded-full bg-app px-2 py-0.5 text-[11px] font-semibold text-ink-500">
                            Propietario
                          </span>
                        </li>
                      )}
                      {seleccionados.length === 0 ? (
                        <li className="px-3 py-3 text-[13px] text-ink-500">
                          Sin accesos individuales; la propiedad y los permisos
                          administrativos se mantienen.
                        </li>
                      ) : (
                        seleccionados.map((id) => {
                          const usuario = usuarios.data?.find(
                            (item) => item.id === id,
                          );
                          const noDisponible = usuarios.isSuccess && !usuario;
                          return (
                            <li
                              key={id}
                              className="flex min-h-[48px] items-center gap-3 px-3 py-2"
                            >
                              <Avatar
                                iniciales={inicialesDe(
                                  usuario?.nombre ?? "Usuario no disponible",
                                )}
                                tam="md"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="break-words text-sm font-medium text-ink-800">
                                  {usuario?.nombre ??
                                    (usuarios.isLoading
                                      ? "Cargando persona…"
                                      : usuarios.isError
                                        ? "Persona con acceso"
                                        : "Usuario no disponible")}
                                  {id === contexto.usuarioId && (
                                    <span className="ml-1 text-[13px] font-normal text-ink-500">
                                      (tú)
                                    </span>
                                  )}
                                </p>
                                <p className="break-all text-[13px] text-ink-400">
                                  {usuario?.correo ??
                                    (noDisponible
                                      ? "Permiso conservado"
                                      : usuarios.isError
                                        ? "No se pudo cargar su información"
                                        : "Permiso conservado")}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => retirarUsuario(id)}
                                disabled={!habilitado || guardando}
                                aria-label={`Quitar acceso a ${
                                  usuario?.nombre ?? "usuario no disponible"
                                }`}
                                className="rounded-md p-1.5 text-ink-400 hover:bg-hover hover:text-ink-800 disabled:pointer-events-none disabled:opacity-50"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {errorGuardado && (
          <p
            role="alert"
            className="border-t border-red-200 bg-red-50 px-5 py-3 text-[13px] text-red-800"
          >
            {errorGuardado}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-line-200 px-5 py-3">
          {permisos.isError && !permisos.data ? (
            <Button variant="outline" onClick={onCerrar}>
              Cerrar
            </Button>
          ) : bloqueoPermisos ? (
            <Button variant="outline" onClick={solicitarCierre}>
              Cerrar
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={solicitarCierre}
                disabled={guardando}
              >
                Cancelar
              </Button>
              <Button
                onClick={intentarGuardar}
                disabled={!puedeGuardar}
                aria-busy={guardando}
              >
                {guardando ? "Guardando cambios…" : "Guardar cambios"}
              </Button>
            </>
          )}
        </div>
        <output aria-live="polite" className="sr-only">
          {guardando ? "Guardando cambios…" : ""}
        </output>
      </dialog>

      <ConfirmDialog
        open={confirmacion === "organizacion"}
        titulo="¿Compartir con toda la organización?"
        superpuesto
        mensaje={
          sustitucionIndividuales
            ? `${sustitucionIndividuales}${
                recurso.tipo === "reporte"
                  ? " Los archivos de las ejecuciones no se comparten."
                  : ""
              }`
            : recurso.tipo === "reporte"
              ? "Los archivos de las ejecuciones no se comparten."
              : "El acceso se ampliará a toda la organización."
        }
        confirmText="Compartir y guardar"
        cancelText="Volver"
        confirmDisabled={guardando}
        onConfirm={() => {
          setConfirmacion(null);
          guardar();
        }}
        onCancel={() => setConfirmacion(null)}
      />
      <ConfirmDialog
        open={confirmacion === "revocacion"}
        titulo="¿Retirar todos los accesos compartidos?"
        superpuesto
        mensaje="Se eliminarán los accesos compartidos explícitos de este recurso. La propiedad y los permisos administrativos independientes no se modifican."
        confirmText="Retirar accesos"
        cancelText="Volver"
        variant="danger"
        confirmDisabled={guardando}
        onConfirm={() => {
          setConfirmacion(null);
          guardar();
        }}
        onCancel={() => setConfirmacion(null)}
      />
      <ConfirmDialog
        open={confirmacion === "descartar"}
        titulo="¿Descartar los cambios?"
        superpuesto
        mensaje="Los cambios de acceso que no has guardado se perderán."
        confirmText="Descartar cambios"
        cancelText="Seguir editando"
        variant="danger"
        onConfirm={() => {
          setConfirmacion(null);
          onCerrar();
        }}
        onCancel={() => setConfirmacion(null)}
      />
    </div>
  );
}
