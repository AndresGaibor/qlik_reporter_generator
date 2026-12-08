import { Inbox } from "lucide-react";
import type { ReactNode } from "react";

export function EmptyState({
  titulo,
  descripcion,
  icono,
  accion,
  accionSecundaria,
}: {
  titulo: string;
  descripcion?: string;
  icono?: ReactNode;
  accion?: ReactNode;
  accionSecundaria?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-line-300 bg-surface p-10 text-center">
      <span className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-app text-ink-400">
        {icono ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </span>
      <h3 className="mt-3 text-card-title font-semibold text-ink-800">
        {titulo}
      </h3>
      {descripcion && (
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">
          {descripcion}
        </p>
      )}
      {(accion || accionSecundaria) && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {accion}
          {accionSecundaria}
        </div>
      )}
    </div>
  );
}
