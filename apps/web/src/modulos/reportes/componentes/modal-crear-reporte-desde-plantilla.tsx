import { ErrorClienteApi } from "@/compartido/api/cliente";
import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { Label } from "@/compartido/componentes/ui/label";
import { SelectBuscable } from "@/compartido/componentes/ui/select-buscable";
import {
  construirUrlVerFlujoQlik,
  normalizarHostQlikUrl,
} from "@/compartido/utiles/qlik-urls";
import {
  crearReporteDesdePlantilla,
  obtenerEspaciosReporte,
  obtenerPlantillasDataflowReporte,
} from "@/modulos/reportes/api";
import type { TenantSesionDisponible } from "@qlik/contratos/autenticacion";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Info, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useRef, useState } from "react";

interface Props {
  abierto: boolean;
  tenant?: Pick<TenantSesionDisponible, "id" | "nombre" | "host">;
  puedeConfigurarPlantillas?: boolean;
  creacionEspacioHabilitada?: boolean;
  onCerrar: () => void;
  onCreado: (
    resultado: { id: string; nombre: string },
    tenantId: string,
    opciones?: { mostrarAviso: boolean },
  ) => void;
  nombresExistentes?: string[];
  onRefrescarListado?: (tenantId: string) => void;
}

interface ExitoCreacion {
  id: string;
  nombre: string;
  host: string;
  mensaje?: string;
  ubicacionVerificada?: boolean;
  registroPendiente?: boolean;
}

const MENSAJE_CREACION_DESCONOCIDA =
  "Es posible que el reporte se haya creado. Comprueba el listado antes de volver a intentarlo";

export function ModalCrearReporteDesdePlantilla({
  abierto,
  tenant,
  puedeConfigurarPlantillas = false,
  creacionEspacioHabilitada = true,
  onCerrar,
  onCreado,
  onRefrescarListado,
  nombresExistentes = [],
}: Props) {
  const tituloId = useId();
  const descripcionId = useId();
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
  const [espacioId, setEspacioId] = useState("");
  const [nombre, setNombre] = useState("");
  const [nombrePersonalizado, setNombrePersonalizado] = useState(false);
  const [nombreTocado, setNombreTocado] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string>();
  const [avisoSeleccion, setAvisoSeleccion] = useState<string>();
  const [resultadoDesconocido, setResultadoDesconocido] = useState(false);
  const [permisoDenegado, setPermisoDenegado] = useState(false);
  const [referenciaError, setReferenciaError] = useState<string>();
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
  const espacios = useQuery({
    queryKey: ["reportes-espacios-disponibles", tenant?.id],
    queryFn: obtenerEspaciosReporte,
    enabled: abierto && Boolean(tenant?.id) && creacionEspacioHabilitada,
    retry: false,
  });
  const espaciosLista = (espacios.data ?? []).filter(
    (espacio) => espacio.puedeCrear === true,
  );
  const espacioSeleccionado = espaciosLista.find(
    (espacio) => espacio.id === espacioId,
  );

  // Reinicia el formulario al abrir, cerrar o cambiar de entorno.
  // biome-ignore lint/correctness/useExhaustiveDependencies: el reinicio depende solo de estos dos valores.
  useEffect(() => {
    setPlantillaId("");
    setEspacioId("");
    setNombre("");
    setNombrePersonalizado(false);
    setNombreTocado(false);
    setError(undefined);
    setAvisoSeleccion(undefined);
    setResultadoDesconocido(false);
    setPermisoDenegado(false);
    setReferenciaError(undefined);
    setExito(null);
    seleccionInvalidaRef.current = false;
  }, [abierto, tenant?.id]);

  useEffect(() => {
    if (!abierto || !plantillas.isSuccess || !tenant?.id) return;
    const disponibles = plantillas.data ?? [];
    if (plantillaId && !disponibles.some((item) => item.id === plantillaId)) {
      seleccionInvalidaRef.current = true;
      setPlantillaId("");
      setAvisoSeleccion("Esta plantilla ya no está disponible");
      setError(undefined);
      return;
    }
    if (
      !plantillaId &&
      disponibles.length === 1 &&
      !seleccionInvalidaRef.current
    ) {
      setPlantillaId(disponibles[0].id);
      setNombre((previo) =>
        nombrePersonalizado ? previo : nombreSugerido(disponibles[0].nombre),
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

  useEffect(() => {
    if (!abierto || !creacionEspacioHabilitada || !espacios.isSuccess) return;
    const disponibles = (espacios.data ?? []).filter(
      (espacio) => espacio.puedeCrear === true,
    );
    if (espacioId && !disponibles.some((espacio) => espacio.id === espacioId)) {
      setEspacioId("");
      return;
    }
    if (espacioId) return;
    const personal = disponibles.find((espacio) => espacio.tipo === "personal");
    if (personal) {
      setEspacioId(personal.id);
    } else if (disponibles.length === 1) {
      setEspacioId(disponibles[0].id);
    }
  }, [
    abierto,
    creacionEspacioHabilitada,
    espacios.isSuccess,
    espacios.data,
    espacioId,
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
    ? "Introduce un nombre."
    : nombreLimpio.length > 255
      ? "Utiliza un máximo de 255 caracteres."
      : undefined;
  const mostrarContadorNombre = nombre.length >= 220;
  const nombreNormalizado = nombreLimpio.toLocaleLowerCase();
  const nombreDuplicado =
    Boolean(nombreNormalizado) &&
    nombresExistentes.some(
      (nombreExistente) =>
        nombreExistente.trim().toLocaleLowerCase() === nombreNormalizado,
    );
  const mostrarErrorNombre =
    Boolean(errorNombre) && (nombreTocado || nombre.length > 0);
  const puedeCrear =
    Boolean(tenant?.id) &&
    Boolean(plantilla) &&
    (!creacionEspacioHabilitada || Boolean(espacioSeleccionado)) &&
    !errorNombre &&
    !creando &&
    !exito &&
    !resultadoDesconocido &&
    !permisoDenegado;

  const seleccionarPlantilla = (id: string) => {
    if (creando) return;
    const seleccionada = lista.find((item) => item.id === id);
    seleccionInvalidaRef.current = false;
    setPlantillaId(id);
    setAvisoSeleccion(undefined);
    setError(undefined);
    if (seleccionada && !nombrePersonalizado) {
      setNombre(nombreSugerido(seleccionada.nombre));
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
      setError(
        "No hay un entorno activo. Selecciona un entorno de Qlik Cloud.",
      );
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
    setReferenciaError(undefined);
    setResultadoDesconocido(false);

    try {
      const resultado = await crearReporteDesdePlantilla(
        nombreLimpio,
        plantillaSeleccionada.id,
        espacioSeleccionado
          ? espacioSeleccionado.tipo === "personal"
            ? null
            : espacioSeleccionado.id
          : undefined,
      );
      let mensaje: string | undefined;
      if (!ventana) {
        mensaje =
          "El navegador bloqueó la apertura del editor. Puedes abrirlo desde aquí.";
      } else if (ventana.closed) {
        mensaje =
          "La ventana del editor se cerró durante la creación. Puedes abrirlo desde aquí.";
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

      const requiereRevision =
        resultado.ubicacionVerificada === false ||
        resultado.registroPendiente === true;
      if (requiereRevision) {
        try {
          ventana?.close();
        } catch {
          // La ventana ya no está accesible.
        }
      }
      const avisoRevision = resultado.registroPendiente
        ? "La copia se creó, pero el registro del catálogo quedó pendiente. Verifica el reporte en Qlik antes de volver a intentarlo."
        : "La copia se creó, pero no se pudo confirmar su ubicación. Verifica el Dataflow en Qlik antes de volver a intentarlo.";
      const mostrarAviso = !requiereRevision && !mensaje && Boolean(ventana);
      onCreado(resultado, tenantId, { mostrarAviso });
      if (requiereRevision || mensaje || !ventana) {
        if (tenantActualRef.current === tenantId) {
          setExito({
            ...resultado,
            host,
            mensaje: mensaje ?? (requiereRevision ? avisoRevision : undefined),
          });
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
        const codigo =
          causa instanceof ErrorClienteApi ? causa.codigo : undefined;
        if (
          codigo === "SIN_DATAFLOW_BASE" ||
          codigo === "DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT"
        ) {
          seleccionInvalidaRef.current = true;
          setPlantillaId("");
          setAvisoSeleccion("Esta plantilla ya no está disponible");
          setError(undefined);
          void plantillas.refetch();
        } else {
          setError(mensajeErrorCreacion(causa));
          if (causa instanceof ErrorClienteApi && causa.estado === 403) {
            setPermisoDenegado(true);
          }
          if (causa instanceof ErrorClienteApi && causa.referencia) {
            setReferenciaError(causa.referencia);
          }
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
  const referenciaSegura = referenciaError?.match(/^[A-Za-z0-9._-]{4,64}$/)
    ? referenciaError
    : null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-900/40 p-4"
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
        className="relative m-0 my-4 w-full max-w-[560px] overflow-visible rounded-xl border border-line-200 bg-surface p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2
              id={tituloId}
              className="text-[22px] font-semibold text-ink-900"
            >
              {exito ? "Reporte creado" : "Crear reporte"}
            </h2>
            <p id={descripcionId} className="sr-only">
              Crea una copia de una plantilla de Dataflow para editarla en Qlik
              Cloud.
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

        {!exito && (
          <div className="mt-4 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className="shrink-0 text-ink-500">Entorno</span>
            {nombreEntorno ? (
              <>
                <span className="min-w-0 break-words font-medium text-ink-900">
                  {nombreEntorno}
                </span>
                {mostrarHost && (
                  <span className="min-w-0 break-all font-mono text-xs text-ink-500">
                    {tenant?.host}
                  </span>
                )}
              </>
            ) : (
              <span className="text-ink-500">Sin entorno activo</span>
            )}
          </div>
        )}

        {exito ? (
          <>
            <div className="mt-6 border-t border-line-200 pt-5">
              <p className="text-base font-semibold text-ink-900">
                {exito.nombre}
              </p>
              {exito.mensaje && (
                <p className="mt-1 text-[13px] text-ink-600">{exito.mensaje}</p>
              )}
              {exito.registroPendiente && (
                <p className="mt-2 text-[13px] text-amber-800">
                  El Dataflow existe, pero su registro en el catálogo quedó
                  pendiente.
                </p>
              )}
              {!exito.ubicacionVerificada && (
                <p className="mt-2 text-[13px] text-amber-800">
                  No se pudo confirmar la ubicación final. Compruébala en Qlik
                  Cloud.
                </p>
              )}
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                className="min-h-11 w-full sm:h-9 sm:min-h-9 sm:w-auto"
                onClick={onCerrar}
              >
                Cerrar
              </Button>
              <Button
                className="min-h-11 w-full sm:h-9 sm:min-h-9 sm:w-auto"
                onClick={() => abrirEnQlik(exito.host, exito.id)}
              >
                <ExternalLink className="mr-1.5 h-4 w-4" aria-hidden="true" />
                Abrir en Qlik
              </Button>
            </div>
          </>
        ) : plantillas.isLoading ||
          (creacionEspacioHabilitada && espacios.isLoading) ? (
          <div className="mt-6 space-y-4" aria-busy="true">
            <output className="block text-[13px] text-ink-500">
              {plantillas.isLoading
                ? "Cargando plantillas…"
                : "Cargando espacios…"}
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
                No se pudieron cargar las plantillas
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
        ) : espacios.isError ? (
          <>
            <div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">
                No se pudieron cargar los espacios
              </p>
              <p className="mt-1 text-[13px] text-red-700">
                {mensajeErrorConsulta(espacios.error)}
              </p>
              <button
                type="button"
                className="mt-2 text-sm font-semibold underline"
                onClick={() => void espacios.refetch()}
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
                Selecciona un entorno de Qlik Cloud para continuar.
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
                {puedeConfigurarPlantillas
                  ? "Configura una plantilla para este entorno."
                  : "Contacta al administrador para solicitar una plantilla."}
              </p>
              {puedeConfigurarPlantillas && (
                <p className="mt-2 text-[13px] text-ink-600">
                  <a
                    href="/configuracion"
                    className="font-semibold text-brand-700 underline"
                  >
                    Ir a Configuración
                  </a>
                </p>
              )}
            </div>
            <div className="mt-6 flex justify-end">
              <Button variant="outline" onClick={onCerrar}>
                Cerrar
              </Button>
            </div>
          </>
        ) : creacionEspacioHabilitada && espaciosLista.length === 0 ? (
          <>
            <div className="mt-6 rounded-lg border border-line-200 bg-app/30 p-4">
              <p className="text-sm font-semibold text-ink-900">
                No hay espacios disponibles
              </p>
              <p className="mt-1 text-[13px] text-ink-600">
                No hay un espacio personal ni espacios compartidos habilitados
                para crear reportes en este entorno.
              </p>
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
                  searchPlaceholder="Buscar por nombre"
                  textoBusquedaSinResultados="No hay coincidencias"
                  opciones={lista}
                  valorSeleccionado={plantillaId}
                  onSeleccionar={seleccionarPlantilla}
                  multilinea
                  pesoSeleccion="normal"
                  anunciarValorSeleccionado
                />
              </div>
              {avisoSeleccion && (
                <output className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
                  <span>{avisoSeleccion}</span>
                  <button
                    type="button"
                    disabled={plantillas.isFetching}
                    className="font-semibold underline disabled:opacity-50"
                    onClick={() => void plantillas.refetch()}
                  >
                    {plantillas.isFetching
                      ? "Actualizando…"
                      : "Actualizar plantillas"}
                  </button>
                </output>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="nombre-reporte-dataflow">
                  Nombre del reporte
                </Label>
                {mostrarContadorNombre && (
                  <span
                    className={`text-xs ${
                      nombreLimpio.length > 255
                        ? "font-semibold text-red-700"
                        : "text-ink-400"
                    }`}
                  >
                    {nombre.length}/255
                  </span>
                )}
              </div>
              <Input
                id="nombre-reporte-dataflow"
                data-foco-inicial
                value={nombre}
                disabled={creando}
                placeholder="Ej. Ventas diciembre"
                onChange={(evento) => {
                  setNombre(evento.target.value);
                  setNombrePersonalizado(true);
                }}
                onBlur={() => setNombreTocado(true)}
                invalido={mostrarErrorNombre}
                aria-describedby={`${ayudaNombreId}${
                  mostrarErrorNombre ? ` ${errorNombreId}` : ""
                }`}
                className="mt-1.5"
              />
              <p id={ayudaNombreId} className="sr-only">
                Obligatorio, máximo 255 caracteres.
              </p>
              {mostrarErrorNombre && (
                <p id={errorNombreId} className="mt-1 text-xs text-red-700">
                  {errorNombre}
                </p>
              )}
              {nombreDuplicado && (
                <output className="mt-1 block text-[13px] text-amber-800">
                  Ya existe un reporte con este nombre. Puedes utilizar otro
                  para distinguirlos.
                </output>
              )}
            </div>

            {creacionEspacioHabilitada && (
              <div>
                <SelectBuscable
                  etiqueta="Espacio de destino"
                  placeholder="Selecciona un espacio"
                  searchPlaceholder="Buscar espacio"
                  textoBusquedaSinResultados="No hay coincidencias"
                  opciones={espaciosLista.map((espacio) => ({
                    id: espacio.id,
                    nombre: espacio.nombre,
                    tipo:
                      espacio.tipo === "personal" ? "Personal" : "Compartido",
                  }))}
                  valorSeleccionado={espacioId}
                  onSeleccionar={setEspacioId}
                  cargando={espacios.isFetching}
                  multilinea
                  pesoSeleccion="normal"
                  anunciarValorSeleccionado
                />
              </div>
            )}

            <p className="flex items-start gap-2 text-[13px] text-ink-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {creacionEspacioHabilitada
                  ? "Se creará una copia en el espacio seleccionado para editarla en Qlik Cloud. La plantilla original no cambiará."
                  : "Se creará una copia con el espacio heredado de la plantilla. La plantilla original no cambiará."}
              </span>
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
              >
                <p className="font-semibold">No se pudo crear el reporte</p>
                <p className="mt-1 text-[13px]">{error}</p>
                <p className="mt-1 text-[13px]">
                  Se conservaron los datos del formulario.
                </p>
                {referenciaSegura && (
                  <p className="mt-1 font-mono text-xs">
                    Referencia: {referenciaSegura}
                  </p>
                )}
              </div>
            )}

            {resultadoDesconocido && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-semibold">Creación sin confirmar</p>
                <p className="mt-1 text-[13px]">
                  {MENSAJE_CREACION_DESCONOCIDA}
                </p>
                {onRefrescarListado && tenant?.id && (
                  <button
                    type="button"
                    className="mt-2 text-sm font-semibold underline"
                    onClick={() => onRefrescarListado(tenant.id)}
                  >
                    Actualizar listado
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full sm:h-9 sm:min-h-9 sm:w-auto"
                disabled={creando}
                onClick={onCerrar}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="min-h-11 w-full sm:h-9 sm:min-h-9 sm:w-auto"
                disabled={!puedeCrear}
              >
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

function nombreSugerido(nombrePlantilla: string): string {
  const sugerido = `Copia de ${nombrePlantilla}`;
  return sugerido.length > 255 ? `${sugerido.slice(0, 254)}…` : sugerido;
}

function mensajeErrorCreacion(causa: unknown): string {
  if (!(causa instanceof ErrorClienteApi)) {
    return "Inténtalo nuevamente.";
  }
  if (causa.estado === 401) {
    return "Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.";
  }
  if (causa.estado === 403) {
    return "No tienes permiso para crear reportes en este entorno.";
  }
  if (causa.estado === 429) {
    return "Has realizado demasiadas solicitudes. Espera un momento.";
  }
  if (causa.codigo === "SIN_DATAFLOW_BASE") {
    return "No hay una plantilla de Dataflow configurada para este entorno.";
  }
  if (causa.codigo === "DATAFLOW_BASE_NO_DISPONIBLE_EN_TENANT") {
    return "Esta plantilla ya no está disponible.";
  }
  return "Inténtalo nuevamente.";
}

function mensajeErrorConsulta(error: unknown): string {
  if (error instanceof ErrorClienteApi) {
    if (error.estado === 401) {
      return "Tu sesión expiró. Vuelve a iniciar sesión para consultar las plantillas.";
    }
    if (error.estado === 403) {
      return "No tienes permisos para consultar las plantillas de este entorno.";
    }
    if (error.estado === 429)
      return "Has realizado demasiadas solicitudes. Espera un momento.";
  }
  return "Inténtalo nuevamente. Si el problema continúa, contacta al administrador.";
}
