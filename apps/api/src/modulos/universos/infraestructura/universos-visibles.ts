export function filtrarUniversosVisibles<T extends { permiso: boolean }>(
  universos: T[],
  esAdmin: boolean,
): T[] {
  return esAdmin ? universos : universos.filter((universo) => universo.permiso);
}
