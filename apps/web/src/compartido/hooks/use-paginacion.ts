import { useCallback, useEffect, useState } from "react";

const ELEMENTOS_POR_PAGINA = 10;

export function usePaginacion<T>(
  lista: T[],
  tamanoPagina = ELEMENTOS_POR_PAGINA,
  paginaInicial = 1,
) {
  const [pagina, setPagina] = useState(() => Math.max(1, paginaInicial));
  const [tamanoPrevio, setTamanoPrevio] = useState(tamanoPagina);

  if (tamanoPagina !== tamanoPrevio) {
    setTamanoPrevio(tamanoPagina);
    setPagina(1);
  }

  const totalPaginas = Math.max(1, Math.ceil(lista.length / tamanoPagina));
  const paginaSegura = Math.min(pagina, totalPaginas);
  const inicio = (paginaSegura - 1) * tamanoPagina;
  const items = lista.slice(inicio, inicio + tamanoPagina);

  useEffect(() => {
    if (pagina > totalPaginas) setPagina(totalPaginas);
  }, [pagina, totalPaginas]);

  const irPagina = useCallback(
    (p: number) => setPagina(Math.max(1, Math.min(p, totalPaginas))),
    [totalPaginas],
  );
  const reset = useCallback(() => setPagina(1), []);

  return {
    paginaActual: paginaSegura,
    totalPaginas,
    elementosPagina: items,
    irPagina,
    reset,
  };
}
