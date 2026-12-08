import { Button } from "@/compartido/componentes/ui/button";
import { EmptyState } from "@/compartido/componentes/ui/empty-state";
import { ErrorState } from "@/compartido/componentes/ui/error-state";
import { Skeleton } from "@/compartido/componentes/ui/skeleton";
import { Loader2, ShieldOff } from "lucide-react";
import type { ReactNode } from "react";

export function SkeletonTabla({ filas = 4 }: { filas?: number }) {
  return (
    <output
      className="overflow-hidden rounded-lg border border-line-200 bg-surface"
      aria-live="polite"
    >
      <span className="sr-only">Cargando resultados…</span>
      {[1, 2, 3, 4, 5, 6].slice(0, filas).map((fila) => (
        <div
          key={`fila-${fila}`}
          className="flex h-14 items-center gap-4 border-b border-line-200 px-5 last:border-b-0"
        >
          <Skeleton className="h-4 w-4" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="ml-auto h-4 w-24" />
        </div>
      ))}
    </output>
  );
}

export function EstadoVacio({
  titulo,
  descripcion,
  icono,
  accion,
}: {
  titulo: string;
  descripcion?: string;
  icono?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <EmptyState
      titulo={titulo}
      descripcion={descripcion}
      icono={icono}
      accion={accion}
    />
  );
}

export function EstadoError({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar: () => void;
}) {
  return (
    <ErrorState
      titulo="No pudimos consultar las descargas"
      descripcion={mensaje}
      onReintentar={onReintentar}
    />
  );
}

export function EstadoAcceso({
  mensaje,
  onVolver,
}: {
  mensaje: string;
  onVolver: () => void;
}) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-6">
      <div className="flex items-start gap-3">
        <ShieldOff
          className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-section-title font-semibold text-amber-900">
            No encontramos este resultado
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-amber-800">{mensaje}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={onVolver}
          >
            Volver a Descargas
          </Button>
        </div>
      </div>
    </div>
  );
}

export function EstadoCargando({
  mensaje = "Consultando archivos…",
}: {
  mensaje?: string;
}) {
  return (
    <output
      className="flex items-center gap-2 py-6 text-sm text-ink-500"
      aria-live="polite"
    >
      <Loader2
        className="h-4 w-4 animate-spin motion-reduce:animate-none"
        aria-hidden="true"
      />
      {mensaje}
    </output>
  );
}
