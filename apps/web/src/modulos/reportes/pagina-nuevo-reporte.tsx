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
import { EstadoVacio } from "@/compartido/componentes/ui/estado-vacio";
import { Icon } from "@/compartido/componentes/ui/icon";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import type { GuardarReporteEntrada } from "@reportes/contratos/reportes";
import type { ReporteDuplicado } from "@reportes/contratos/reportes";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { listarCatalogoVisible } from "../catalogo/api";
import { listarUniversosVisibles } from "../universos/api";
import { crearReporte, estimarCostoReporte, obtenerVistaPrevia } from "./api";
import { EstimacionCostoReporte } from "./componentes/estimacion-costo-reporte";
import { SelectorRangoFechas } from "./componentes/selector-rango-fechas";
import { TablaColumnasReporte } from "./componentes/tabla-columnas-reporte";
import {
  type ErroresFormularioReporte,
  validarFormularioReporte,
} from "./formulario-reporte";
import { resolverOrigenVisual } from "./resolver-origen";

function fechaLocalIso(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function rangoInicial() {
  const hasta = new Date();
  const desde = new Date(hasta);
  desde.setDate(desde.getDate() - 30);
  return { desde: fechaLocalIso(desde), hasta: fechaLocalIso(hasta) };
}

export function PaginaNuevoReporte() {
  const ubicacion = useLocation();
  const params = new URLSearchParams(ubicacion.search);
  const duplicarData: ReporteDuplicado | null = params.has("nombre")
    ? {
        nombre: params.get("nombre") ?? "",
        descripcion: params.get("descripcion"),
        origenTipo:
          (params.get("origenTipo") as "tabla" | "universo") ?? "tabla",
        origenId: params.get("origenId") ?? "",
        columnas: params.get("columnas")?.split(",").filter(Boolean) ?? [],
        rangoDesde: params.get("rangoDesde") ?? "",
        rangoHasta: params.get("rangoHasta") ?? "",
      }
    : null;
  const fechas = useMemo(rangoInicial, []);
  const [tipoOrigen, setTipoOrigen] = useState<"tabla" | "universo">(
    duplicarData?.origenTipo ?? "tabla",
  );
  const [origenId, setOrigenId] = useState(duplicarData?.origenId ?? "");
  const [columnas, setColumnas] = useState<string[]>(
    duplicarData?.columnas ?? [],
  );
  const [busquedaColumnas, setBusquedaColumnas] = useState("");
  const [nombre, setNombre] = useState(duplicarData?.nombre ?? "");
  const [descripcion, setDescripcion] = useState(
    duplicarData?.descripcion ?? "",
  );
  const [desde, setDesde] = useState(duplicarData?.rangoDesde ?? fechas.desde);
  const [hasta, setHasta] = useState(duplicarData?.rangoHasta ?? fechas.hasta);
  const [errores, setErrores] = useState<ErroresFormularioReporte>({});
  const formularioRef = useRef<HTMLFormElement>(null);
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

  const origen = useMemo(
    () =>
      resolverOrigenVisual({
        tipo: tipoOrigen,
        id: origenId,
        tablas: catalogo.data ?? [],
        universos: universos.data ?? [],
      }),
    [tipoOrigen, origenId, catalogo.data, universos.data],
  );
  const columnasSeleccionadas = useMemo(
    () =>
      [...(origen?.columnasObligatorias ?? []), ...columnas].filter(
        (columna, indice, todas) => todas.indexOf(columna) === indice,
      ),
    [origen?.columnasObligatorias, columnas],
  );

  const origenEntrada = origenId
    ? tipoOrigen === "tabla"
      ? { tipo: "tabla" as const, tablaId: origenId }
      : { tipo: "universo" as const, universoId: origenId }
    : null;
  const vistaPrevia = useQuery({
    queryKey: ["reporte-preview", tipoOrigen, origenId],
    queryFn: () => {
      if (!origenEntrada) throw new Error("Selecciona una fuente");
      return obtenerVistaPrevia(origenEntrada);
    },
    enabled: Boolean(origenEntrada),
  });
  const fuentesDisponibles = useMemo(() => {
    const tablasEnUniversos = new Set(
      (universos.data ?? []).flatMap((universo) =>
        universo.tablas.map((tabla) => tabla.tablaId),
      ),
    );
    return {
      tablas: (catalogo.data ?? []).filter(
        (tabla) => !tablasEnUniversos.has(tabla.id),
      ),
      universos: universos.data ?? [],
    };
  }, [catalogo.data, universos.data]);
  const totalFuentes =
    fuentesDisponibles.tablas.length + fuentesDisponibles.universos.length;
  const entradaEstimacion = useMemo<GuardarReporteEntrada | null>(() => {
    if (
      !origenId ||
      columnasSeleccionadas.length === 0 ||
      !desde ||
      !hasta ||
      desde > hasta
    )
      return null;
    return {
      nombre: nombre.trim() || "Estimación temporal",
      descripcion: descripcion.trim() || null,
      origen:
        tipoOrigen === "tabla"
          ? { tipo: "tabla", tablaId: origenId }
          : { tipo: "universo", universoId: origenId },
      columnas: columnasSeleccionadas,
      rango: { desde, hasta },
    };
  }, [
    columnasSeleccionadas,
    descripcion,
    desde,
    hasta,
    nombre,
    origenId,
    tipoOrigen,
  ]);
  const [entradaEstimacionDebounced, setEntradaEstimacionDebounced] =
    useState<GuardarReporteEntrada | null>(null);
  useEffect(() => {
    if (!entradaEstimacion) {
      setEntradaEstimacionDebounced(null);
      return;
    }
    const temporizador = window.setTimeout(
      () => setEntradaEstimacionDebounced(entradaEstimacion),
      400,
    );
    return () => window.clearTimeout(temporizador);
  }, [entradaEstimacion]);
  const estimacionCosto = useQuery({
    queryKey: ["estimacion-costo-reporte", entradaEstimacionDebounced],
    queryFn: () => {
      if (!entradaEstimacionDebounced)
        throw new Error("La definición del reporte está incompleta");
      return estimarCostoReporte(entradaEstimacionDebounced);
    },
    enabled: Boolean(entradaEstimacionDebounced),
    retry: false,
  });

  const crear = useMutation({
    mutationFn: crearReporte,
    onSuccess: async ({ id }) => {
      await consultas.invalidateQueries({ queryKey: ["reportes"] });
      avisos.mostrarExito(
        "Reporte guardado. Puedes ejecutarlo cuando quieras.",
      );
      await navegar({ to: "/reportes/$id", params: { id } });
    },
    onError: (error: Error) => avisos.mostrarError(error.message),
  });

  const hayCambiosSinGuardar =
    nombre.trim() !== "" ||
    descripcion.trim() !== "" ||
    origenId !== "" ||
    columnas.length > 0 ||
    desde !== fechas.desde ||
    hasta !== fechas.hasta;

  useEffect(() => {
    if (!hayCambiosSinGuardar) return;
    const manejarAntesDeSalir = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", manejarAntesDeSalir);
    return () =>
      window.removeEventListener("beforeunload", manejarAntesDeSalir);
  }, [hayCambiosSinGuardar]);

  if (catalogo.isLoading || universos.isLoading)
    return <EstadoCarga mensaje="Cargando fuentes autorizadas…" />;
  if (catalogo.isError || universos.isError) {
    const error = catalogo.error ?? universos.error;
    return (
      <EstadoError
        mensaje={(error as Error).message}
        onReintentar={() => {
          catalogo.refetch();
          universos.refetch();
        }}
      />
    );
  }

  const limpiarError = (campo: keyof ErroresFormularioReporte) =>
    setErrores((actuales) => {
      if (!actuales[campo]) return actuales;
      const siguientes = { ...actuales };
      delete siguientes[campo];
      return siguientes;
    });

  const seleccionarFuente = (valor: string) => {
    if (!valor) {
      setOrigenId("");
      setColumnas([]);
      limpiarError("columnas");
      return;
    }
    const [tipo, id] = valor.split(":", 2) as ["tabla" | "universo", string];
    setTipoOrigen(tipo);
    setOrigenId(id);
    setColumnas([]);
    limpiarError("origenId");
    limpiarError("columnas");
  };

  const enviar = () => {
    const siguientesErrores = validarFormularioReporte({
      nombre,
      origenId,
      desde,
      hasta,
      columnas: columnasSeleccionadas,
    });
    setErrores(siguientesErrores);
    if (Object.keys(siguientesErrores).length > 0) {
      requestAnimationFrame(() => {
        const primerCampo = formularioRef.current?.querySelector<HTMLElement>(
          '[aria-invalid="true"], [data-error-columnas="true"]',
        );
        primerCampo?.focus();
      });
      return;
    }
    const entrada: GuardarReporteEntrada = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      origen:
        tipoOrigen === "tabla"
          ? { tipo: "tabla", tablaId: origenId }
          : {
              tipo: "universo",
              universoId: origenId,
            },
      columnas: columnasSeleccionadas,
      rango: { desde, hasta },
    };
    crear.mutate(entrada);
  };

  return (
    <PageLayout>
      <PageHeader
        title="Nuevo reporte"
        description="Define qué información necesitas. Podrás ejecutarlo cuando lo desees."
        actions={
          <Button
            variant="outline"
            onClick={() =>
              hayCambiosSinGuardar
                ? confirm("¿Salir sin guardar los cambios?") &&
                  navegar({ to: "/reportes" })
                : navegar({ to: "/reportes" })
            }
          >
            Volver a reportes
          </Button>
        }
      />

      {totalFuentes === 0 ? (
        <EstadoVacio
          icono="db"
          titulo="No tienes fuentes disponibles"
          descripcion="Pide a un administrador que publique una tabla o te asigne un universo antes de crear reportes."
          secundario={
            <Button
              variant="outline"
              onClick={() =>
                hayCambiosSinGuardar
                  ? confirm("¿Salir sin guardar los cambios?") &&
                    navegar({ to: "/reportes" })
                  : navegar({ to: "/reportes" })
              }
            >
              Volver a reportes
            </Button>
          }
        />
      ) : (
        <form
          ref={formularioRef}
          className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_21rem]"
          aria-busy={crear.isPending}
          onSubmit={(evento) => {
            evento.preventDefault();
            enviar();
          }}
        >
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div>
                    <CardTitle>Nombre y fuente</CardTitle>
                    <p className="mt-1 text-sm leading-6 text-ink-500">
                      Identifica el reporte y elige de dónde se obtendrán los
                      datos.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="grid gap-5 md:grid-cols-2">
                <Campo
                  etiqueta="Nombre del reporte"
                  name="nombre"
                  value={nombre}
                  onChange={(evento) => {
                    setNombre(evento.target.value);
                    limpiarError("nombre");
                  }}
                  placeholder="ej. Ventas mensuales por sucursal"
                  ayuda="Usa un nombre que otras personas puedan reconocer fácilmente."
                  error={errores.nombre}
                  required
                />
                <Selector
                  etiqueta="Tipo de fuente"
                  value={origenId ? `${tipoOrigen}:${origenId}` : ""}
                  onChange={(evento) => seleccionarFuente(evento.target.value)}
                  ayuda="Las tablas dentro de universos aparecen solo como universo."
                  error={errores.origenId}
                  required
                >
                  <option value="">Selecciona una fuente…</option>
                  <optgroup label="Tablas publicadas">
                    {fuentesDisponibles.tablas.map((tabla) => (
                      <option key={tabla.id} value={`tabla:${tabla.id}`}>
                        {tabla.alias}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Universos">
                    {fuentesDisponibles.universos.map((universo) => (
                      <option
                        key={universo.id}
                        value={`universo:${universo.id}`}
                      >
                        {universo.nombre}
                      </option>
                    ))}
                  </optgroup>
                </Selector>
                <div className="md:col-span-2">
                  <AreaTexto
                    etiqueta="Descripción"
                    name="descripcion"
                    value={descripcion}
                    onChange={(evento) => setDescripcion(evento.target.value)}
                    placeholder="Explica para qué se utilizará este reporte."
                    ayuda="Opcional. Ayuda a entender el objetivo antes de ejecutarlo."
                    className="min-h-28"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-start gap-3">
                  <div>
                    <CardTitle>Rango de fechas</CardTitle>
                    <p className="mt-1 text-sm leading-6 text-ink-500">
                      Limita la consulta al periodo que realmente necesitas.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <SelectorRangoFechas
                  desde={desde}
                  hasta={hasta}
                  onChange={(rango) => {
                    setDesde(rango.desde);
                    setHasta(rango.hasta);
                    limpiarError("desde");
                    limpiarError("hasta");
                    limpiarError("rango");
                  }}
                  error={errores.rango || errores.desde || errores.hasta}
                />
                {errores.rango && (
                  <p
                    role="alert"
                    className="mt-3 text-sm font-medium text-danger-600"
                  >
                    {errores.rango}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div>
                      <CardTitle>Columnas del resultado</CardTitle>
                      <p className="mt-1 text-sm leading-6 text-ink-500">
                        Selecciona únicamente los campos que aparecerán en el
                        CSV.
                      </p>
                    </div>
                  </div>
                  {origen && (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setColumnas(origen.columnas);
                          limpiarError("columnas");
                        }}
                      >
                        Seleccionar todas
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setColumnas(origen.columnasObligatorias)}
                      >
                        Limpiar opcionales
                      </Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {!origen ? (
                  <EstadoVacio
                    compacto
                    icono="grid"
                    titulo="Primero selecciona una fuente"
                    descripcion="Cuando elijas una tabla o universo, aquí aparecerán sus columnas autorizadas."
                  />
                ) : (
                  <>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-app px-4 py-3 text-sm">
                      <p className="text-ink-600">
                        Fuente:{" "}
                        <strong className="text-ink-900">{origen.alias}</strong>
                      </p>
                      <p className="text-ink-500">
                        Campo de fecha: <code>{origen.campoFecha}</code>
                      </p>
                    </div>
                    <TablaColumnasReporte
                      columnas={origen.columnas.map((nombre) => ({
                        nombre,
                        tipo: "BigQuery",
                      }))}
                      filas={vistaPrevia.data?.filas ?? []}
                      cargando={vistaPrevia.isLoading}
                      error={vistaPrevia.error?.message}
                      seleccionadas={columnasSeleccionadas}
                      obligatorias={origen.columnasObligatorias}
                      busqueda={busquedaColumnas}
                      onBusqueda={setBusquedaColumnas}
                      onAlternar={(nombre) => {
                        if (origen.columnasObligatorias.includes(nombre))
                          return;
                        setColumnas((actuales) =>
                          actuales.includes(nombre)
                            ? actuales.filter((valor) => valor !== nombre)
                            : [...actuales, nombre],
                        );
                        limpiarError("columnas");
                      }}
                    />
                    {errores.columnas && (
                      <p
                        role="alert"
                        className="mt-3 text-sm font-medium text-danger-600"
                      >
                        {errores.columnas}
                      </p>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-24">
            <Card>
              <CardHeader>
                <CardTitle>Resumen</CardTitle>
              </CardHeader>
              <CardContent>
                <dl className="space-y-4 text-sm">
                  <div>
                    <dt className="text-ink-500">Nombre</dt>
                    <dd className="mt-1 font-semibold text-ink-900">
                      {nombre.trim() || "Sin definir"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-ink-500">Fuente</dt>
                    <dd className="mt-1 font-semibold text-ink-900">
                      {origen?.alias ?? "Sin seleccionar"}
                    </dd>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <dt className="text-ink-500">Desde</dt>
                      <dd className="mt-1 font-semibold text-ink-900">
                        {desde}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-ink-500">Hasta</dt>
                      <dd className="mt-1 font-semibold text-ink-900">
                        {hasta}
                      </dd>
                    </div>
                  </div>
                  <div>
                    <dt className="text-ink-500">Columnas seleccionadas</dt>
                    <dd className="mt-1 text-2xl font-semibold text-brand-700">
                      {columnasSeleccionadas.length}
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 border-t border-line-200 pt-5">
                  <p className="mb-3 text-sm font-semibold text-ink-900">
                    Estimación de la consulta
                  </p>
                  <EstimacionCostoReporte
                    estimacion={estimacionCosto.data}
                    cargando={
                      Boolean(entradaEstimacion) &&
                      (!entradaEstimacionDebounced ||
                        estimacionCosto.isLoading ||
                        estimacionCosto.isFetching)
                    }
                    incompleta={!entradaEstimacion}
                    error={
                      estimacionCosto.isError
                        ? (estimacionCosto.error as Error).message
                        : undefined
                    }
                    onReintentar={() => estimacionCosto.refetch()}
                  />
                </div>
                <div className="mt-5 rounded-xl border border-line-200 bg-app p-4 text-xs leading-5 text-ink-500">
                  Guardar este reporte no genera archivos. Podrás ejecutarlo
                  cuando lo necesites.
                </div>
              </CardContent>
            </Card>
            <Button size="lg" className="w-full" disabled={crear.isPending}>
              {crear.isPending ? "Guardando reporte…" : "Guardar reporte"}
            </Button>
          </aside>
        </form>
      )}
    </PageLayout>
  );
}
