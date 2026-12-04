import { Button } from "@/compartido/componentes/ui/button";
import { Input } from "@/compartido/componentes/ui/input";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Pagination } from "@/compartido/componentes/ui/pagination";
import { Select } from "@/compartido/componentes/ui/select";
import { StatusBadge } from "@/compartido/componentes/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/compartido/componentes/ui/table";
import { construirUrlVerAutomatizacionQlik } from "@/compartido/utiles/qlik-urls";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import type {
  DetalleIncidente,
  EstadoIncidente,
  EventoIncidente,
  FiltrosAccesos,
  FiltrosAuditoria,
  FiltrosIncidentes,
  IntentoAutenticacion,
  ResumenIncidentes,
  SeveridadIncidente,
} from "@qlik/contratos/diagnostico";
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  cerrarIncidente,
  ejecutarAccionIncidente,
  listarAccesos,
  listarAuditoria,
  listarIncidentes,
  obtenerAcceso,
  obtenerIncidente,
  obtenerResumenIncidentes,
  reconocerIncidente,
} from "./api";

type Pestana = "incidentes" | "accesos" | "auditoria";

const SERVICIOS = [
  "autenticacion",
  "qlik_oauth",
  "qlik_automate",
  "talend",
  "bigquery",
  "almacenamiento",
  "motor_ejecuciones",
  "aplicacion",
] as const;
const ESTADOS: EstadoIncidente[] = [
  "abierto",
  "reconocido",
  "en_recuperacion",
  "requiere_revision",
  "resuelto",
];
const SEVERIDADES: SeveridadIncidente[] = ["advertencia", "error", "critica"];
const RESULTADOS = [
  "pendiente",
  "exitoso",
  "fallido",
  "denegado",
  "cancelado",
  "expirado",
  "abandonado",
] as const;

export function PaginaCentroDiagnostico() {
  const [pestana, setPestana] = useState<Pestana>("incidentes");
  return (
    <PageLayout>
      <Link
        to="/configuracion"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
      >
        <ArrowLeft className="h-4 w-4" /> Configuración
      </Link>
      <PageHeader
        title="Centro de diagnóstico"
        description="Incidentes operativos, intentos de acceso y auditoría administrativa del tenant autorizado."
      />
      <div
        role="tablist"
        aria-label="Secciones del centro de diagnóstico"
        className="mb-5 flex w-fit gap-1 border-b border-line-200 text-sm"
      >
        {(
          [
            ["incidentes", "Incidentes"],
            ["accesos", "Registro de accesos"],
            ["auditoria", "Auditoría"],
          ] as const
        ).map(([clave, etiqueta]) => (
          <button
            key={clave}
            type="button"
            role="tab"
            aria-selected={pestana === clave}
            onClick={() => setPestana(clave)}
            className={`border-b-2 px-3 py-2 font-semibold transition-colors ${
              pestana === clave
                ? "border-brand-600 text-ink-900"
                : "border-transparent text-ink-500 hover:text-ink-800"
            }`}
          >
            {etiqueta}
          </button>
        ))}
      </div>
      {pestana === "incidentes" && <PanelIncidentes />}
      {pestana === "accesos" && <PanelAccesos />}
      {pestana === "auditoria" && <PanelAuditoria />}
    </PageLayout>
  );
}

function PanelIncidentes() {
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [referencia, setReferencia] = useState(
    () => new URLSearchParams(window.location.search).get("referencia") ?? "",
  );
  const [ejecucionId, setEjecucionId] = useState(
    () => new URLSearchParams(window.location.search).get("ejecucion") ?? "",
  );
  const referenciaDiferida = useDebounced(referencia, 350);
  const [servicio, setServicio] = useState("");
  const [estado, setEstado] = useState("");
  const [severidad, setSeveridad] = useState("");
  const [tenantQlikId, setTenantQlikId] = useState("");
  const [pagina, setPagina] = useState(1);
  const [desde, setDesde] = useState(fechaHaceDias(30));
  const [hasta, setHasta] = useState(fechaHoy());
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const filtros: FiltrosIncidentes = {
    referencia: referenciaDiferida || undefined,
    servicio: (servicio || undefined) as FiltrosIncidentes["servicio"],
    estado: (estado || undefined) as FiltrosIncidentes["estado"],
    severidad: (severidad || undefined) as FiltrosIncidentes["severidad"],
    tenantQlikId: tenantQlikId || undefined,
    ejecucionId: ejecucionId || undefined,
    periodoDesde: desde ? `${desde}T00:00:00.000Z` : undefined,
    periodoHasta: hasta ? `${hasta}T23:59:59.999Z` : undefined,
    pagina,
    tamanoPagina: 25,
  };
  const incidentes = useQuery({
    queryKey: ["diagnostico", "incidentes", filtros],
    queryFn: () => listarIncidentes(filtros),
    retry: false,
  });
  const resumen = useQuery({
    queryKey: [
      "diagnostico",
      "resumen",
      filtros.periodoDesde,
      filtros.periodoHasta,
    ],
    queryFn: () =>
      obtenerResumenIncidentes(filtros.periodoDesde, filtros.periodoHasta),
    retry: false,
  });

  if (seleccionado) {
    return (
      <DetalleIncidentePanel
        id={seleccionado}
        hostQlik={
          sesion.data?.tenantsDisponibles.find(
            (tenant) => tenant.id === tenantQlikId,
          )?.host
        }
        onVolver={() => setSeleccionado(null)}
      />
    );
  }

  const totalPaginas = incidentes.data
    ? Math.max(
        1,
        Math.ceil(incidentes.data.total / incidentes.data.tamanoPagina),
      )
    : 1;

  return (
    <div className="space-y-5">
      <ResumenIncidentesTarjetas resumen={resumen.data} />
      {ejecucionId && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-line-200 bg-app px-3 py-2 text-sm text-ink-600">
          <span className="font-mono text-xs">Ejecución: {ejecucionId}</span>
          <button
            type="button"
            className="font-semibold text-brand-700 hover:underline"
            onClick={() => setEjecucionId("")}
          >
            Quitar filtro
          </button>
        </div>
      )}
      <div className="grid gap-3 rounded-lg border border-line-200 bg-surface p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label
          htmlFor="filtro-referencia"
          className="text-xs font-semibold text-ink-500"
        >
          Referencia
          <Input
            id="filtro-referencia"
            className="mt-1"
            value={referencia}
            onChange={(evento) => {
              setReferencia(evento.target.value);
              setPagina(1);
            }}
            placeholder="INC-…"
          />
        </label>
        <label
          htmlFor="filtro-servicio"
          className="text-xs font-semibold text-ink-500"
        >
          Servicio
          <Select
            id="filtro-servicio"
            className="mt-1 w-full"
            value={servicio}
            onChange={(evento) => {
              setServicio(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos</option>
            {SERVICIOS.map((valor) => (
              <option key={valor} value={valor}>
                {etiquetaServicio(valor)}
              </option>
            ))}
          </Select>
        </label>
        <label
          htmlFor="filtro-estado"
          className="text-xs font-semibold text-ink-500"
        >
          Estado
          <Select
            id="filtro-estado"
            className="mt-1 w-full"
            value={estado}
            onChange={(evento) => {
              setEstado(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos</option>
            {ESTADOS.map((valor) => (
              <option key={valor} value={valor}>
                {etiquetaEstado(valor)}
              </option>
            ))}
          </Select>
        </label>
        <label
          htmlFor="filtro-severidad"
          className="text-xs font-semibold text-ink-500"
        >
          Severidad
          <Select
            id="filtro-severidad"
            className="mt-1 w-full"
            value={severidad}
            onChange={(evento) => {
              setSeveridad(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todas</option>
            {SEVERIDADES.map((valor) => (
              <option key={valor} value={valor}>
                {valor}
              </option>
            ))}
          </Select>
        </label>
        <label
          htmlFor="filtro-tenant"
          className="text-xs font-semibold text-ink-500"
        >
          Tenant
          <Select
            id="filtro-tenant"
            className="mt-1 w-full"
            value={tenantQlikId}
            onChange={(evento) => {
              setTenantQlikId(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos los autorizados</option>
            {sesion.data?.tenantsDisponibles.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.nombre ?? tenant.host}
              </option>
            ))}
          </Select>
        </label>
        <label
          htmlFor="filtro-desde"
          className="text-xs font-semibold text-ink-500"
        >
          Desde
          <Input
            id="filtro-desde"
            className="mt-1"
            type="date"
            value={desde}
            onChange={(evento) => {
              setDesde(evento.target.value);
              setPagina(1);
            }}
          />
        </label>
        <label
          htmlFor="filtro-hasta"
          className="text-xs font-semibold text-ink-500"
        >
          Hasta
          <Input
            id="filtro-hasta"
            className="mt-1"
            type="date"
            value={hasta}
            onChange={(evento) => {
              setHasta(evento.target.value);
              setPagina(1);
            }}
          />
        </label>
      </div>

      {incidentes.isError ? (
        <MensajeError onReintentar={() => void incidentes.refetch()} />
      ) : incidentes.isLoading ? (
        <p className="text-sm text-ink-500">Cargando incidentes…</p>
      ) : incidentes.data?.elementos.length === 0 ? (
        <p className="rounded-lg border border-line-200 bg-surface p-8 text-sm text-ink-500">
          No hay incidentes para los filtros seleccionados.
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Incidente</TableHead>
                <TableHead>Servicio</TableHead>
                <TableHead>Severidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Ocurrencias</TableHead>
                <TableHead>Último evento</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {incidentes.data?.elementos.map((incidente) => (
                <TableRow key={incidente.id}>
                  <TableCell>
                    <p className="font-medium text-ink-900">
                      {incidente.titulo}
                    </p>
                    <p className="font-mono text-xs text-ink-500">
                      {incidente.referencia}
                    </p>
                  </TableCell>
                  <TableCell>{etiquetaServicio(incidente.servicio)}</TableCell>
                  <TableCell>
                    <StatusBadge
                      tono={tonoSeveridad(incidente.severidad)}
                      etiqueta={incidente.severidad}
                    />
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tono={tonoEstado(incidente.estado)}
                      etiqueta={etiquetaEstado(incidente.estado)}
                    />
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {incidente.ocurrencias}
                  </TableCell>
                  <TableCell>
                    {formatearFecha(incidente.ultimaOcurrenciaEn)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSeleccionado(incidente.id)}
                    >
                      Ver detalle
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            currentPage={pagina}
            totalPages={totalPaginas}
            onPageChange={setPagina}
          />
        </>
      )}
    </div>
  );
}

function ResumenIncidentesTarjetas({
  resumen,
}: {
  resumen?: ResumenIncidentes;
}) {
  const tarjetas = [
    ["Abiertos", resumen?.abiertos],
    ["Reconocidos", resumen?.reconocidos],
    ["En recuperación", resumen?.enRecuperacion],
    ["Requiere revisión", resumen?.requiereRevision],
    ["Resueltos en el periodo", resumen?.resueltosEnPeriodo],
  ] as const;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {tarjetas.map(([etiqueta, valor]) => (
        <div
          key={etiqueta}
          className="rounded-lg border border-line-200 bg-surface p-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
            {etiqueta}
          </p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink-900 tabular-nums">
            {valor ?? "—"}
          </p>
        </div>
      ))}
    </div>
  );
}

function DetalleIncidentePanel({
  id,
  tenants,
  onVolver,
}: {
  id: string;
  tenants: Array<{ id: string; host: string }>;
  onVolver: () => void;
}) {
  const cliente = useQueryClient();
  const [motivoCierre, setMotivoCierre] = useState("");
  const [tipoCierre, setTipoCierre] = useState<
    "recuperacion" | "administrativo"
  >("administrativo");
  const [mostrarCierre, setMostrarCierre] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const detalle = useQuery({
    queryKey: ["diagnostico", "incidente", id],
    queryFn: () => obtenerIncidente(id),
    retry: false,
  });
  const reconocer = useMutation({
    mutationFn: () => reconocerIncidente(id),
    onSuccess: () => invalidar(cliente, id),
  });
  const accion = useMutation({
    mutationFn: () => ejecutarAccionIncidente(id, "solicitar_reconciliacion"),
    onSuccess: () => invalidar(cliente, id),
  });
  const cerrar = useMutation({
    mutationFn: () => cerrarIncidente(id, { motivo: motivoCierre, tipoCierre }),
    onSuccess: () => {
      setMostrarCierre(false);
      invalidar(cliente, id);
    },
  });

  if (detalle.isLoading)
    return <p className="text-sm text-ink-500">Cargando incidente…</p>;
  if (detalle.isError || !detalle.data)
    return <MensajeError onReintentar={() => void detalle.refetch()} />;

  const incidente = detalle.data;
  const hostQlik = tenants.find(
    (tenant) => tenant.id === incidente.tenantQlikId,
  )?.host;
  const reconciliacion = incidente.accionesDisponibles.find(
    (accionDisponible) =>
      accionDisponible.accion === "solicitar_reconciliacion",
  );
  const worker = incidente.accionesDisponibles.find(
    (accionDisponible) => accionDisponible.accion === "ver_worker",
  );
  const textoDiagnostico = [
    `Incidente: ${incidente.referencia}`,
    `Título: ${incidente.titulo}`,
    `Servicio: ${incidente.servicio}`,
    `Operación: ${incidente.operacion}`,
    `Código: ${incidente.codigo}`,
    `Categoría: ${incidente.categoria}`,
    `Severidad: ${incidente.severidad}`,
    `Estado: ${incidente.estado}`,
    `Ocurrencias: ${incidente.ocurrencias}`,
    `Primera: ${incidente.primeraOcurrenciaEn}`,
    `Última: ${incidente.ultimaOcurrenciaEn}`,
    `Diagnóstico: ${incidente.explicacion}`,
    ...incidente.causasPosibles.map((causa) => `Causa posible: ${causa}`),
    ...incidente.accionesRecomendadas.map(
      (accionTexto) => `Acción: ${accionTexto}`,
    ),
  ].join("\n");

  return (
    <div className="space-y-5">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-500 hover:text-ink-800"
        onClick={onVolver}
      >
        <ArrowLeft className="h-4 w-4" /> Volver a incidentes
      </button>
      <section className="rounded-lg border border-line-200 bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                tono={tonoSeveridad(incidente.severidad)}
                etiqueta={incidente.severidad}
              />
              <StatusBadge
                tono={tonoEstado(incidente.estado)}
                etiqueta={etiquetaEstado(incidente.estado)}
              />
            </div>
            <h2 className="mt-3 text-xl font-semibold text-ink-900">
              {incidente.titulo}
            </h2>
            <p className="mt-1 font-mono text-xs text-ink-500">
              {incidente.referencia}
            </p>
            <p className="mt-2 text-sm text-ink-500">
              Primera ocurrencia:{" "}
              {formatearFecha(incidente.primeraOcurrenciaEn)} · Última:{" "}
              {formatearFecha(incidente.ultimaOcurrenciaEn)} · Ocurrencias:{" "}
              {incidente.ocurrencias}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(textoDiagnostico)
                  .then(() => setCopiado(true))
                  .catch(() => undefined);
              }}
            >
              <Copy className="h-4 w-4" />
              {copiado ? "Diagnóstico copiado" : "Copiar diagnóstico"}
            </Button>
            {incidente.estado !== "resuelto" && (
              <Button
                size="sm"
                variant="outline"
                disabled={reconocer.isPending}
                onClick={() => reconocer.mutate()}
              >
                <Check className="h-4 w-4" /> Reconocer
              </Button>
            )}
            {reconciliacion && (
              <Button
                size="sm"
                disabled={!reconciliacion.habilitada || accion.isPending}
                title={reconciliacion.motivoNoDisponible ?? undefined}
                onClick={() => accion.mutate()}
              >
                <RefreshCw className="h-4 w-4" /> Solicitar reconciliación
              </Button>
            )}
            {incidente.estado !== "resuelto" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setMostrarCierre((valor) => !valor)}
              >
                Cerrar incidente
              </Button>
            )}
          </div>
        </div>
        {reconciliacion?.motivoNoDisponible && (
          <p className="mt-3 text-sm text-ink-500">
            {reconciliacion.motivoNoDisponible}
          </p>
        )}
        {(reconocer.isError || accion.isError || cerrar.isError) && (
          <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {mensajeDeError(reconocer.error ?? accion.error ?? cerrar.error)}
          </p>
        )}
        {mostrarCierre && (
          <div className="mt-4 space-y-3 rounded-md border border-line-200 bg-app p-3">
            <label
              htmlFor="cierre-motivo"
              className="block text-xs font-semibold text-ink-500"
            >
              Motivo del cierre
              <textarea
                id="cierre-motivo"
                className="mt-1 min-h-20 w-full rounded-md border border-line-300 bg-surface p-2 text-sm text-ink-800"
                value={motivoCierre}
                onChange={(evento) => setMotivoCierre(evento.target.value)}
                placeholder="Explica la evidencia o el motivo administrativo"
              />
            </label>
            <label
              htmlFor="cierre-tipo"
              className="block text-xs font-semibold text-ink-500"
            >
              Tipo de cierre
              <Select
                id="cierre-tipo"
                className="mt-1 w-full"
                value={tipoCierre}
                onChange={(evento) =>
                  setTipoCierre(
                    evento.target.value as "recuperacion" | "administrativo",
                  )
                }
              >
                <option value="administrativo">Cierre administrativo</option>
                <option value="recuperacion">Recuperación verificada</option>
              </Select>
            </label>
            <Button
              size="sm"
              disabled={motivoCierre.trim().length < 5 || cerrar.isPending}
              onClick={() => cerrar.mutate()}
            >
              Confirmar cierre
            </Button>
          </div>
        )}
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <div className="space-y-5">
          <Bloque titulo="Qué ocurrió">
            <p className="text-sm text-ink-700">{incidente.explicacion}</p>
            {incidente.causaConfirmada && (
              <p className="mt-2 text-sm text-ink-700">
                <span className="font-semibold">Causa confirmada:</span>{" "}
                {incidente.causaConfirmada}
              </p>
            )}
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                Posibles causas
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600">
                {incidente.causasPosibles.map((causa) => (
                  <li key={causa}>{causa}</li>
                ))}
              </ul>
            </div>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                Acciones recomendadas
              </p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-600">
                {incidente.accionesRecomendadas.map((accionTexto) => (
                  <li key={accionTexto}>{accionTexto}</li>
                ))}
              </ul>
            </div>
          </Bloque>
          <Bloque titulo="Historial del incidente">
            <LineaTiempo eventos={incidente.eventos} />
          </Bloque>
        </div>
        <div className="space-y-5">
          <Bloque titulo="Contexto">
            <Dato
              etiqueta="Servicio"
              valor={etiquetaServicio(incidente.servicio)}
            />
            <Dato etiqueta="Operación" valor={incidente.operacion} />
            <Dato etiqueta="Etapa" valor={incidente.etapa ?? "No verificada"} />
            <Dato etiqueta="Código" valor={incidente.codigo} mono />
            <Dato
              etiqueta="Recurso"
              valor={
                incidente.entidadTipo
                  ? `${incidente.entidadTipo} ${incidente.entidadId ?? ""}`
                  : "No registrado"
              }
              mono
            />
            <Dato
              etiqueta="Ejecución"
              valor={incidente.ejecucionId ?? "—"}
              mono
            />
            <Dato
              etiqueta="Tenant"
              valor={incidente.tenantQlikId ?? "No determinado"}
              mono
            />
          </Bloque>
          <Bloque titulo="Accesos contextuales">
            <div className="flex flex-wrap gap-2">
              {incidente.ejecucionId && (
                <Link
                  to="/descargas/ejecuciones/$ejecucionId"
                  params={{ ejecucionId: incidente.ejecucionId }}
                  className="text-sm font-semibold text-brand-700 hover:underline"
                >
                  Ver ejecución
                </Link>
              )}
              {worker && hostQlik && incidente.entidadId && (
                <a
                  href={construirUrlVerAutomatizacionQlik(
                    hostQlik,
                    incidente.entidadId,
                    "history",
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline"
                >
                  Ver worker en Qlik <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <Link
                to="/configuracion"
                className="text-sm font-semibold text-brand-700 hover:underline"
              >
                Abrir configuración del tenant
              </Link>
            </div>
          </Bloque>
        </div>
      </section>
    </div>
  );
}

function LineaTiempo({ eventos }: { eventos: EventoIncidente[] }) {
  if (eventos.length === 0)
    return <p className="text-sm text-ink-500">Sin eventos registrados.</p>;
  return (
    <ol className="space-y-3">
      {eventos.map((evento) => (
        <li key={evento.id} className="border-l-2 border-line-200 pl-3">
          <p className="text-sm font-medium text-ink-800">
            {etiquetaEvento(evento.tipo)}
            {evento.resultado ? ` · ${evento.resultado}` : ""}
          </p>
          <p className="text-xs text-ink-500">
            {formatearFecha(evento.creadoEn)}
            {evento.etapa ? ` · ${evento.etapa}` : ""}
            {evento.estadoHttpProveedor
              ? ` · HTTP ${evento.estadoHttpProveedor}`
              : ""}
            {evento.idSolicitud ? ` · solicitud ${evento.idSolicitud}` : ""}
          </p>
        </li>
      ))}
    </ol>
  );
}

function PanelAccesos() {
  const [resultado, setResultado] = useState("");
  const [referencia, setReferencia] = useState("");
  const referenciaDiferida = useDebounced(referencia, 350);
  const [tenantQlikId, setTenantQlikId] = useState("");
  const [pagina, setPagina] = useState(1);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const filtros: FiltrosAccesos = {
    resultado: (resultado || undefined) as FiltrosAccesos["resultado"],
    referencia: referenciaDiferida || undefined,
    tenantQlikId: tenantQlikId || undefined,
    pagina,
    tamanoPagina: 25,
  };
  const accesos = useQuery({
    queryKey: ["diagnostico", "accesos", filtros],
    queryFn: () => listarAccesos(filtros),
    retry: false,
  });
  const detalle = useQuery({
    queryKey: ["diagnostico", "acceso", seleccionado],
    queryFn: () => obtenerAcceso(seleccionado ?? ""),
    retry: false,
    enabled: Boolean(seleccionado),
  });
  const totalPaginas = accesos.data
    ? Math.max(1, Math.ceil(accesos.data.total / accesos.data.tamanoPagina))
    : 1;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-lg border border-line-200 bg-surface p-4 sm:grid-cols-3">
        <label
          htmlFor="acceso-referencia"
          className="text-xs font-semibold text-ink-500"
        >
          Referencia
          <Input
            id="acceso-referencia"
            className="mt-1"
            value={referencia}
            onChange={(evento) => {
              setReferencia(evento.target.value);
              setPagina(1);
            }}
            placeholder="ACC-…"
          />
        </label>
        <label
          htmlFor="acceso-resultado"
          className="text-xs font-semibold text-ink-500"
        >
          Resultado
          <Select
            id="acceso-resultado"
            className="mt-1 w-full"
            value={resultado}
            onChange={(evento) => {
              setResultado(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos</option>
            {RESULTADOS.map((valor) => (
              <option key={valor} value={valor}>
                {valor}
              </option>
            ))}
          </Select>
        </label>
        <label
          htmlFor="acceso-tenant"
          className="text-xs font-semibold text-ink-500"
        >
          Tenant
          <Select
            id="acceso-tenant"
            className="mt-1 w-full"
            value={tenantQlikId}
            onChange={(evento) => {
              setTenantQlikId(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos los autorizados</option>
            {sesion.data?.tenantsDisponibles.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.nombre ?? tenant.host}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {detalle.data && (
        <section className="rounded-lg border border-line-200 bg-surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-xs text-ink-500">
                {detalle.data.referencia}
              </p>
              <p className="mt-1 text-sm font-medium text-ink-800">
                {detalle.data.usuarioNombre ??
                  detalle.data.correoDeclarado ??
                  "Identidad no determinada"}
              </p>
              <p className="mt-1 text-xs text-ink-500">
                {detalle.data.metodo} · {detalle.data.resultado}
                {detalle.data.etapaFallo
                  ? ` · etapa ${detalle.data.etapaFallo}`
                  : ""}
                {detalle.data.codigoError
                  ? ` · ${detalle.data.codigoError}`
                  : ""}
                {detalle.data.estadoHttpProveedor
                  ? ` · HTTP ${detalle.data.estadoHttpProveedor}`
                  : ""}
                {detalle.data.duracionMs != null
                  ? ` · ${detalle.data.duracionMs} ms`
                  : ""}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSeleccionado(null)}
            >
              Cerrar detalle
            </Button>
          </div>
        </section>
      )}

      {accesos.isError ? (
        <MensajeError onReintentar={() => void accesos.refetch()} />
      ) : accesos.isLoading ? (
        <p className="text-sm text-ink-500">Cargando accesos…</p>
      ) : accesos.data?.elementos.length === 0 ? (
        <p className="rounded-lg border border-line-200 bg-surface p-8 text-sm text-ink-500">
          No hay intentos de acceso registrados para los filtros seleccionados.
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Usuario / correo</TableHead>
                <TableHead>Resultado</TableHead>
                <TableHead>Etapa</TableHead>
                <TableHead>Duración</TableHead>
                <TableHead>Referencia</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {accesos.data?.elementos.map((intento) => (
                <TableRow key={intento.id}>
                  <TableCell>{formatearFecha(intento.iniciadoEn)}</TableCell>
                  <TableCell>
                    {intento.usuarioNombre ??
                      intento.correoDeclarado ??
                      "No identificado"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tono={tonoResultado(intento.resultado)}
                      etiqueta={intento.resultado}
                    />
                  </TableCell>
                  <TableCell>{intento.etapaFallo ?? "—"}</TableCell>
                  <TableCell className="tabular-nums">
                    {intento.duracionMs != null
                      ? `${intento.duracionMs} ms`
                      : "—"}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {intento.referencia}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSeleccionado(intento.id)}
                    >
                      Ver detalle
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            currentPage={pagina}
            totalPages={totalPaginas}
            onPageChange={setPagina}
          />
        </>
      )}
    </div>
  );
}

function PanelAuditoria() {
  const [accion, setAccion] = useState("");
  const accionDiferida = useDebounced(accion, 350);
  const [resultado, setResultado] = useState("");
  const [pagina, setPagina] = useState(1);
  const filtros: FiltrosAuditoria = {
    accion: accionDiferida || undefined,
    resultado: (resultado || undefined) as FiltrosAuditoria["resultado"],
    pagina,
    tamanoPagina: 25,
  };
  const auditoria = useQuery({
    queryKey: ["diagnostico", "auditoria", filtros],
    queryFn: () => listarAuditoria(filtros),
    retry: false,
  });
  const totalPaginas = auditoria.data
    ? Math.max(1, Math.ceil(auditoria.data.total / auditoria.data.tamanoPagina))
    : 1;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 rounded-lg border border-line-200 bg-surface p-4 sm:grid-cols-2">
        <label
          htmlFor="auditoria-accion"
          className="text-xs font-semibold text-ink-500"
        >
          Acción
          <Input
            id="auditoria-accion"
            className="mt-1"
            value={accion}
            onChange={(evento) => {
              setAccion(evento.target.value);
              setPagina(1);
            }}
            placeholder="ej. worker.recrear"
          />
        </label>
        <label
          htmlFor="auditoria-resultado"
          className="text-xs font-semibold text-ink-500"
        >
          Resultado
          <Select
            id="auditoria-resultado"
            className="mt-1 w-full"
            value={resultado}
            onChange={(evento) => {
              setResultado(evento.target.value);
              setPagina(1);
            }}
          >
            <option value="">Todos</option>
            <option value="exito">Éxito</option>
            <option value="error">Error</option>
            <option value="denegado">Denegado</option>
          </Select>
        </label>
      </div>
      {auditoria.isError ? (
        <MensajeError onReintentar={() => void auditoria.refetch()} />
      ) : auditoria.isLoading ? (
        <p className="text-sm text-ink-500">Cargando auditoría…</p>
      ) : auditoria.data?.elementos.length === 0 ? (
        <p className="rounded-lg border border-line-200 bg-surface p-8 text-sm text-ink-500">
          No hay eventos de auditoría para los filtros seleccionados.
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Acción</TableHead>
                <TableHead>Entidad</TableHead>
                <TableHead>Usuario</TableHead>
                <TableHead>Resultado</TableHead>
                <TableHead>Solicitud</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditoria.data?.elementos.map((evento) => (
                <TableRow key={evento.id}>
                  <TableCell>{formatearFecha(evento.creadoEn)}</TableCell>
                  <TableCell>{evento.accion}</TableCell>
                  <TableCell>
                    {evento.entidadTipo ?? "—"}
                    {evento.entidadId ? ` · ${evento.entidadId}` : ""}
                  </TableCell>
                  <TableCell>
                    {evento.usuarioNombre ?? evento.usuarioId ?? "Sistema"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tono={
                        evento.resultado === "exito"
                          ? "exito"
                          : evento.resultado === "denegado"
                            ? "neutral"
                            : "error"
                      }
                      etiqueta={evento.resultado}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {evento.idSolicitud ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination
            currentPage={pagina}
            totalPages={totalPaginas}
            onPageChange={setPagina}
          />
        </>
      )}
    </div>
  );
}

function Bloque({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line-200 bg-surface p-5">
      <h3 className="mb-3 text-sm font-semibold text-ink-900">{titulo}</h3>
      {children}
    </section>
  );
}

function Dato({
  etiqueta,
  valor,
  mono = false,
}: {
  etiqueta: string;
  valor: string;
  mono?: boolean;
}) {
  return (
    <p className="mb-2 text-sm text-ink-600">
      <span className="font-semibold text-ink-800">{etiqueta}:</span>{" "}
      <span className={mono ? "break-all font-mono text-xs" : ""}>{valor}</span>
    </p>
  );
}

function MensajeError({ onReintentar }: { onReintentar: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      <span className="inline-flex items-center gap-2">
        <ShieldAlert className="h-4 w-4" /> No se pudo cargar la información.
      </span>
      <Button size="sm" variant="outline" onClick={onReintentar}>
        Reintentar
      </Button>
    </div>
  );
}

function useDebounced(valor: string, esperaMs: number): string {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const temporizador = window.setTimeout(() => setDiferido(valor), esperaMs);
    return () => window.clearTimeout(temporizador);
  }, [valor, esperaMs]);
  return diferido;
}

function etiquetaServicio(servicio: string): string {
  const etiquetas: Record<string, string> = {
    autenticacion: "Autenticación",
    qlik_oauth: "Qlik OAuth",
    qlik_automate: "Qlik Automate",
    talend: "Talend",
    bigquery: "BigQuery",
    almacenamiento: "Almacenamiento",
    motor_ejecuciones: "Motor de ejecuciones",
    aplicacion: "Aplicación",
  };
  return etiquetas[servicio] ?? servicio;
}

function etiquetaEstado(estado: EstadoIncidente): string {
  const etiquetas: Record<EstadoIncidente, string> = {
    abierto: "Abierto",
    reconocido: "Reconocido",
    en_recuperacion: "En recuperación",
    requiere_revision: "Requiere revisión",
    resuelto: "Resuelto",
  };
  return etiquetas[estado];
}

function etiquetaEvento(tipo: EventoIncidente["tipo"]): string {
  const etiquetas: Record<EventoIncidente["tipo"], string> = {
    ocurrencia: "Ocurrencia",
    reconocimiento: "Reconocimiento",
    accion: "Acción administrativa",
    cierre: "Cierre",
    reapertura: "Reapertura",
  };
  return etiquetas[tipo];
}

function tonoSeveridad(severidad: SeveridadIncidente): "error" | "progreso" {
  return severidad === "advertencia" ? "progreso" : "error";
}

function tonoEstado(
  estado: EstadoIncidente,
): "exito" | "error" | "progreso" | "neutral" {
  if (estado === "resuelto") return "exito";
  if (estado === "requiere_revision") return "error";
  if (estado === "reconocido") return "neutral";
  return "progreso";
}

function tonoResultado(
  resultado: IntentoAutenticacion["resultado"],
): "exito" | "error" | "progreso" | "neutral" {
  if (resultado === "exitoso") return "exito";
  if (resultado === "fallido" || resultado === "denegado") return "error";
  if (resultado === "pendiente") return "progreso";
  return "neutral";
}

function formatearFecha(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return new Intl.DateTimeFormat("es-EC", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(fecha);
}

function fechaHoy(): string {
  return new Date().toISOString().slice(0, 10);
}

function fechaHaceDias(dias: number): string {
  return new Date(Date.now() - dias * 86_400_000).toISOString().slice(0, 10);
}

function mensajeDeError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "No se pudo completar la acción administrativa.";
}

function invalidar(cliente: QueryClient, id: string) {
  void cliente.invalidateQueries({ queryKey: ["diagnostico"], exact: false });
  void cliente.invalidateQueries({
    queryKey: ["diagnostico", "incidente", id],
  });
}
