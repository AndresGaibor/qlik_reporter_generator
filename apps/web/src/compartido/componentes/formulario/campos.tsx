import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useId } from "react";

const claseBase =
  "mt-1.5 block w-full rounded-lg border border-line-300 bg-surface px-3.5 py-2.5 text-sm text-ink-900 shadow-sm outline-none transition placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-hover disabled:text-ink-500";
const claseError =
  "border-danger-600 focus:border-danger-600 focus:ring-red-100";

interface MetaCampo {
  etiqueta: string;
  ayuda?: string;
  error?: string;
}

function DescripcionCampo({
  ayuda,
  error,
  id,
}: {
  ayuda?: string;
  error?: string;
  id: string;
}) {
  if (!ayuda && !error) return null;
  return (
    <span id={id} className="mt-1.5 block text-xs font-normal leading-5">
      {error ? (
        <span role="alert" className="font-medium text-danger-600">
          {error}
        </span>
      ) : (
        <span className="text-ink-500">{ayuda}</span>
      )}
    </span>
  );
}

export function Campo({
  etiqueta,
  ayuda,
  error,
  className = "",
  id,
  name,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & MetaCampo) {
  const idGenerado = useId();
  const inputId = id ?? name ?? idGenerado;
  const descripcionId = `${inputId}-descripcion`;
  return (
    <label
      htmlFor={inputId}
      className="block text-sm font-semibold text-ink-800"
    >
      <span>{etiqueta}</span>
      <input
        id={inputId}
        name={name}
        className={`${claseBase} ${error ? claseError : ""} ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={ayuda || error ? descripcionId : undefined}
        {...props}
      />
      <DescripcionCampo ayuda={ayuda} error={error} id={descripcionId} />
    </label>
  );
}

export function AreaTexto({
  etiqueta,
  ayuda,
  error,
  className = "",
  id,
  name,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & MetaCampo) {
  const idGenerado = useId();
  const inputId = id ?? name ?? idGenerado;
  const descripcionId = `${inputId}-descripcion`;
  return (
    <label
      htmlFor={inputId}
      className="block text-sm font-semibold text-ink-800"
    >
      <span>{etiqueta}</span>
      <textarea
        id={inputId}
        name={name}
        className={`${claseBase} min-h-24 resize-y ${error ? claseError : ""} ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={ayuda || error ? descripcionId : undefined}
        {...props}
      />
      <DescripcionCampo ayuda={ayuda} error={error} id={descripcionId} />
    </label>
  );
}

export function Selector({
  etiqueta,
  ayuda,
  error,
  children,
  className = "",
  id,
  name,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> &
  MetaCampo & {
    children: ReactNode;
  }) {
  const idGenerado = useId();
  const selectId = id ?? name ?? idGenerado;
  const descripcionId = `${selectId}-descripcion`;
  return (
    <label
      htmlFor={selectId}
      className="block text-sm font-semibold text-ink-800"
    >
      <span>{etiqueta}</span>
      <select
        id={selectId}
        name={name}
        className={`${claseBase} ${error ? claseError : ""} ${className}`.trim()}
        aria-invalid={error ? true : undefined}
        aria-describedby={ayuda || error ? descripcionId : undefined}
        {...props}
      >
        {children}
      </select>
      <DescripcionCampo ayuda={ayuda} error={error} id={descripcionId} />
    </label>
  );
}

export function Casilla({
  etiqueta,
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string }) {
  return (
    <label
      className={`flex cursor-pointer items-center gap-3 text-sm font-medium text-ink-700 ${className}`.trim()}
    >
      <input
        type="checkbox"
        className="h-4 w-4 rounded accent-[var(--color-brand-600)]"
        {...props}
      />
      <span>{etiqueta}</span>
    </label>
  );
}
