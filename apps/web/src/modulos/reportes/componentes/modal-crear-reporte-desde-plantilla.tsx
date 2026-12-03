import { ErrorClienteApi } from "@/compartido/api/cliente";
import { Button } from "@/compartido/componentes/ui/button";
import { SelectBuscable } from "@/compartido/componentes/ui/select-buscable";
import {
  construirUrlVerFlujoQlik,
  normalizarHostQlikUrl,
} from "@/compartido/utiles/qlik-urls";
import {
  crearReporteDesdePlantilla,
  obtenerPlantillasDataflowReporte,
} from "@/modulos/reportes/api";
import type { TenantSesionDisponible } from "@qlik/contratos/autenticacion";
import { useQuery } from "@tanstack/react-query";
import { Cloud, ExternalLink, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";

interface Props {
  abierto: boolean;
  tenant?: Pick<TenantSesionDisponible, "id" | "nombre" | "host">;
  puedeConfigurarPlantillas?: boolean;
  onCerrar: () => void;
  onCreado: (
    resultado: { id: string; nombre: string },
    tenantId: string,
  ) => void;
  onRefrescarListado?: (tenantId: string) => void;
}

interface ExitoCreacion {
  id: string;
  nombre: string;
  host: string;
  mensaje?: string;
}

const MENSAJE_CREACION_DESCONOCIDA =
  "No pudimos confirmar si el reporte fue creado. Actualiza el listado antes de volver a intentarlo.";

export function ModalCrearReporteDesdePlantilla({
  abierto,
  tenant,
  puedeConfigurarPlantillas = false,
  onCerrar,
  onCreado,
  onRefrescarListado,
}: Props) {
  const tituloId = useId();
  const descripcionId = useId();
  const ayudaPlantillaId = useId();
  const ayudaNombreId = useId();
  const errorNombreId = useId();
  const dialogoRef = useRef<HTMLDialogElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const tenantActualRef = useRef(tenant?.id);
  const creandoRef = useRef(false);
  const enviandoRef = useRef(false);
  const seleccionInvalidaRef = useRef(false);
  const focoAplicadoRef = useRef(false);
  const onCerrarRef = useRef(onCerrar);
  tenantActualRef.current = tenant?.id;
  onCerrarRef.current = onCerrar;

  const [plantillaId, setPlantillaId] = useState("");
  const [nombre, setNombre] = useState("");
  const [nombrePersonalizado, setNombrePersonalizado] = useState(false);
  const [nombreTocado, setNombreTocado] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string>();
  const [avisoSeleccion, setAvisoSeleccion] = useState<string>();
  const [resultadoDesconocido, setResultadoDesconocido] = useState(false);
  const [exito, setExito] = useState<ExitoCreacion | null>(null);
  creandoRef.current = creando;

  const plantillas = useQuery({
    queryKey: ["reportes-plantilla-base", tenant?.id],
    queryFn: obtenerPlantillasDataflowReporte,
    enabled: abierto && Boolean(tenant?.id),
    retry: false,
  });
  const lista = plantillas.data ?? [];
  const plantilla = lista.find((item) => item.id === plantillaId);

  // Reinicia el formulario al abrir, cerrar o cambiar de entorno.
  // biome-ignore lint/correctness/useExhaustiveDependencies: el reinicio depende solo de estos dos valores.
  useEffect(() => {
    setPlantillaId("");
    setNombre("");
    setNombrePersonalizado(false);
    setNombreTocado(false);
    setError(undefined);
    setAvisoSeleccion(undefined);
    setResultadoDesconocido(false);
    setExito(null);
    seleccionInvalidaRef.current = false;
  }, [abierto, tenant?.id]);

  useEffect(() => {
    if (!abierto || !plantillas.isSuccess || !tenant?.id) return;
    const disponibles = plantillas.data ?? [];
    if (plantillaId && !disponibles.some((item) => item.id === plantillaId)) {
      seleccionInvalidaRef.current = true;
      setPlantillaId("");
      setAvisoSeleccion(
        "La plantilla seleccionada ya no está disponible. Selecciona una nueva.",
      );
      return;
    }
    if (
      !plantillaId &&
      disponibles.length === 1 &&
      !seleccionInvalidaRef.current
    ) {
      setPlantillaId(disponibles[0].id);
      setNombre((previo) =>
        nombrePersonalizado ? previo : `Copia de ${disponibles[0].nombre}`,
      );
    }
  }, [
    abierto,
    plantillas.isSuccess,
    plantillas.data,
    plantillaId,
    nombrePersonalizado,
    tenant?.id,
  ]);

  // Foco inicial: espera a que el primer campo esté disponible.
  useEffect(() => {
    if (!abierto) {
      focoAplicadoRef.current = false;
      return;
    }
    if (focoAplicadoRef.current || plantillas.isLoading) return;
    const focoInicial = window.setTimeout(() => {
      const objetivo =
        dialogoRef.current?.querySelector<HTMLElement>(
          '[aria-haspopup="dialog"], [data-foco-inicial]',
        ) ?? cerrarRef.current;
      objetivo?.focus();
      focoAplicadoRef.current = true;
    }, 0);
    return () => window.clearTimeout(focoInicial);
  }, [abierto, plantillas.isLoading]);

  // Trampa de foco, Escape y restauración del foco al cerrar.
  useEffect(() => {
    if (!abierto) return;
    const focoPrevio = document.activeElement as HTMLElement | null;
    const alPresionar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        if (!creandoRef.current) onCerrarRef.current();
        return;
      }
      if (evento.key !== "Tab" || !dialogoRef.current) return;
      const focos = dialogoRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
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

  if (!abierto) return null;

  const nombreLimpio = nombre.trim();
  const errorNombre = !nombreLimpio
    ? "El nombre es obligatorio."
    : nombreLimpio.length > 255
      ? "El nombre no puede superar los 255 caracteres."
      : undefined;
  const mostrarErrorNombre =
    Boolean(errorNombre) && (nombreTocado || nombre.length > 0);
  const puedeCrear =
    Boolean(tenant?.id) &&
    Boolean(plantilla) &&
    !errorNombre &&
    !creando &&
    !exito &&
    !resultadoDesconocido;

  const seleccionarPlantilla = (id: string) => {
    if (creando) return;
    const seleccionada = lista.find((item) => item.id === id);
    seleccionInvalidaRef.current = false;
    setPlantillaId(id);
    setAvisoSeleccion(undefined);
    setError(undefined);
    if (seleccionada && !nombrePersonalizado) {
      setNombre(`Copia de ${seleccionada.nombre}`);
    }
  };

  const abrirEnQlik = (host: string, id: string) => {
    window.open(construirUrlVerFlujoQlik(host, id), "_blank", "noopener");
  };

  const enviar = async (evento: FormEvent) => {
    evento.preventDefault();
    setNombreTocado(true);
    if (enviandoRef.current || exito || resultadoDesconocido) return;
    if (!tenant?.id || !tenant.host) {
      setError("No hay un entorno activo. Activa un entorno de Qlik Cloud.");
      return;
    }
    const plantillaSeleccionada = lista.find((item) => item.id === plantillaId);
    if (!plantillaSeleccionada) {
      setError("Selecciona una plantilla de Dataflow válida.");
      return;
    }
    if (errorNombre) return;

    enviandoRef.current = true;
    const tenantId = tenant.id;
    const host = tenant.host;
    const ventana = window.open("about:blank", "_blank");
    if (ventana) ventana.opener = null;
    setCreando(true);
    setError(undefined);
    setResultadoDesconocido(false);

    try {
      const resultado = await crearReporteDesdePlantilla(
        nombreLimpio,
        plantillaSeleccionada.id,
      );
      onCreado(resultado, tenantId);
      let mensaje: string | undefined;
      if (!ventana) {
        mensaje =
          "El navegador bloqueó la ventana del editor. Puedes abrirlo manualmente.";
      } else if (ventana.closed) {
        mensaje =
          "La ventana del editor se cerró durante la creación. Puedes abrirlo manualmente.";
      } else {
        try {
          ventana.location.href = construirUrlVerFlujoQlik(host, resultado.id);
        } catch {
          try {
            ventana.close();
          } catch {
            // La ventana ya no está accesible.
          }
          mensaje =
            "El reporte se creó, pero no pudimos abrir el editor automáticamente.";
        }
      }

      if (mensaje || !ventana) {
        if (tenantActualRef.current === tenantId) {
          setExito({ ...resultado, host, mensaje });
        } else {
          onCerrar();
        }
      } else {
        onCerrar();
      }
    } catch (causa) {
      try {
        ventana?.close();
      } catch {
        // La ventana ya no está accesible.
      }
      if (
        causa instanceof ErrorClienteApi &&
        (causa.estado === 0 || causa.estado === 504)
      ) {
        setResultadoDesconocido(true);
      } else {
        setError(mensajeErrorCreacion(causa));
        if (
          causa instanceof ErrorClienteApi &&
          (causa.codigo === "SIN_DATAFLOW_BASE" ||
            causa.codigo === "DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT")
        ) {
          void plantillas.refetch();
        }
      }
    } finally {
      enviandoRef.current = false;
      setCreando(false);
    }
  };

  const hostEntorno = tenant?.host ? normalizarHostQlikUrl(tenant.host) : "";
  const nombreConfigurado = tenant?.nombre?.trim() ?? "";
  // El nombre del tenant puede venir como URL o como el mismo host.
  const nombreEsHost =
    !nombreConfigurado ||
    normalizarHostQlikUrl(nombreConfigurado).toLowerCase() ===
      hostEntorno.toLowerCase();
  const nombreEntorno = nombreEsHost ? hostEntorno : nombreConfigurado;
  const mostrarHost = !nombreEsHost && Boolean(hostEntorno);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ink-900/40 p-4"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget && !creando) onCerrar();
      }}
    >
      <dialog
        open
        ref={dialogoRef}
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        aria-busy={creando || plantillas.isLoading}
        className="relative m-0 max-h-[90vh] w-full max-w-[560px] overflow-auto rounded-xl border border-line-200 bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 id={tituloId} className="text-xl font-semibold text-ink-900">
              {exito ? "Reporte creado correctamente" : "Crear reporte"}
            </h2>
            <p id={descripcionId} className="mt-1 text-sm text-ink-600">
              {exito
                ? "Tu nueva copia está disponible en Qlik Cloud."
                : "Crea un reporte a partir de una plantilla de Dataflow disponible en Qlik Cloud."}
            </p>
          </div>
          <button
            ref={cerrarRef}
            type="button"
            onClick={onCerrar}
            disabled={creando}
            aria-label="Cerrar"
            className="rounded-md p-1.5 text-ink-500 hover:bg-hover hover:text-ink-800 disabled:pointer-events-none disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-line-200 bg-app/40 p-3">
          <Cloud
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-700"
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
              Entorno activo
            </p>
            {nombreEntorno ? (
              <>
                <p className="truncate text-sm font-medium text-ink-900">
                  {nombreEntorno}
                </p>
                {mostrarHost && (
                  <p className="truncate font-mono text-xs text-ink-500">
                    {tenant?.host}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-500">Sin entorno activo</p>
            )}
          </div>
        </div>

        {exito ? (
          <>
            <div className="mt-6 rounded-lg border border-brand-100 bg-brand-50/60 p-4">
              <p className="text-sm font-semibold text-ink-900">
                {exito.nombre}
              </p>
              <p className="mt-1 text-[13px] text-ink-600">
                {exito.mensaje ??
                  "Tu nueva copia está disponible en Qlik Cloud."}
              </p>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={onCerrar}>
                Cerrar
              </Button>
              <Button onClick={() => abrirEnQlik(exito.host, exito.id)}>
                <ExternalLink className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Abrir en Qlik
              </Button>
            </div>
          </>
        ) : plantillas.isLoading ? (
          <div className="mt-6 space-y-4" aria-busy="true">
            <output className="block text-[13px] text-ink-500">
              Consultando plantillas de Dataflow…
            </output>
            <div className="space-y-2" aria-hidden="true">
              <div className="h-4 w-40 animate-pulse rounded bg-app" />
              <div className="h-10 w-full animate-pulse rounded-md bg-app" />
            </div>
            <div className="space-y-2" aria-hidden="true">
              <div className="h-4 w-36 animate-pulse rounded bg-app" />
              <div className="h-10 w-full animate-pulse rounded-md bg-app" />
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={onCerrar}>
                Cerrar
              </Button>
            </div>
          </div>
        ) : plantillas.isError ? (
          <>
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">
                No se pudieron consultar las plantillas
              </p>
              <p className="mt-1 text-[13px] text-red-700">
                {mensajeErrorConsulta(plantillas.error)}
              </p>
              <button
                type="button"
                className="mt-2 text-sm font-semibold underline"
                onClick={() => void plantillas.refetch()}
              >
                Reintentar
              </button>
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={onCerrar}>
                Cerrar
              </Button>
            </div>
          </>
        ) : !tenant?.id ? (
          <>
            <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                No hay un entorno activo
              </p>
              <p className="mt-1 text-[13px] text-amber-800">
                Activa un entorno de Qlik Cloud para consultar sus plantillas y
                crear reportes.
              </p>
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={onCerrar}>
                Cerrar
              </Button>
            </div>
          </>
        ) : lista.length === 0 ? (
          <>
            <div className="mt-6 rounded-lg border border-line-200 bg-app/30 p-4">
              <p className="text-sm font-semibold text-ink-900">
                No hay plantillas disponibles
              </p>
              <p className="mt-1 text-[13px] text-ink-600">
                No encontramos plantillas de Dataflow disponibles para este
                entorno.
              </p>
              {puedeConfigurarPlantillas ? (
                <p className="mt-2 text-[13px] text-ink-600">
                  Revisa las plantillas de Dataflow configuradas para este
                  entorno en{" "}
                  <a
                    href="/configuracion"
                    className="font-semibold text-brand-700 underline"
                  >
                    Configuración
                  </a>
                  .
                </p>
              ) : (
                <p className="mt-2 text-[13px] text-ink-600">
                  Contacta al administrador para revisar las plantillas
                  configuradas y tus permisos de acceso.
                </p>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={onCerrar}>
                Cerrar
              </Button>
            </div>
          </>
        ) : (
          <form noValidate onSubmit={enviar} className="mt-6 space-y-4">
            <div>
              <div
                className={creando ? "pointer-events-none opacity-60" : ""}
                aria-disabled={creando}
              >
                <SelectBuscable
                  etiqueta="Plantilla de Dataflow"
                  placeholder="Selecciona una plantilla"
                  searchPlaceholder="Buscar por nombre…"
                  emptyText="No encontramos una plantilla con ese nombre."
                  opciones={lista}
                  valorSeleccionado={plantillaId}
                  onSeleccionar={seleccionarPlantilla}
                />
              </div>
              <p
                id={ayudaPlantillaId}
                className="mt-1 text-[13px] text-ink-500"
              >
                Selecciona la plantilla que utilizarás como punto de partida.
              </p>
              {avisoSeleccion && (
                <p className="mt-1 text-[13px] font-medium text-amber-700">
                  {avisoSeleccion}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <label
                  htmlFor="nombre-reporte-dataflow"
                  className="text-sm font-medium text-ink-800"
                >
                  Nombre del reporte
                </label>
                <span
                  className={`text-xs ${
                    nombreLimpio.length > 255
                      ? "font-semibold text-red-700"
                      : "text-ink-400"
                  }`}
                >
                  {nombre.length}/255
                </span>
              </div>
              <input
                id="nombre-reporte-dataflow"
                data-foco-inicial
                value={nombre}
                disabled={creando}
                placeholder="Ej. Consolidado de ventas diciembre"
                onChange={(evento) => {
                  setNombre(evento.target.value);
                  setNombrePersonalizado(true);
                }}
                onBlur={() => setNombreTocado(true)}
                aria-invalid={mostrarErrorNombre}
                aria-describedby={`${ayudaNombreId}${
                  mostrarErrorNombre ? ` ${errorNombreId}` : ""
                }`}
                className="mt-1.5 h-10 w-full rounded-md border border-line-200 bg-surface px-3 text-sm text-ink-900 outline-none transition placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:opacity-60"
              />
              <p id={ayudaNombreId} className="sr-only">
                Obligatorio, máximo 255 caracteres.
              </p>
              {mostrarErrorNombre && (
                <p id={errorNombreId} className="mt-1 text-xs text-red-700">
                  {errorNombre}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-line-200 bg-app/30 p-3">
              <p className="text-[13px] font-semibold text-ink-900">
                ¿Qué sucederá después?
              </p>
              <p className="mt-1 text-[13px] text-ink-600">
                Se creará una copia independiente de la plantilla y se abrirá el
                editor de Qlik Cloud. La plantilla original no será modificada.
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p className="font-semibold">No se pudo crear el reporte</p>
                <p className="mt-1 text-[13px]">{error}</p>
              </div>
            )}

            {resultadoDesconocido && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">
                  No pudimos confirmar la creación del reporte
                </p>
                <p className="mt-1 text-[13px]">
                  {MENSAJE_CREACION_DESCONOCIDA}
                </p>
                {onRefrescarListado && tenant?.id && (
                  <button
                    type="button"
                    className="mt-2 text-sm font-semibold underline"
                    onClick={() => onRefrescarListado(tenant.id)}
                  >
                    Actualizar reportes
                  </button>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={creando}
                onClick={onCerrar}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={!puedeCrear}>
                {creando ? (
                  <>
                    <span
                      data-spinner="true"
                      aria-hidden="true"
                      className="mr-1.5 h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                    />
                    Creando reporte…
                  </>
                ) : (
                  <>
                    <ExternalLink
                      className="mr-1.5 h-4 w-4"
                      aria-hidden="true"
                    />
                    Crear y editar en Qlik
                  </>
                )}
              </Button>
            </div>
            <output aria-live="polite" className="sr-only">
              {creando ? "Creando reporte…" : ""}
            </output>
          </form>
        )}
      </dialog>
    </div>
  );
}

function mensajeErrorCreacion(causa: unknown): string {
  if (!(causa instanceof ErrorClienteApi)) {
    return "No se pudo crear el reporte. Inténtalo nuevamente.";
  }
  if (causa.codigo === "SIN_DATAFLOW_BASE") {
    return "No hay una plantilla de Dataflow configurada para este entorno.";
  }
  if (causa.codigo === "DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT") {
    return "La plantilla seleccionada ya no está disponible en este entorno. Actualiza la lista y selecciona otra.";
  }
  return causa.message;
}

function mensajeErrorConsulta(error: unknown): string {
  if (error instanceof ErrorClienteApi) {
    if (error.estado === 401) {
      return "Tu sesión expiró. Vuelve a iniciar sesión para consultar las plantillas.";
    }
    if (error.estado === 403) {
      return "No tienes permisos para consultar las plantillas de este entorno.";
    }
    if (error.estado === 429) return error.message;
  }
  return "No pudimos consultar las plantillas de Dataflow para este entorno. Revisa tu conexión e inténtalo nuevamente.";
}
