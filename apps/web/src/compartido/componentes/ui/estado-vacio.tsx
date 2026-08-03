import type { ReactNode } from "react";
import { useId } from "react";
import { Icon, type IconName } from "./icon";

interface EstadoVacioProps {
  icono: IconName;
  titulo: string;
  descripcion: string;
  accion?: ReactNode;
  secundario?: ReactNode;
  compacto?: boolean;
}

export function EstadoVacio({
  icono,
  titulo,
  descripcion,
  accion,
  secundario,
  compacto = false,
}: EstadoVacioProps) {
  const tituloId = useId();
  return (
    <section
      data-estado-vacio
      aria-labelledby={tituloId}
      className={`rounded-2xl border border-dashed border-line-300 bg-surface text-center shadow-card ${compacto ? "px-5 py-8" : "px-6 py-12 sm:px-10"}`}
    >
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">
        <Icon name={icono} size="md" />
      </span>
      <h2 id={tituloId} className="mt-4 text-lg font-semibold text-ink-900">
        {titulo}
      </h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-ink-500">
        {descripcion}
      </p>
      {(accion || secundario) && (
        <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
          {accion}
          {secundario}
        </div>
      )}
    </section>
  );
}
