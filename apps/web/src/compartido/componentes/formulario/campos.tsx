import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { useId, useState } from "react";

const claseBase =
  "block w-full rounded-lg border border-line-300 bg-surface px-3.5 py-2.5 text-sm text-ink-900 shadow-sm outline-none transition placeholder:text-ink-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:cursor-not-allowed disabled:bg-hover disabled:text-ink-500";
const claseError =
  "border-danger-600 focus:border-danger-600 focus:ring-red-100";

interface MetaCampo {
  etiqueta: string;
  ayuda?: string;
  error?: string;
  mostrasContrasena?: boolean;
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
  type = "text",
  mostrasContrasena,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & MetaCampo) {
  const idGenerado = useId();
  const inputId = id ?? idGenerado;
  const descripcionId = `${inputId}-descripcion`;
  const [mostrarContrasena, setMostrarContrasena] = useState(false);
  const esContrasena = type === "password";
  const tipoActual =
    esContrasena && mostrasContrasena
      ? mostrarContrasena
        ? "text"
        : "password"
      : type;

  return (
    <label
      htmlFor={inputId}
      className="block text-sm font-semibold text-ink-800"
    >
      <span>{etiqueta}</span>
      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={tipoActual}
          className={`${claseBase} ${error ? claseError : ""} ${className}`.trim()}
          aria-invalid={error ? true : undefined}
          aria-describedby={ayuda || error ? descripcionId : undefined}
          {...props}
        />
        {esContrasena && mostrasContrasena && (
          <button
            type="button"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600 focus:outline-none focus:ring-2 focus:ring-brand-100 rounded"
            aria-label={
              mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"
            }
            onClick={() => setMostrarContrasena((v) => !v)}
          >
            {mostrarContrasena ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        )}
      </div>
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
  const inputId = id ?? idGenerado;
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
  const selectId = id ?? idGenerado;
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
