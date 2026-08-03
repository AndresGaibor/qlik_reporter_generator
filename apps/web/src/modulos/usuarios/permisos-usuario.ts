export interface PermisosUsuario {
  tablaIds: string[];
  universoIds: string[];
}

export function alternarPermiso(
  actuales: PermisosUsuario,
  tipo: "tabla" | "universo",
  id: string,
  activo: boolean,
): PermisosUsuario {
  const clave = tipo === "tabla" ? "tablaIds" : "universoIds";
  const valores = actuales[clave];
  const siguientes = activo
    ? [...new Set([...valores, id])]
    : valores.filter((valor) => valor !== id);
  return { ...actuales, [clave]: siguientes };
}
