export interface DatosValidacionReporte {
  nombre: string;
  origenId: string;
  desde: string;
  hasta: string;
  columnas: string[];
}

export interface ErroresFormularioReporte {
  nombre?: string;
  origenId?: string;
  desde?: string;
  hasta?: string;
  rango?: string;
  columnas?: string;
}

function fechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  return !Number.isNaN(Date.parse(`${valor}T00:00:00Z`));
}

export function validarFormularioReporte(
  datos: DatosValidacionReporte,
): ErroresFormularioReporte {
  const errores: ErroresFormularioReporte = {};
  if (!datos.nombre.trim())
    errores.nombre = "Ingresa un nombre para identificar el reporte.";
  if (!datos.origenId)
    errores.origenId = "Selecciona una fuente de datos autorizada.";
  if (!fechaValida(datos.desde)) errores.desde = "Selecciona la fecha inicial.";
  if (!fechaValida(datos.hasta)) errores.hasta = "Selecciona la fecha final.";
  if (
    fechaValida(datos.desde) &&
    fechaValida(datos.hasta) &&
    datos.desde > datos.hasta
  )
    errores.rango = "La fecha inicial no puede ser posterior a la fecha final.";
  if (datos.columnas.length === 0)
    errores.columnas = "Selecciona al menos una columna para el reporte.";
  return errores;
}
