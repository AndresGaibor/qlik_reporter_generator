import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
const clase =
  "mt-1 block w-full rounded-md border border-line-300 bg-surface px-3 py-2 text-sm text-ink-900 outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-100 disabled:bg-hover";
export function Campo({
  etiqueta,
  ayuda,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  etiqueta: string;
  ayuda?: string;
}) {
  return (
    <label className="block text-sm font-medium text-ink-700">
      <span>{etiqueta}</span>
      <input className={clase} {...props} />
      {ayuda && (
        <span className="mt-1 block text-xs font-normal text-ink-500">
          {ayuda}
        </span>
      )}
    </label>
  );
}
export function AreaTexto({
  etiqueta,
  ayuda,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  etiqueta: string;
  ayuda?: string;
}) {
  return (
    <label className="block text-sm font-medium text-ink-700">
      <span>{etiqueta}</span>
      <textarea className={`${clase} min-h-24`} {...props} />
      {ayuda && (
        <span className="mt-1 block text-xs font-normal text-ink-500">
          {ayuda}
        </span>
      )}
    </label>
  );
}
export function Selector({
  etiqueta,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium text-ink-700">
      <span>{etiqueta}</span>
      <select className={clase} {...props}>
        {children}
      </select>
    </label>
  );
}
export function Casilla({
  etiqueta,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { etiqueta: string }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-ink-700">
      <input
        type="checkbox"
        className="h-4 w-4 accent-[var(--color-brand-600)]"
        {...props}
      />
      {etiqueta}
    </label>
  );
}
