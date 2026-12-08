import { useContextoVista } from "@/app/contexto-vista";
import { Button } from "@/compartido/componentes/ui/button";
import { ErrorState } from "@/compartido/componentes/ui/error-state";
import { Input } from "@/compartido/componentes/ui/input";
import { PageHeader } from "@/compartido/componentes/ui/page-header";
import { PageLayout } from "@/compartido/componentes/ui/page-layout";
import { Select } from "@/compartido/componentes/ui/select";
import { Skeleton } from "@/compartido/componentes/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/compartido/componentes/ui/table";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { useTenantActivo } from "@/compartido/hooks/use-tenant-activo";
import { obtenerSesion } from "@/modulos/autenticacion/api";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { listarDescargasAdministracion } from "./api";
import { EstadoAcceso, EstadoVacio } from "./componentes/estado-descarga";
import { presentarEstadoAdministracion } from "./presentacion-administracion";
import { formatearFechaISO } from "./presentacion-ejecucion";

type EstadoFiltro =
  | "todos"
  | "disponibles"
  | "incompletos"
  | "activas"
  | "fallidas"
  | "canceladas"
  | "sin_registros"
  | "eliminadas";
type PeriodoFiltro = "todas" | "7" | "30" | "90";
type OrdenFiltro = "recientes" | "antiguas";

interface EnlaceAdministracion {
  to: "/descargas/ejecuciones/$ejecucionId";
  params: { ejecucionId: string };
  search: {
    admin: string;
    q: string;
    estado: EstadoFiltro;
    usuario: string;
    periodo: PeriodoFiltro;
    orden: OrdenFiltro;
    pagina: string;
  };
}

interface Filtros {
  q: string;
  estado: EstadoFiltro;
  usuario: string;
  periodo: PeriodoFiltro;
  orden: OrdenFiltro;
  pagina: number;
}

const FILTROS_INICIALES: Filtros = {
  q: "",
  estado: "todos",
  usuario: "todos",
  periodo: "todas",
  orden: "recientes",
  pagina: 1,
};

const ESTADOS: Array<{ value: EstadoFiltro; label: string }> = [
  { value: "todos", label: "Todos" },
  { value: "disponibles", label: "Archivos disponibles" },
  { value: "incompletos", label: "Resultados incompletos" },
  { value: "activas", label: "Activas" },
  { value: "fallidas", label: "Fallidas" },
  { value: "canceladas", label: "Canceladas" },
  { value: "sin_registros", label: "Sin registros" },
  { value: "eliminadas", label: "Archivos eliminados" },
];

const PERIODOS: Array<{ value: PeriodoFiltro; label: string }> = [
  { value: "todas", label: "Todas las fechas" },
  { value: "7", label: "Últimos 7 días" },
  { value: "30", label: "Últimos 30 días" },
  { value: "90", label: "Últimos 90 días" },
];

const TONOS = {
  exito: "bg-emerald-500",
  error: "bg-red-500",
  progreso: "bg-amber-500",
  neutral: "bg-ink-300",
} as const;

const POR_PAGINA = 25;

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

function leerFiltros(search: Record<string, unknown>): Filtros {
  const estado = texto(search.estado) as EstadoFiltro;
  const periodo = texto(search.periodo) as PeriodoFiltro;
  const orden = texto(search.orden) as OrdenFiltro;
  const pagina = Number.parseInt(texto(search.pagina), 10);
  return {
    q: texto(search.q),
    estado: ESTADOS.some((item) => item.value === estado) ? estado : "todos",
    usuario: texto(search.usuario) || "todos",
    periodo: PERIODOS.some((item) => item.value === periodo)
      ? periodo
      : "todas",
    orden: orden === "antiguas" ? "antiguas" : "recientes",
    pagina: Number.isFinite(pagina) && pagina > 0 ? pagina : 1,
  };
}

function normalizar(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
}

function coincideEstado(
  ejecucion: ResumenDescargaEjecucion,
  filtro: EstadoFiltro,
): boolean {
  const resultado = ejecucion.resultado?.estado;
  switch (filtro) {
    case "disponibles":
      return resultado === "disponible";
    case "incompletos":
      return resultado === "error_parcial";
    case "activas":
      return (
        ["preparando", "iniciada", "cancelando"].includes(ejecucion.estado) ||
        resultado === "pendiente"
      );
    case "fallidas":
      return ejecucion.estado === "error" || ejecucion.estado === "fallida";
    case "canceladas":
      return ejecucion.estado === "detenida";
    case "sin_registros":
      return resultado === "sin_archivos";
    case "eliminadas":
      return resultado === "eliminado";
    default:
      return true;
  }
}

function enlaceAdministracion(
  ejecucionId: string,
  filtros: Filtros,
  pagina: number,
): EnlaceAdministracion {
  return {
    to: "/descargas/ejecuciones/$ejecucionId" as const,
    params: { ejecucionId },
    search: {
      admin: "1",
      q: filtros.q,
      estado: filtros.estado,
      usuario: filtros.usuario,
      periodo: filtros.periodo,
      orden: filtros.orden,
      pagina: String(pagina),
    },
  };
}

export function PaginaAdministracionDescargas() {
  const { esAdmin, modoUsuarioFinal } = useContextoVista();
  const { tenant } = useTenantActivo();
  const navegar = useNavigate();
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const [filtros, setFiltros] = useState<Filtros>(() => leerFiltros(search));
  const sesion = useQuery({
    queryKey: ["sesion"],
    queryFn: obtenerSesion,
    retry: false,
  });
  const puedeAdministrar = esAdmin && !modoUsuarioFinal;
  const consulta = useQuery({
    queryKey: [
      "descargas",
      "administracion",
      tenant?.id,
      sesion.data?.usuario?.id,
    ],
    queryFn: listarDescargasAdministracion,
    enabled: puedeAdministrar && Boolean(tenant?.id),
    retry: false,
  });

  useEffect(() => {
    void navegar({
      to: "/descargas/administracion",
      search: {
        q: filtros.q.trim() || undefined,
        estado: filtros.estado === "todos" ? undefined : filtros.estado,
        usuario: filtros.usuario === "todos" ? undefined : filtros.usuario,
        periodo: filtros.periodo === "todas" ? undefined : filtros.periodo,
        orden: filtros.orden === "recientes" ? undefined : filtros.orden,
        pagina: filtros.pagina > 1 ? String(filtros.pagina) : undefined,
      },
      replace: true,
    });
  }, [filtros, navegar]);

  const datos = consulta.data ?? [];
  const hoy = Date.now();
  const usuarios = useMemo(
    () =>
      [...new Set(datos.map((item) => item.propietarioCorreo).filter(Boolean))]
        .map((correo) => correo as string)
        .sort((a, b) => a.localeCompare(b, "es")),
    [datos],
  );
  const sinPropietario = useMemo(
    () => datos.some((item) => !item.propietarioCorreo),
    [datos],
  );

  const filtrados = useMemo(() => {
    const consultaNormalizada = normalizar(filtros.q.trim());
    const dias = filtros.periodo === "todas" ? null : Number(filtros.periodo);
    return datos
      .filter((item) => {
        if (consultaNormalizada) {
          const textoBuscable = normalizar(
            `${item.reporteNombre} ${item.propietarioCorreo ?? ""}`,
          );
          if (!textoBuscable.includes(consultaNormalizada)) return false;
        }
        if (filtros.usuario === "__sin__" && item.propietarioCorreo)
          return false;
        if (
          filtros.usuario !== "todos" &&
          filtros.usuario !== "__sin__" &&
          item.propietarioCorreo !== filtros.usuario
        )
          return false;
        if (!coincideEstado(item, filtros.estado)) return false;
        if (dias != null) {
          const creado = new Date(item.creadoEn).getTime();
          if (!Number.isFinite(creado) || creado < hoy - dias * 86_400_000) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const fechaA = new Date(a.creadoEn).getTime();
        const fechaB = new Date(b.creadoEn).getTime();
        const comparacion = fechaA - fechaB;
        if (comparacion !== 0) {
          return filtros.orden === "recientes" ? -comparacion : comparacion;
        }
        return a.id.localeCompare(b.id);
      });
  }, [datos, filtros, hoy]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const paginaActual = Math.min(filtros.pagina, totalPaginas);
  const visibles = filtrados.slice(
    (paginaActual - 1) * POR_PAGINA,
    paginaActual * POR_PAGINA,
  );
  const hayFiltros =
    Boolean(filtros.q.trim()) ||
    filtros.estado !== "todos" ||
    filtros.usuario !== "todos" ||
    filtros.periodo !== "todas";
  const limpiar = () => setFiltros(FILTROS_INICIALES);
  const cambiar = (cambio: Partial<Filtros>) =>
    setFiltros((actual) => ({ ...actual, ...cambio, pagina: 1 }));

  if (!puedeAdministrar) {
    return (
      <PageLayout>
        <PageHeader title="Administración de descargas" />
        <EstadoAcceso
          mensaje="No tienes permisos administrativos para consultar este almacenamiento."
          onVolver={() => void navegar({ to: "/descargas" })}
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <PageHeader
        title="Administración de descargas"
        actions={
          <Tooltip contenido="Vuelve a Descargas.">
            <Button asChild variant="outline" size="sm">
              <Link to="/descargas">Volver a Descargas</Link>
            </Button>
          </Tooltip>
        }
      />

      <section aria-label="Filtros de ejecuciones" className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <label
            htmlFor="admin-buscar"
            className="flex min-w-[260px] max-w-[560px] flex-1 flex-col gap-1 text-[12px] font-medium text-ink-500"
          >
            Buscar
            <Input
              id="admin-buscar"
              type="search"
              value={filtros.q}
              disabled={consulta.isLoading}
              placeholder="Buscar reporte, usuario o correo"
              onChange={(evento) => cambiar({ q: evento.target.value })}
            />
          </label>
          <label
            htmlFor="admin-usuario"
            className="flex w-fit flex-col gap-1 whitespace-nowrap text-[12px] font-medium text-ink-500"
          >
            Usuario
            <Select
              id="admin-usuario"
              className="w-[240px]"
              value={filtros.usuario}
              disabled={consulta.isLoading}
              onChange={(evento) => cambiar({ usuario: evento.target.value })}
            >
              <option value="todos">Todos</option>
              {usuarios.map((correo) => (
                <option key={correo} value={correo}>
                  {correo}
                </option>
              ))}
              {sinPropietario && (
                <option value="__sin__">Sin identificar</option>
              )}
            </Select>
          </label>
          <label
            htmlFor="admin-estado"
            className="flex w-fit flex-col gap-1 whitespace-nowrap text-[12px] font-medium text-ink-500"
          >
            Estado
            <Select
              id="admin-estado"
              className="w-[210px]"
              value={filtros.estado}
              disabled={consulta.isLoading}
              onChange={(evento) =>
                cambiar({ estado: evento.target.value as EstadoFiltro })
              }
            >
              {ESTADOS.map((estado) => (
                <option key={estado.value} value={estado.value}>
                  {estado.label}
                </option>
              ))}
            </Select>
          </label>
          <label
            htmlFor="admin-periodo"
            className="flex w-fit flex-col gap-1 whitespace-nowrap text-[12px] font-medium text-ink-500"
          >
            Período
            <Select
              id="admin-periodo"
              className="w-[170px]"
              value={filtros.periodo}
              disabled={consulta.isLoading}
              onChange={(evento) =>
                cambiar({ periodo: evento.target.value as PeriodoFiltro })
              }
            >
              {PERIODOS.map((periodo) => (
                <option key={periodo.value} value={periodo.value}>
                  {periodo.label}
                </option>
              ))}
            </Select>
          </label>
          <label
            htmlFor="admin-orden"
            className="flex w-fit flex-col gap-1 whitespace-nowrap text-[12px] font-medium text-ink-500"
          >
            Ordenar
            <Select
              id="admin-orden"
              className="w-[160px]"
              value={filtros.orden}
              disabled={consulta.isLoading}
              onChange={(evento) =>
                cambiar({ orden: evento.target.value as OrdenFiltro })
              }
            >
              <option value="recientes">Más recientes</option>
              <option value="antiguas">Más antiguas</option>
            </Select>
          </label>
          {hayFiltros && !(datos.length > 0 && filtrados.length === 0) && (
            <Button variant="ghost" size="sm" onClick={limpiar}>
              Limpiar filtros
            </Button>
          )}
        </div>
      </section>

      {consulta.isError && datos.length > 0 && (
        <output className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>
            No se pudieron actualizar las ejecuciones. Se muestran los últimos
            datos disponibles.
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void consulta.refetch()}
          >
            Reintentar
          </Button>
        </output>
      )}

      {consulta.isLoading ? (
        <TablaCargando />
      ) : consulta.isError && datos.length === 0 ? (
        <ErrorState
          titulo="No se pudieron cargar las ejecuciones"
          descripcion="La consulta no se completó."
          onReintentar={() => void consulta.refetch()}
        />
      ) : datos.length === 0 ? (
        <EstadoVacio
          titulo="No hay ejecuciones de otros usuarios"
          descripcion="Cuando otros usuarios generen resultados aparecerán aquí."
        />
      ) : filtrados.length === 0 ? (
        <EstadoVacio
          titulo="No hay ejecuciones para estos filtros"
          descripcion="Ajusta la búsqueda o el estado seleccionado."
          accion={
            <Button variant="outline" onClick={limpiar}>
              Limpiar filtros
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          <Table aria-label="Ejecuciones de otros usuarios">
            <TableHeader>
              <TableRow>
                <TableHead
                  className="w-[30%]"
                  style={{ textTransform: "none" }}
                >
                  Reporte
                </TableHead>
                <TableHead
                  className="w-[22%]"
                  style={{ textTransform: "none" }}
                >
                  Usuario
                </TableHead>
                <TableHead
                  className="w-[16%]"
                  style={{ textTransform: "none" }}
                >
                  Ejecución
                </TableHead>
                <TableHead
                  className="w-[18%]"
                  style={{ textTransform: "none" }}
                >
                  Estado
                </TableHead>
                <TableHead
                  className="w-[14%] text-right"
                  style={{ textTransform: "none" }}
                >
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibles.map((ejecucion) => {
                const estado = presentarEstadoAdministracion(ejecucion);
                return (
                  <TableRow key={ejecucion.id}>
                    <TableCell className="align-top">
                      <p className="break-words font-medium text-ink-800">
                        {ejecucion.reporteNombre}
                      </p>
                    </TableCell>
                    <TableCell className="align-top text-[13px] text-ink-600">
                      <span className="break-words">
                        {ejecucion.propietarioCorreo ||
                          "Usuario sin identificar"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap align-top text-[13px] text-ink-500">
                      {formatearFechaISO(ejecucion.creadoEn)}
                    </TableCell>
                    <TableCell className="align-top">
                      <span className="inline-flex items-center gap-2 text-[13px] text-ink-700">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${TONOS[estado.tono]}`}
                        />
                        {estado.etiqueta}
                      </span>
                    </TableCell>
                    <TableCell className="align-top text-right">
                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="whitespace-nowrap"
                      >
                        <Link
                          {...enlaceAdministracion(
                            ejecucion.id,
                            filtros,
                            paginaActual,
                          )}
                        >
                          {estado.accion}
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-500">
            <p>
              {(paginaActual - 1) * POR_PAGINA + 1}–
              {Math.min(paginaActual * POR_PAGINA, filtrados.length)} de{" "}
              {filtrados.length} ejecuciones
            </p>
            {totalPaginas > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={paginaActual <= 1}
                  onClick={() =>
                    setFiltros((actual) => ({
                      ...actual,
                      pagina: Math.max(1, actual.pagina - 1),
                    }))
                  }
                >
                  Anterior
                </Button>
                <span>
                  Página {paginaActual} de {totalPaginas}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={paginaActual >= totalPaginas}
                  onClick={() =>
                    setFiltros((actual) => ({
                      ...actual,
                      pagina: Math.min(totalPaginas, actual.pagina + 1),
                    }))
                  }
                >
                  Siguiente
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </PageLayout>
  );
}

function TablaCargando() {
  return (
    <Table aria-hidden="true">
      <TableHeader>
        <TableRow>
          {["Reporte", "Usuario", "Ejecución", "Estado", "Acciones"].map(
            (columna) => (
              <TableHead key={columna} style={{ textTransform: "none" }}>
                {columna}
              </TableHead>
            ),
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {[1, 2, 3, 4, 5, 6].map((fila) => (
          <TableRow key={fila}>
            <TableCell colSpan={5}>
              <Skeleton className="h-8 w-full" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
