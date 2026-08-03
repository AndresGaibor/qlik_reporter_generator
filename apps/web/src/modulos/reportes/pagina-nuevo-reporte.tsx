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
import type { Granularidad } from "@reportes/contratos/universos";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { listarCatalogoVisible } from "../catalogo/api";
import { listarUniversosVisibles } from "../universos/api";
import { crearReporte } from "./api";
import {
  type ErroresFormularioReporte,
  validarFormularioReporte,
} from "./formulario-reporte";
import { resolverOrigenVisual } from "./resolver-origen";

function fechaIso(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

function rangoInicial() {
  const hasta = new Date();
  const desde = new Date(hasta);
  desde.setUTCDate(desde.getUTCDate() - 30);
  return { desde: fechaIso(desde), hasta: fechaIso(hasta) };
}

function NumeroSeccion({ numero }: { numero: number }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-bold text-white">
      {numero}
    </span>
  );
}

export function PaginaNuevoReporte() {
  const fechas = useMemo(rangoInicial, []);
  const [tipoOrigen, setTipoOrigen] = useState<"tabla" | "universo">("tabla");
  const [origenId, setOrigenId] = useState("");
  const [granularidad, setGranularidad] = useState<Granularidad>("diaria");
  const [columnas, setColumnas] = useState<string[]>([]);
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [desde, setDesde] = useState(fechas.desde);
  const [hasta, setHasta] = useState(fechas.hasta);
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
    if (tipo === "universo") {
      const seleccionado = universos.data?.find(
        (universo) => universo.id === id,
      );
      setGranularidad(seleccionado?.tablas[0]?.granularidad ?? "diaria");
    }
  };

  const enviar = () => {
    const siguientesErrores = validarFormularioReporte({
      nombre,
      origenId,
      desde,
      hasta,
      columnas,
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
              granularidad,
            },
      columnas,
      rango: { desde, hasta },
    };
    crear.mutate(entrada);
  };

  return (
    <PageLayout>
      <PageHeader
        title="Nuevo reporte"
        description="Define qué información necesitas. Guardar esta configuración no ejecuta BigQuery ni consume presupuesto."
        actions={
          <Button asChild variant="outline">
            <Link to="/reportes">Volver a reportes</Link>
          </Button>
        }
      />

      {totalFuentes === 0 ? (
        <EstadoVacio
          icono="db"
          titulo="No tienes fuentes disponibles"
          descripcion="Pide a un administrador que publique una tabla o te asigne un universo antes de crear reportes."
          secundario={
            <Button asChild variant="outline">
              <Link to="/reportes">Volver a reportes</Link>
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
                  <NumeroSeccion numero={1} />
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
                {tipoOrigen === "universo" && origenId && (
                  <Selector
                    etiqueta="Nivel de detalle"
                    value={granularidad}
                    onChange={(evento) => {
                      setGranularidad(evento.target.value as Granularidad);
                      setColumnas([]);
                      limpiarError("columnas");
                    }}
                    ayuda="Diaria muestra más detalle; mensual resume más información."
                  >
                    {granularidades.map((nivel) => (
                      <option key={nivel} value={nivel}>
                        {nivel.charAt(0).toUpperCase() + nivel.slice(1)}
                      </option>
                    ))}
                  </Selector>
                )}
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
                  <NumeroSeccion numero={2} />
                  <div>
                    <CardTitle>Rango de fechas</CardTitle>
                    <p className="mt-1 text-sm leading-6 text-ink-500">
                      Limita la consulta al periodo que realmente necesitas.
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Campo
                    etiqueta="Desde"
                    name="desde"
                    type="date"
                    value={desde}
                    onChange={(evento) => {
                      setDesde(evento.target.value);
                      limpiarError("desde");
                      limpiarError("rango");
                    }}
                    ayuda="Fecha inicial incluida."
                    error={errores.desde}
                    required
                  />
                  <Campo
                    etiqueta="Hasta"
                    name="hasta"
                    type="date"
                    value={hasta}
                    onChange={(evento) => {
                      setHasta(evento.target.value);
                      limpiarError("hasta");
                      limpiarError("rango");
                    }}
                    ayuda="Fecha final incluida."
                    error={errores.hasta}
                    required
                  />
                </div>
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
                    <NumeroSeccion numero={3} />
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
                        onClick={() => setColumnas([])}
                      >
                        Limpiar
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
                    <div
                      data-error-columnas={
                        errores.columnas ? "true" : undefined
                      }
                      tabIndex={errores.columnas ? -1 : undefined}
                      className={`grid max-h-[28rem] gap-2 overflow-y-auto rounded-xl p-1 sm:grid-cols-2 lg:grid-cols-3 ${errores.columnas ? "ring-2 ring-red-100" : ""}`}
                    >
                      {origen.columnas.map((columna) => {
                        const seleccionada = columnas.includes(columna);
                        return (
                          <label
                            key={columna}
                            className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition ${seleccionada ? "border-brand-300 bg-brand-50 text-brand-800" : "border-line-200 bg-surface text-ink-700 hover:border-line-300 hover:bg-hover"}`}
                          >
                            <input
                              type="checkbox"
                              checked={seleccionada}
                              onChange={(evento) => {
                                setColumnas((actuales) =>
                                  evento.target.checked
                                    ? [...actuales, columna]
                                    : actuales.filter(
                                        (valor) => valor !== columna,
                                      ),
                                );
                                limpiarError("columnas");
                              }}
                              className="h-4 w-4 accent-[var(--color-brand-600)]"
                            />
                            <span className="min-w-0 break-all font-mono text-xs">
                              {columna}
                            </span>
                          </label>
                        );
                      })}
                    </div>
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
                      {columnas.length}
                    </dd>
                  </div>
                </dl>
                <div className="mt-5 rounded-xl border border-line-200 bg-app p-4 text-xs leading-5 text-ink-500">
                  Guardar la definición no ejecuta BigQuery. El costo se
                  revisará cuando pulses “Ejecutar reporte”.
                </div>
              </CardContent>
            </Card>
            <Button size="lg" className="w-full" disabled={crear.isPending}>
              {crear.isPending ? "Guardando definición…" : "Guardar definición"}
            </Button>
          </aside>
        </form>
      )}
    </PageLayout>
  );
}
