export type OrigenAccesoIdentidad =
  | "identidad_existente"
  | "correo_registrado"
  | "bootstrap_superadmin"
  | "denegado";

/**
 * Una identidad desconocida nunca hereda otra cuenta: sin coincidencia explícita
 * (identidad vinculada o correo pre-registrado) y sin bootstrap de superadmin, se deniega.
 */
export function resolverOrigenAcceso(entrada: {
  tieneIdentidadVinculada: boolean;
  tieneUsuarioPorCorreo: boolean;
  esSuperadminExplicito: boolean;
}): OrigenAccesoIdentidad {
  if (entrada.tieneIdentidadVinculada) return "identidad_existente";
  if (entrada.tieneUsuarioPorCorreo) return "correo_registrado";
  return entrada.esSuperadminExplicito ? "bootstrap_superadmin" : "denegado";
}
