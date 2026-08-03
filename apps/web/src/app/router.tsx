import { EstadoRuta } from "@/compartido/componentes/feedback/estado-ruta";
import {
  PaginaLogin,
  PaginaRecuperar,
  PaginaRestablecer,
} from "@/modulos/autenticacion/paginas";
import { PaginaCatalogo } from "@/modulos/catalogo/pagina-catalogo";
import { PaginaDescargas } from "@/modulos/ejecuciones/pagina-descargas";
import { PaginaInicio } from "@/modulos/inicio/pagina-inicio";
import { PaginaDetalleReporte } from "@/modulos/reportes/pagina-detalle-reporte";
import { PaginaNuevoReporte } from "@/modulos/reportes/pagina-nuevo-reporte";
import { PaginaReportes } from "@/modulos/reportes/pagina-reportes";
import { PaginaConfiguracion } from "@/modulos/setup/pagina-configuracion";
import { PaginaSetup } from "@/modulos/setup/pagina-setup";
import { PaginaUniversos } from "@/modulos/universos/pagina-universos";
import { PaginaUsuarios } from "@/modulos/usuarios/pagina-usuarios";
import {
  createRootRoute,
  createRoute,
  createRouter,
  useParams,
} from "@tanstack/react-router";
import { LayoutPrincipal } from "./layout-principal";

const raiz = createRootRoute({
  component: LayoutPrincipal,
  notFoundComponent: () => <EstadoRuta tipo="no-encontrada" />,
  errorComponent: ({ reset }) => (
    <EstadoRuta tipo="error" onReintentar={reset} />
  ),
});
const inicio = createRoute({
  getParentRoute: () => raiz,
  path: "/",
  component: PaginaInicio,
});
const login = createRoute({
  getParentRoute: () => raiz,
  path: "/login",
  component: PaginaLogin,
});
const recuperar = createRoute({
  getParentRoute: () => raiz,
  path: "/recuperar",
  component: PaginaRecuperar,
});
const restablecer = createRoute({
  getParentRoute: () => raiz,
  path: "/restablecer",
  component: PaginaRestablecer,
});
const setup = createRoute({
  getParentRoute: () => raiz,
  path: "/setup",
  component: PaginaSetup,
});
const descargas = createRoute({
  getParentRoute: () => raiz,
  path: "/descargas",
  component: PaginaDescargas,
});
const reportes = createRoute({
  getParentRoute: () => raiz,
  path: "/reportes",
  component: PaginaReportes,
});
const nuevoReporte = createRoute({
  getParentRoute: () => raiz,
  path: "/reportes/nuevo",
  component: PaginaNuevoReporte,
});
const detalle = createRoute({
  getParentRoute: () => raiz,
  path: "/reportes/$id",
  component: function Detalle() {
    const { id } = useParams({ strict: false }) as { id: string };
    return <PaginaDetalleReporte id={id} />;
  },
});
const configuracion = createRoute({
  getParentRoute: () => raiz,
  path: "/configuracion",
  component: PaginaConfiguracion,
});
const catalogo = createRoute({
  getParentRoute: () => raiz,
  path: "/catalogo",
  component: PaginaCatalogo,
});
const universos = createRoute({
  getParentRoute: () => raiz,
  path: "/universos",
  component: PaginaUniversos,
});
const usuarios = createRoute({
  getParentRoute: () => raiz,
  path: "/usuarios",
  component: PaginaUsuarios,
});
const arbol = raiz.addChildren([
  inicio,
  login,
  recuperar,
  restablecer,
  setup,
  reportes,
  nuevoReporte,
  descargas,
  detalle,
  catalogo,
  universos,
  usuarios,
  configuracion,
]);
export const router = createRouter({ routeTree: arbol });
declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
