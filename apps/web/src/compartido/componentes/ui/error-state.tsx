import { AlertCircle } from "lucide-react";
import { Button } from "./button";

export function ErrorState({
  titulo = "No pudimos consultar la información",
  descripcion,
  onReintentar,
  informacionTecnica,
}: {
  titulo?: string;
  descripcion?: string;
  onReintentar?: () => void;
  informacionTecnica?: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-danger-200 bg-danger-50 p-5"
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0 text-danger-700"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h2 className="text-section-title font-semibold text-danger-800">
            {titulo}
          </h2>
          {descripcion && (
            <p className="mt-1 text-sm text-danger-700">{descripcion}</p>
          )}
          {informacionTecnica && (
            <pre className="mt-2 max-h-40 overflow-auto rounded border border-danger-200 bg-surface p-2 font-mono text-technical text-danger-800">
              {informacionTecnica}
            </pre>
          )}
          {onReintentar && (
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={onReintentar}
            >
              Reintentar
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
