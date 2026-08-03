interface BadgeEstadoProps {
  estado: string;
  etiqueta?: string;
}

const ESTADOS: Record<
  string,
  { etiqueta: string; tono: string; clase: string }
> = {
  completada: {
    etiqueta: "Completada",
    tono: "exito",
    clase: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  publicada: {
    etiqueta: "Publicada",
    tono: "exito",
    clase: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  activa: {
    etiqueta: "Activa",
    tono: "exito",
    clase: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  activo: {
    etiqueta: "Activo",
    tono: "exito",
    clase: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  procesando: {
    etiqueta: "Procesando",
    tono: "info",
    clase: "bg-blue-50 text-blue-700 ring-blue-200",
  },
  pendiente: {
    etiqueta: "Pendiente",
    tono: "advertencia",
    clase: "bg-amber-50 text-amber-700 ring-amber-200",
  },
  fallida: {
    etiqueta: "Fallida",
    tono: "error",
    clase: "bg-red-50 text-red-700 ring-red-200",
  },
  inactiva: {
    etiqueta: "Inactiva",
    tono: "neutral",
    clase: "bg-slate-100 text-slate-600 ring-slate-200",
  },
  desactivado: {
    etiqueta: "Desactivado",
    tono: "neutral",
    clase: "bg-slate-100 text-slate-600 ring-slate-200",
  },
  borrador: {
    etiqueta: "Borrador",
    tono: "neutral",
    clase: "bg-slate-100 text-slate-600 ring-slate-200",
  },
};

export function BadgeEstado({ estado, etiqueta }: BadgeEstadoProps) {
  const clave = estado.toLowerCase();
  const visual = ESTADOS[clave] ?? {
    etiqueta: estado,
    tono: "neutral",
    clase: "bg-slate-100 text-slate-600 ring-slate-200",
  };
  return (
    <span
      data-badge-estado
      data-tono={visual.tono}
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${visual.clase}`}
    >
      {etiqueta ?? visual.etiqueta}
    </span>
  );
}
