import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

export interface ErrorDescriptivo {
  message: string;
  codigo?: string;
}

export function extraerMensajeError(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  if (error && typeof error === "object") {
    try {
      const json = JSON.stringify(error);
      if (json && json !== "{}") return json.slice(0, 1_000);
    } catch {
      // Objeto no serializable; se usa el tipo como referencia.
    }
  }
  return `La operación falló sin detalle (${typeof error}).`;
}

export const clienteConsultas = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});

export function Proveedores({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={clienteConsultas}>
      {children}
    </QueryClientProvider>
  );
}
