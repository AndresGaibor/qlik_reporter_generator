const CANAL_SESION = "qlik-report:sesion";
const CLAVE_EVENTO_SESION = "qlik-report:evento-sesion";

const CODIGOS_CIERRE_LOCAL: Record<string, true> = {
  SESION_REQUERIDA: true,
  SESION_INVALIDA: true,
  CREDENCIALES_QLIK_INVALIDAS: true,
  NO_AUTORIZADO: true,
};

const PREFIJOS_PRIVADOS = [
  "qlik-report:sesion-web-verificada:",
  "qlik_cambio_espacio_pendiente:",
];

export type MotivoCierreSesion = "voluntario" | "caducada";

export interface EventoCierreSesion {
  tipo: "cierre";
  motivo: MotivoCierreSesion;
}

let canal: BroadcastChannel | null = null;

function obtenerCanal(): BroadcastChannel | null {
  if (canal) return canal;
  try {
    if (typeof BroadcastChannel === "undefined") return null;
    canal = new BroadcastChannel(CANAL_SESION);
    return canal;
  } catch {
    return null;
  }
}

function esEventoCierre(valor: unknown): valor is EventoCierreSesion {
  if (!valor || typeof valor !== "object") return false;
  const evento = valor as Partial<EventoCierreSesion>;
  return (
    evento.tipo === "cierre" &&
    (evento.motivo === "voluntario" || evento.motivo === "caducada")
  );
}

function guardarEvento(evento: EventoCierreSesion): void {
  try {
    window.localStorage.setItem(CLAVE_EVENTO_SESION, JSON.stringify(evento));
    window.localStorage.removeItem(CLAVE_EVENTO_SESION);
  } catch {
    // Sin almacenamiento, BroadcastChannel sigue siendo el mecanismo principal.
  }
}

export function correspondeCierreLocal(codigo?: string): boolean {
  return !codigo || CODIGOS_CIERRE_LOCAL[codigo] === true;
}

export function emitirCierreSesion(motivo: MotivoCierreSesion): void {
  const evento: EventoCierreSesion = { tipo: "cierre", motivo };
  obtenerCanal()?.postMessage(evento);
  guardarEvento(evento);
}

export function suscribirCierreSesion(
  alCerrar: (evento: EventoCierreSesion) => void,
): () => void {
  const alMensaje = (evento: MessageEvent) => {
    if (esEventoCierre(evento.data)) alCerrar(evento.data);
  };
  const alAlmacenamiento = (evento: StorageEvent) => {
    if (evento.key !== CLAVE_EVENTO_SESION || !evento.newValue) return;
    try {
      const dato: unknown = JSON.parse(evento.newValue);
      if (esEventoCierre(dato)) alCerrar(dato);
    } catch {
      // Evento ajeno o corrupto.
    }
  };

  const activo = obtenerCanal();
  activo?.addEventListener("message", alMensaje);
  window.addEventListener("storage", alAlmacenamiento);
  return () => {
    activo?.removeEventListener("message", alMensaje);
    window.removeEventListener("storage", alAlmacenamiento);
  };
}

export function limpiarAlmacenamientoPrivado(): void {
  try {
    const claves: string[] = [];
    for (let indice = 0; indice < window.localStorage.length; indice += 1) {
      const clave = window.localStorage.key(indice);
      if (
        clave &&
        PREFIJOS_PRIVADOS.some((prefijo) => clave.startsWith(prefijo))
      )
        claves.push(clave);
    }
    for (const clave of claves) window.localStorage.removeItem(clave);
  } catch {
    // El almacenamiento bloqueado no debe impedir el cierre de la sesión.
  }
}
