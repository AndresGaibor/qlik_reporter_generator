export type CodigoErrorCompatibilidad =
  | "TIPO_INCOMPATIBLE"
  | "MODO_INCOMPATIBLE"
  | "UBICACION_INCOMPATIBLE"
  | "CAMPO_FECHA_FALTANTE"
  | "CAMPO_FECHA_INVALIDO";

export interface TablaCompatibilidadUniverso {
  id: string;
  alias: string;
  ubicacion: string | null;
  campoFecha: string | null;
  columnas: Array<{ nombre: string; tipo: string; modo: string }>;
}

export interface ResultadoCompatibilidadUniverso {
  compatible: boolean;
  camposComunes: Array<{ nombre: string; tipo: string; modo: string }>;
  errores: Array<{
    codigo: CodigoErrorCompatibilidad;
    mensaje: string;
    campo?: string;
    tablaIds?: string[];
  }>;
}

const TIPOS_FECHA = new Set(["DATE", "DATETIME", "TIMESTAMP"]);

export function validarCompatibilidadUniverso(
  tablas: TablaCompatibilidadUniverso[],
): ResultadoCompatibilidadUniverso {
  if (tablas.length < 2) throw new Error("Se necesitan al menos dos tablas");
  const errores: ResultadoCompatibilidadUniverso["errores"] = [];
  const ubicaciones = new Set(
    tablas.map((tabla) => tabla.ubicacion).filter(Boolean),
  );
  if (ubicaciones.size > 1) {
    errores.push({
      codigo: "UBICACION_INCOMPATIBLE",
      mensaje: "Las fuentes están en ubicaciones de BigQuery diferentes.",
      tablaIds: tablas.map((tabla) => tabla.id),
    });
  }

  for (const tabla of tablas) {
    if (!tabla.campoFecha) {
      errores.push({
        codigo: "CAMPO_FECHA_FALTANTE",
        mensaje: `${tabla.alias} no tiene un campo de fecha configurado.`,
        tablaIds: [tabla.id],
      });
      continue;
    }
    const campo = tabla.columnas.find(
      (columna) => columna.nombre === tabla.campoFecha,
    );
    if (!campo || !TIPOS_FECHA.has(campo.tipo.toUpperCase())) {
      errores.push({
        codigo: "CAMPO_FECHA_INVALIDO",
        mensaje: `El campo de fecha de ${tabla.alias} no es temporal.`,
        campo: tabla.campoFecha,
        tablaIds: [tabla.id],
      });
    }
  }

  const primera = tablas[0];
  const camposComunes: ResultadoCompatibilidadUniverso["camposComunes"] = [];
  for (const columna of primera.columnas) {
    const equivalentes = tablas.map((tabla) =>
      tabla.columnas.find((actual) => actual.nombre === columna.nombre),
    );
    if (equivalentes.some((actual) => !actual)) continue;
    const tipos = new Set(equivalentes.map((actual) => actual?.tipo));
    const modos = new Set(equivalentes.map((actual) => actual?.modo));
    if (tipos.size > 1) {
      errores.push({
        codigo: "TIPO_INCOMPATIBLE",
        mensaje: `El campo ${columna.nombre} tiene tipos diferentes entre las fuentes.`,
        campo: columna.nombre,
        tablaIds: tablas.map((tabla) => tabla.id),
      });
      continue;
    }
    if (modos.size > 1) {
      errores.push({
        codigo: "MODO_INCOMPATIBLE",
        mensaje: `El campo ${columna.nombre} tiene modos diferentes entre las fuentes.`,
        campo: columna.nombre,
        tablaIds: tablas.map((tabla) => tabla.id),
      });
      continue;
    }
    camposComunes.push({
      nombre: columna.nombre,
      tipo: columna.tipo,
      modo: columna.modo,
    });
  }

  return { compatible: errores.length === 0, camposComunes, errores };
}
