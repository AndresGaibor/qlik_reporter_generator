import { Icon } from "@/compartido/componentes/ui/icon";
import { useEffect, useId, useRef, useState } from "react";

function normalizarTexto(texto: string): string {
  return (texto ?? "")
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
}

export interface OpcionSelect {
  id: string;
  nombre: string;
  tipo?: string;
  espacioNombre?: string;
  badgeAviso?: string;
}

interface SelectBuscableProps {
  opciones: OpcionSelect[];
  valorSeleccionado: string;
  onSeleccionar: (valor: string) => void;
  cargando?: boolean;
  error?: boolean;
  placeholder?: string;
  etiqueta?: string;
  /** Oculta la etiqueta visual; `etiqueta` sigue usándose como nombre accesible. */
  mostrarEtiqueta?: boolean;
  /** Placeholder del input de búsqueda interno */
  searchPlaceholder?: string;
  /** Texto cuando no hay resultados */
  emptyText?: string;
  /** Texto cuando la búsqueda no coincide */
  textoBusquedaSinResultados?: string;
  /** Permite que el valor y las opciones largas ocupen varias líneas. */
  multilinea?: boolean;
  /** Peso visual del valor seleccionado. */
  pesoSeleccion?: "normal" | "medio";
  /** Incluye el valor actual en el nombre accesible del disparador. */
  anunciarValorSeleccionado?: boolean;
  /** Si se muestra la opción "Todos / Limpiar" al inicio de la lista */
  allowClear?: boolean;
  /** Marca el disparador como foco inicial de un diálogo. */
  autoFocusTrigger?: boolean;
}

export function SelectBuscable({
  opciones,
  valorSeleccionado,
  onSeleccionar,
  cargando = false,
  error = false,
  placeholder = "Todos los espacios",
  etiqueta = "Filtrar por espacio",
  mostrarEtiqueta = true,
  searchPlaceholder = "Buscar por nombre...",
  emptyText,
  allowClear = false,
  textoBusquedaSinResultados,
  multilinea = false,
  pesoSeleccion = "medio",
  anunciarValorSeleccionado = false,
  autoFocusTrigger = false,
}: SelectBuscableProps) {
  const [abierto, setAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const contenedorRef = useRef<HTMLDivElement>(null);
  const disparadorRef = useRef<HTMLButtonElement>(null);
  const busquedaRef = useRef<HTMLInputElement>(null);
  const listaId = useId();
  const disparadorId = useId();

  // Cerrar al hacer clic fuera del componente
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(event.target as Node)
      ) {
        setAbierto(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (abierto) busquedaRef.current?.focus();
  }, [abierto]);

  const cerrar = () => {
    setAbierto(false);
    setBusqueda("");
    disparadorRef.current?.focus();
  };

  const moverFocoOpcion = (direccion: 1 | -1) => {
    const opciones = [
      ...(contenedorRef.current?.querySelectorAll<HTMLButtonElement>(
        "[data-opcion-select]",
      ) ?? []),
    ];
    if (opciones.length === 0) return;
    const actual = opciones.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    const siguiente =
      actual < 0
        ? direccion === 1
          ? 0
          : opciones.length - 1
        : (actual + direccion + opciones.length) % opciones.length;
    opciones[siguiente]?.focus();
  };

  const opcionActual = opciones.find((o) => o.id === valorSeleccionado);

  const busquedaNorm = normalizarTexto(busqueda);

  const opcionesFiltradas = opciones.filter(
    (o) =>
      normalizarTexto(o.nombre).includes(busquedaNorm) ||
      normalizarTexto(o.id).includes(busquedaNorm) ||
      normalizarTexto(o.tipo ?? "").includes(busquedaNorm) ||
      normalizarTexto(o.espacioNombre ?? "").includes(busquedaNorm),
  );

  const textoVacio =
    opciones.length === 0
      ? (emptyText ?? "No hay opciones disponibles.")
      : busqueda.trim()
        ? (textoBusquedaSinResultados ??
          `No se encontraron coincidencias para "${busqueda}".`)
        : (emptyText ?? "No hay opciones disponibles.");

  return (
    <div className="relative w-full" ref={contenedorRef}>
      {etiqueta && mostrarEtiqueta && (
        <label
          htmlFor={disparadorId}
          className="block text-sm font-medium text-ink-900 mb-1.5"
        >
          {etiqueta}
        </label>
      )}

      {/* Botón Principal del Select */}
      <button
        id={disparadorId}
        ref={disparadorRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={abierto}
        aria-controls={listaId}
        data-autofocus={autoFocusTrigger ? "" : undefined}
        aria-label={
          anunciarValorSeleccionado && opcionActual
            ? `${etiqueta || placeholder}: ${opcionActual.nombre}`
            : etiqueta || placeholder
        }
        disabled={cargando}
        onClick={() => setAbierto(!abierto)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setAbierto(true);
          }
        }}
        className={`w-full flex items-center justify-between rounded-md border bg-surface cursor-pointer shadow-card text-sm transition-all duration-150 ease-soft ${
          multilinea ? "min-h-10 h-auto py-2" : "h-10"
        } px-3 ${
          abierto
            ? "border-brand-600 ring-2 ring-brand-100 shadow-panel"
            : "border-line-200 hover:border-line-300"
        } ${cargando ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <div
          className={`flex items-center gap-2 min-w-0 ${multilinea ? "" : "truncate"}`}
        >
          {cargando ? (
            <span className="text-ink-400 font-normal">Cargando...</span>
          ) : opcionActual ? (
            <div
              className={`flex items-center gap-2 min-w-0 ${multilinea ? "flex-wrap" : "truncate"}`}
            >
              <span
                className={`${pesoSeleccion === "normal" ? "font-normal" : "font-medium"} text-ink-900 ${multilinea ? "break-words whitespace-normal" : "truncate"}`}
              >
                {opcionActual.nombre}
              </span>
              {opcionActual.tipo &&
                opcionActual.tipo.toLocaleLowerCase() !==
                  opcionActual.nombre.toLocaleLowerCase() && (
                  <span className="text-xs text-ink-400 shrink-0">
                    {opcionActual.tipo}
                  </span>
                )}
              {opcionActual.espacioNombre && !opcionActual.tipo && (
                <span className="text-xs text-ink-400 shrink-0">
                  {opcionActual.espacioNombre}
                </span>
              )}
            </div>
          ) : (
            <span className="text-ink-500 font-normal">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-2 shrink-0">
          <Icon
            name="chev"
            size="sm"
            className={`text-ink-400 transition-transform duration-150 ${abierto ? "rotate-90" : "-rotate-90"}`}
          />
        </div>
      </button>

      {/* Menú Desplegable Buscable */}
      {abierto && (
        <div className="absolute z-50 mt-1.5 w-full bg-surface border border-line-200 rounded-lg shadow-panel overflow-hidden animate-in fade-in duration-100">
          {/* Input de Búsqueda */}
          <div className="p-1.5 border-b border-line-200 bg-app/50 relative">
            <Icon
              name="search"
              size="sm"
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400"
            />
            <input
              type="text"
              ref={busquedaRef}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  cerrar();
                }
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  const opciones = [
                    ...(contenedorRef.current?.querySelectorAll<HTMLButtonElement>(
                      "[data-opcion-select]",
                    ) ?? []),
                  ];
                  const objetivo =
                    e.key === "ArrowDown"
                      ? opciones[0]
                      : opciones[opciones.length - 1];
                  objetivo?.focus();
                }
              }}
              className="h-10 w-full rounded-md border border-line-200 bg-surface pl-8 pr-3 text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none focus:border-brand-600 focus:ring-1 focus:ring-brand-600"
            />
          </div>

          {/* Lista de Opciones */}
          <div
            id={listaId}
            aria-label="Opciones disponibles"
            className="max-h-64 overflow-y-auto space-y-0.5 p-1.5"
          >
            {/* Opción "Todos / Limpiar" sólo si allowClear=true */}
            {allowClear && (
              <button
                type="button"
                data-opcion-select
                onClick={() => {
                  onSeleccionar("");
                  cerrar();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    cerrar();
                  }
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    moverFocoOpcion(e.key === "ArrowDown" ? 1 : -1);
                  }
                }}
                className={`w-full min-h-11 px-3 py-2.5 text-left text-sm flex items-center justify-between rounded-md cursor-pointer transition-colors ${
                  !valorSeleccionado
                    ? "bg-brand-50 font-semibold text-brand-700"
                    : "text-ink-700 hover:bg-hover"
                }`}
              >
                <span className="flex items-center gap-2">{placeholder}</span>
                {!valorSeleccionado && (
                  <Icon name="check" size="sm" className="text-brand-600" />
                )}
              </button>
            )}

            {opcionesFiltradas.length > 0 ? (
              opcionesFiltradas.map((opcion) => {
                const esSeleccionado = opcion.id === valorSeleccionado;
                return (
                  <button
                    type="button"
                    data-opcion-select
                    key={opcion.id}
                    onClick={() => {
                      onSeleccionar(opcion.id);
                      cerrar();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.preventDefault();
                        e.stopPropagation();
                        cerrar();
                      }
                    }}
                    className={`w-full min-h-11 px-3 py-2.5 text-left text-sm flex items-center justify-between rounded-md cursor-pointer transition-colors ${
                      esSeleccionado
                        ? "bg-brand-50 font-semibold text-brand-700"
                        : "text-ink-700 hover:bg-hover hover:text-ink-900"
                    }`}
                  >
                    <div
                      className={`flex flex-col min-w-0 ${multilinea ? "" : "truncate"}`}
                    >
                      <div
                        className={`flex items-center gap-2 ${multilinea ? "flex-wrap" : "truncate"}`}
                      >
                        <span
                          className={
                            multilinea
                              ? "whitespace-normal break-words"
                              : "truncate"
                          }
                        >
                          {opcion.nombre}
                        </span>
                        {opcion.badgeAviso && (
                          <span className="text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full shrink-0">
                            Aviso: {opcion.badgeAviso}
                          </span>
                        )}
                        {opcion.tipo &&
                          opcion.tipo.toLocaleLowerCase() !==
                            opcion.nombre.toLocaleLowerCase() && (
                            <span className="text-xs text-ink-400 shrink-0">
                              {opcion.tipo}
                            </span>
                          )}
                      </div>
                      {opcion.espacioNombre && (
                        <span className="text-xs text-ink-500 truncate">
                          {opcion.espacioNombre}
                        </span>
                      )}
                    </div>
                    {esSeleccionado && (
                      <Icon
                        name="check"
                        size="sm"
                        className="text-brand-600 shrink-0 ml-2"
                      />
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-3 py-4 text-xs text-center text-ink-500">
                {textoVacio}
              </div>
            )}
          </div>
        </div>
      )}

      {error && (
        <span className="mt-1 block text-xs text-danger-600">
          No se pudieron cargar las opciones.
        </span>
      )}
    </div>
  );
}
