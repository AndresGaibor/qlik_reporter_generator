const CLAVE_ULTIMO_ENTORNO = "qlik-report:ultimo-entorno";

export function leerUltimoEntorno(): string | null {
  try {
    return window.localStorage.getItem(CLAVE_ULTIMO_ENTORNO);
  } catch {
    return null;
  }
}

export function recordarEntorno(tenantQlikId: string): void {
  try {
    window.localStorage.setItem(CLAVE_ULTIMO_ENTORNO, tenantQlikId);
  } catch {
    // Sin almacenamiento el login sigue funcionando con el entorno predeterminado.
  }
}
