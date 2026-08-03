import type { IconName } from "@/compartido/componentes/ui/icon";
import type { Rol } from "@reportes/contratos/autenticacion-local";

export type RutaNav =
  | "/"
  | "/reportes"
  | "/reportes/nuevo"
  | "/descargas"
  | "/catalogo"
  | "/universos"
  | "/usuarios"
  | "/configuracion";
export interface ItemNavegacion {
  to: RutaNav;
  etiqueta: string;
  icono: IconName;
  admin?: boolean;
}
export const NAVEGACION: readonly ItemNavegacion[] = [
  { to: "/", etiqueta: "Inicio", icono: "home" },
  { to: "/reportes", etiqueta: "Reportes", icono: "file-text" },
  { to: "/reportes/nuevo", etiqueta: "Nueva consulta", icono: "plus" },
  { to: "/descargas", etiqueta: "Descargas", icono: "cloud" },
  { to: "/catalogo", etiqueta: "Catálogo", icono: "db", admin: true },
  { to: "/universos", etiqueta: "Universos", icono: "grid", admin: true },
  { to: "/usuarios", etiqueta: "Usuarios", icono: "users", admin: true },
  {
    to: "/configuracion",
    etiqueta: "Configuración",
    icono: "gear",
    admin: true,
  },
] as const;
export const navegacionParaRol = (rol: Rol) =>
  NAVEGACION.filter((item) => !item.admin || rol === "admin");
