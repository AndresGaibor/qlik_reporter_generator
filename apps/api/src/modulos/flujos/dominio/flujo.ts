export interface Flujo {
  id: string;
  appId?: string;
  nombre: string;
  espacioId?: string;
  espacioNombre: string;
  espacioTipo?: "personal" | "compartido" | "desconocido";
  propietarioId?: string;
  creadorId?: string;
  creadoEn?: string;
  modificadoEn?: string;
}
