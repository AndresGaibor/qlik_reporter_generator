export function formatearFechaIso(valor: string): string {
  const fecha = valor.slice(0, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return valor;
  }

  const [anio, mes, dia] = fecha.split("-").map(Number);

  return new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(anio, mes - 1, dia)));
}

export function formatearRangoFechas(desde: string, hasta: string): string {
  const fechaDesde = desde.slice(0, 10);
  const fechaHasta = hasta.slice(0, 10);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(fechaDesde) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fechaHasta)
  ) {
    return `${formatearFechaIso(desde)} – ${formatearFechaIso(hasta)}`;
  }

  const [anioDesde, mesDesde, diaDesde] = fechaDesde.split("-").map(Number);
  const [anioHasta, mesHasta, diaHasta] = fechaHasta.split("-").map(Number);

  const dDesde = new Date(Date.UTC(anioDesde, mesDesde - 1, diaDesde));
  const dHasta = new Date(Date.UTC(anioHasta, mesHasta - 1, diaHasta));

  const mismoAnio = anioDesde === anioHasta;

  const fmt = new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: undefined,
    timeZone: "UTC",
  });

  const fmtConAnio = new Intl.DateTimeFormat("es-EC", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  const desdeStr = mismoAnio ? fmt.format(dDesde) : fmtConAnio.format(dDesde);
  const hastaStr = fmtConAnio.format(dHasta);

  return `${desdeStr} – ${hastaStr}`;
}
