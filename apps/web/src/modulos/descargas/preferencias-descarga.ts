export const CLAVE_PREFERENCIAS_DESCARGA = "qlik.descargas.preferencias.v1";

export interface PreferenciasDescarga {
  formato: "csv" | "xlsx";
  distribucionCsv: "unico" | "dividir";
  distribucionExcel: "unico" | "dividir";
  maximoCsv: number;
  maximoExcel: number;
}

export const PREFERENCIAS_DESCARGA_INICIALES: PreferenciasDescarga = {
  formato: "csv",
  distribucionCsv: "dividir",
  distribucionExcel: "dividir",
  maximoCsv: 1_000_000,
  maximoExcel: 1_000_000,
};

export function leerPreferenciasDescarga(): PreferenciasDescarga {
  try {
    const valor = JSON.parse(
      localStorage.getItem(CLAVE_PREFERENCIAS_DESCARGA) ?? "",
    );
    return {
      formato: valor.formato === "xlsx" ? "xlsx" : "csv",
      distribucionCsv:
        (valor.distribucionCsv ?? valor.distribucion) === "unico"
          ? "unico"
          : "dividir",
      distribucionExcel:
        (valor.distribucionExcel ?? valor.distribucion) === "unico"
          ? "unico"
          : "dividir",
      maximoCsv:
        Number.isSafeInteger(valor.maximoCsv) && valor.maximoCsv > 0
          ? valor.maximoCsv
          : PREFERENCIAS_DESCARGA_INICIALES.maximoCsv,
      maximoExcel:
        Number.isSafeInteger(valor.maximoExcel) && valor.maximoExcel > 0
          ? Math.min(valor.maximoExcel, 1_048_575)
          : PREFERENCIAS_DESCARGA_INICIALES.maximoExcel,
    };
  } catch {
    return { ...PREFERENCIAS_DESCARGA_INICIALES };
  }
}

export function guardarPreferenciasDescarga(
  preferencias: PreferenciasDescarga,
): void {
  localStorage.setItem(
    CLAVE_PREFERENCIAS_DESCARGA,
    JSON.stringify(preferencias),
  );
}
