import { type AnyRoute, createRoute } from "@tanstack/react-router";
import { PaginaLogin } from "./pagina-login";
import { PaginaSesionCerrada } from "./pagina-sesion-cerrada";

export function crearRutasAutenticacion(rutaRaiz: AnyRoute) {
  return [
    createRoute({
      getParentRoute: () => rutaRaiz,
      path: "/login",
      component: PaginaLogin,
    }),
    createRoute({
      getParentRoute: () => rutaRaiz,
      path: "/sesion-cerrada",
      component: PaginaSesionCerrada,
    }),
  ];
}
