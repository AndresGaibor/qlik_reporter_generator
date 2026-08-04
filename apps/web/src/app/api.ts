import { clienteApi } from "@/compartido/api/cliente";

export type SaludAplicacion = {
  estado: "ok";
  arquitectura: string;
  proveedor: string;
  worker: {
    estado: "activo" | "degradado" | "caido";
    ultimoLatido: string | null;
    error: string | null;
  };
};

export const obtenerSalud = () => clienteApi.get<SaludAplicacion>("/salud");
