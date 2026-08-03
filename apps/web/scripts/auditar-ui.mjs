import { mkdir, rm, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const baseUrl = process.env.UI_AUDIT_BASE_URL ?? "http://localhost:3847";
const outputDir =
  process.env.UI_AUDIT_OUTPUT_DIR ?? "/tmp/bq-reportes-ui-audit";
const ok = (datos) => ({ exito: true, datos });
const fallo = (mensaje) => ({ exito: false, error: { mensaje } });

const ids = {
  reporte: "11111111-1111-4111-8111-111111111111",
  tabla: "22222222-2222-4222-8222-222222222222",
  tablaDirecta: "33333333-3333-4333-8333-333333333333",
  tablaPendiente: "44444444-4444-4444-8444-444444444444",
  universo: "55555555-5555-4555-8555-555555555555",
  ejecucion: "66666666-6666-4666-8666-666666666666",
  usuario: "77777777-7777-4777-8777-777777777777",
  admin: "88888888-8888-4888-8888-888888888888",
};

const columnas = [
  {
    nombre: "fecha",
    tipo: "DATE",
    modo: "NULLABLE",
    descripcion: "Fecha de venta",
    ordinal: 0,
  },
  {
    nombre: "sucursal",
    tipo: "STRING",
    modo: "NULLABLE",
    descripcion: "Sucursal",
    ordinal: 1,
  },
  {
    nombre: "ventas_netas",
    tipo: "NUMERIC",
    modo: "NULLABLE",
    descripcion: "Ventas netas",
    ordinal: 2,
  },
  {
    nombre: "cantidad",
    tipo: "INTEGER",
    modo: "NULLABLE",
    descripcion: "Unidades",
    ordinal: 3,
  },
];

const tablaPublicada = {
  id: ids.tabla,
  identificador: "proyecto.dataset.ventas_diarias",
  alias: "Ventas diarias",
  campoFecha: "fecha",
  publicada: true,
  columnas,
};
const tablaDirecta = {
  id: ids.tablaDirecta,
  identificador: "proyecto.dataset.clientes_actuales",
  alias: "Clientes actuales",
  campoFecha: "fecha",
  publicada: true,
  columnas,
};
const tablaPendiente = {
  id: ids.tablaPendiente,
  identificador: "proyecto.dataset.inventario_actual",
  alias: "Inventario actual",
  campoFecha: null,
  publicada: false,
  columnas,
};
const universo = {
  id: ids.universo,
  nombre: "Ventas consolidadas",
  descripcion: "Ventas equivalentes por día, semana o mes.",
  activo: true,
};
const universoVisible = {
  ...universo,
  tablas: [
    {
      tablaId: ids.tabla,
      alias: tablaPublicada.alias,
      granularidad: "diaria",
      orden: 0,
      campoFecha: "fecha",
      columnas: columnas.map((columna) => columna.nombre),
    },
  ],
};
const usuarios = [
  {
    id: ids.usuario,
    nombre: "María Andrade",
    correo: "maria@example.test",
    rol: "usuario",
    activo: true,
    limiteDolaresDiarios: 5,
  },
  {
    id: ids.admin,
    nombre: "Andrea Administradora",
    correo: "andrea@example.test",
    rol: "admin",
    activo: true,
    limiteDolaresDiarios: null,
  },
];
const reporte = {
  id: ids.reporte,
  nombre: "Ventas por sucursal",
  descripcion: "Resumen operativo de ventas por sucursal y fecha.",
  propietarioId: ids.admin,
  origenTipo: "tabla",
  tablaId: ids.tabla,
  universoId: null,
  granularidad: null,
  columnas: columnas.map((columna) => columna.nombre),
  rangoDesde: "2026-07-01",
  rangoHasta: "2026-07-31",
  creadoEn: "2026-08-01T10:00:00.000Z",
  actualizadoEn: "2026-08-01T10:00:00.000Z",
};
const archivos = [
  { nombre: "ventas-parte-001.csv", tamano: 3_145_728, filas: 85_000 },
  { nombre: "ventas-parte-002.csv", tamano: 2_097_152, filas: 45_000 },
];
const ejecucion = {
  id: ids.ejecucion,
  reporteId: ids.reporte,
  reporteNombre: reporte.nombre,
  usuarioNombre: usuarios[1].nombre,
  estado: "completada",
  bytesEstimados: "5368709120",
  costoMicros: "123456",
  filas: "130000",
  archivos,
  error: null,
  creadaEn: "2026-08-03T18:00:00.000Z",
};
const configuracion = {
  proyectoId: "proyecto-reportes",
  dataset: "reportes_operativos",
  bucket: "reportes-privados",
  smtpHost: "smtp.example.test",
  smtpPuerto: 587,
  smtpTls: true,
  smtpUsuario: "reportes@example.test",
  smtpRemitente: "reportes@example.test",
  limiteEjecucionDolares: 10,
  limiteMensualDolares: 100,
};

async function comprobarServidor() {
  try {
    const respuesta = await fetch(baseUrl);
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
  } catch (error) {
    console.error(
      `No se pudo abrir ${baseUrl}. Inicia la web con "bun run --cwd apps/web dev".`,
    );
    console.error(error);
    process.exit(1);
  }
}

async function responderApi(route, escenario, faltantes) {
  const solicitud = route.request();
  const url = new URL(solicitud.url());
  if (!url.pathname.startsWith("/api/")) return route.continue();
  const path = url.pathname.replace(/^\/api/, "").replace(/\/$/, "");
  const metodo = solicitud.method();

  if (path === "/setup/estado")
    return route.fulfill({
      json: ok({
        configurada: escenario !== "setup",
        smtpConfigurado: escenario !== "setup",
        googleConfigurado: escenario !== "setup",
      }),
    });
  if (path === "/auth/sesion")
    return route.fulfill({ json: ok({ usuario: usuarios[1] }) });
  if (path === "/reportes" && metodo === "GET")
    return route.fulfill({ json: ok([reporte]) });
  if (path === `/reportes/${ids.reporte}` && metodo === "GET")
    return route.fulfill({ json: ok(reporte) });
  if (path === `/reportes/${ids.reporte}/ejecuciones` && metodo === "POST")
    return route.fulfill({ json: ok({ id: ids.ejecucion }) });
  if (path === `/ejecuciones/${ids.ejecucion}` && metodo === "GET")
    return route.fulfill({ json: ok(ejecucion) });
  if (path === "/ejecuciones" && metodo === "GET")
    return route.fulfill({ json: ok([ejecucion]) });
  if (path === "/catalogo" && metodo === "GET")
    return route.fulfill({ json: ok([tablaPublicada, tablaDirecta]) });
  if (path === "/universos" && metodo === "GET")
    return route.fulfill({ json: ok([universoVisible]) });
  if (path === "/admin/catalogo" && metodo === "GET")
    return route.fulfill({
      json: ok([tablaPublicada, tablaDirecta, tablaPendiente]),
    });
  if (path === "/admin/catalogo/origenes" && metodo === "GET")
    return route.fulfill({
      json: ok([
        {
          identificador: tablaPublicada.identificador,
          tabla: "ventas_diarias",
        },
        {
          identificador: tablaDirecta.identificador,
          tabla: "clientes_actuales",
        },
        {
          identificador: tablaPendiente.identificador,
          tabla: "inventario_actual",
        },
      ]),
    });
  if (path === "/admin/catalogo/sincronizar" && metodo === "POST")
    return route.fulfill({ json: ok({ tablas: 1 }) });
  if (path === "/admin/universos" && metodo === "GET")
    return route.fulfill({ json: ok([universo]) });
  if (path === "/admin/usuarios" && metodo === "GET")
    return route.fulfill({ json: ok(usuarios) });
  if (path === `/admin/catalogo/permisos/${ids.usuario}` && metodo === "GET")
    return route.fulfill({ json: ok({ tablaIds: [ids.tabla] }) });
  if (path === `/admin/universos/permisos/${ids.usuario}` && metodo === "GET")
    return route.fulfill({ json: ok({ universoIds: [ids.universo] }) });
  if (path === "/admin/configuracion" && metodo === "GET")
    return route.fulfill({ json: ok(configuracion) });
  if (
    (path === "/admin/configuracion/validar-google" ||
      path === "/admin/configuracion/validar-smtp") &&
    metodo === "POST"
  )
    return route.fulfill({
      json: ok({ valido: true, mensaje: "Conexión validada correctamente." }),
    });

  faltantes.push(`${metodo} ${path}`);
  return route.fulfill({
    status: 404,
    json: fallo(`Fixture no definido: ${metodo} ${path}`),
  });
}

const rutas = [
  { nombre: "setup", ruta: "/setup", escenario: "setup" },
  { nombre: "login", ruta: "/login" },
  { nombre: "recuperar", ruta: "/recuperar" },
  { nombre: "restablecer", ruta: "/restablecer?token=token-de-prueba" },
  { nombre: "inicio", ruta: "/" },
  { nombre: "reportes", ruta: "/reportes" },
  {
    nombre: "nuevo-reporte",
    ruta: "/reportes/nuevo",
    interactuar: async (page) =>
      page.locator("select").first().selectOption(`tabla:${ids.tablaDirecta}`),
  },
  {
    nombre: "detalle-reporte",
    ruta: `/reportes/${ids.reporte}`,
    interactuar: async (page) => {
      await page.getByRole("button", { name: "Ejecutar reporte" }).click();
      await page.getByText("Lista para descargar").first().waitFor();
    },
  },
  { nombre: "descargas", ruta: "/descargas" },
  { nombre: "catalogo", ruta: "/catalogo" },
  {
    nombre: "catalogo-seleccion",
    ruta: "/catalogo",
    interactuar: async (page) => {
      await page.getByRole("checkbox").first().check();
      await page
        .getByRole("button", { name: "Sincronizar seleccionadas (1)" })
        .waitFor();
    },
  },
  { nombre: "universos", ruta: "/universos" },
  {
    nombre: "usuarios",
    ruta: "/usuarios",
    interactuar: async (page) => {
      await page.getByRole("button", { name: "Permisos" }).first().click();
      await page.getByText("Permisos de María Andrade").waitFor();
    },
  },
  { nombre: "configuracion", ruta: "/configuracion" },
  {
    nombre: "configuracion-edicion",
    ruta: "/configuracion",
    interactuar: async (page) => {
      await page.getByRole("button", { name: "Editar configuración" }).click();
      await page.getByLabel("Proyecto ID").waitFor();
    },
  },
  {
    nombre: "configuracion-prueba",
    ruta: "/configuracion",
    interactuar: async (page) => {
      await page
        .getByRole("button", { name: "Probar ambas conexiones" })
        .click();
      await page.getByText("Conexión validada correctamente.").last().waitFor();
    },
  },
];
const viewports = [
  { nombre: "desktop", width: 1445, height: 900 },
  { nombre: "mobile", width: 390, height: 844 },
];

function normalizarNombre(nombre) {
  return nombre.replace(/[^a-z0-9-]+/gi, "-").toLowerCase();
}

async function navegarConReintentos(page, url) {
  let ultimoError;
  for (let intento = 1; intento <= 3; intento += 1) {
    try {
      await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: 15_000,
      });
      return;
    } catch (error) {
      ultimoError = error;
      if (
        intento === 3 ||
        !(error instanceof Error) ||
        !/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET/.test(error.message)
      )
        throw error;
      await page.waitForTimeout(500 * intento);
    }
  }
  throw ultimoError;
}

async function auditarPagina(browser, ruta, viewport) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
  });
  const page = await context.newPage();
  const erroresPagina = [];
  const faltantes = [];
  let metricas = {
    viewport: viewport.width,
    scrollWidth: 0,
    overflowHorizontal: false,
    controlesSinNombre: [],
    idsDuplicados: [],
    h1: [],
    secretosVisibles: [],
    alertasVisibles: [],
  };
  page.on("pageerror", (error) => erroresPagina.push(error.message));
  await page.route("**/api/**", (route) =>
    responderApi(route, ruta.escenario, faltantes),
  );

  const archivo = `${normalizarNombre(`${ruta.nombre}-${viewport.nombre}`)}.png`;
  try {
    await navegarConReintentos(page, `${baseUrl}${ruta.ruta}`);
    await page
      .locator("h1")
      .first()
      .waitFor({ state: "visible", timeout: 10_000 });
    await ruta.interactuar?.(page);
    await page.waitForTimeout(120);

    metricas = await page.evaluate(() => {
      const visibles = (elemento) => {
        const estilo = getComputedStyle(elemento);
        const caja = elemento.getBoundingClientRect();
        return (
          estilo.display !== "none" &&
          estilo.visibility !== "hidden" &&
          caja.width > 0 &&
          caja.height > 0
        );
      };
      const interactivos = [
        ...document.querySelectorAll("button,input,select,textarea,a,summary"),
      ].filter(visibles);
      const sinNombre = interactivos
        .filter((elemento) => {
          const texto = [
            elemento.getAttribute("aria-label"),
            elemento.getAttribute("aria-labelledby"),
            elemento.textContent,
            elemento.getAttribute("placeholder"),
            elemento.getAttribute("title"),
          ]
            .filter(Boolean)
            .join(" ")
            .trim();
          return !texto && !elemento.labels?.length;
        })
        .map(
          (elemento) =>
            `${elemento.tagName.toLowerCase()}:${elemento.getAttribute("name") ?? ""}`,
        );
      const ids = [...document.querySelectorAll("[id]")]
        .map((elemento) => elemento.id)
        .filter(Boolean);
      const duplicados = [
        ...new Set(ids.filter((id, indice) => ids.indexOf(id) !== indice)),
      ];
      return {
        viewport: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        overflowHorizontal:
          document.documentElement.scrollWidth > innerWidth + 1,
        controlesSinNombre: sinNombre,
        idsDuplicados: duplicados,
        h1: [...document.querySelectorAll("h1")]
          .filter(visibles)
          .map((elemento) => elemento.textContent?.trim()),
        secretosVisibles: [
          "MATERIAL_GOOGLE_PRUEBA",
          "VALOR_SMTP_PRUEBA",
          "VALOR_ADMIN_PRUEBA",
        ].filter((secreto) => document.body.innerText.includes(secreto)),
        alertasVisibles: [...document.querySelectorAll('[role="alert"]')]
          .filter(visibles)
          .map((elemento) => elemento.textContent?.trim()),
      };
    });
    await page.screenshot({ path: `${outputDir}/${archivo}`, fullPage: true });
  } catch (error) {
    erroresPagina.push(
      `Auditoría: ${error instanceof Error ? error.message : String(error)}`,
    );
    try {
      await page.screenshot({
        path: `${outputDir}/${archivo}`,
        fullPage: true,
      });
    } catch {
      // La navegación pudo fallar antes de crear un documento capturable.
    }
  } finally {
    await context.close();
  }

  const defectos = [];
  if (metricas.overflowHorizontal) defectos.push("overflow horizontal");
  if (metricas.controlesSinNombre.length)
    defectos.push(
      `controles sin nombre: ${metricas.controlesSinNombre.join(", ")}`,
    );
  if (metricas.idsDuplicados.length)
    defectos.push(`IDs duplicados: ${metricas.idsDuplicados.join(", ")}`);
  if (metricas.h1.length !== 1)
    defectos.push(
      `se esperó un H1 visible y se encontraron ${metricas.h1.length}`,
    );
  if (metricas.secretosVisibles.length)
    defectos.push(`secretos visibles: ${metricas.secretosVisibles.join(", ")}`);
  if (erroresPagina.length)
    defectos.push(`errores de página: ${erroresPagina.join(" | ")}`);
  if (faltantes.length)
    defectos.push(`fixtures faltantes: ${[...new Set(faltantes)].join(", ")}`);
  if (metricas.alertasVisibles.length)
    defectos.push(
      `alertas inesperadas: ${metricas.alertasVisibles.join(" | ")}`,
    );

  return {
    ruta: ruta.ruta,
    caso: ruta.nombre,
    viewport: viewport.nombre,
    captura: archivo,
    metricas,
    defectos,
  };
}

await comprobarServidor();
await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const resultados = [];
try {
  for (const ruta of rutas) {
    for (const viewport of viewports) {
      resultados.push(await auditarPagina(browser, ruta, viewport));
    }
  }
  resultados.push(
    await auditarPagina(
      browser,
      {
        nombre: "menu-tablet",
        ruta: "/reportes",
        interactuar: async (page) =>
          page.getByRole("button", { name: "Abrir menú" }).click(),
      },
      { nombre: "tablet", width: 1024, height: 768 },
    ),
  );
} finally {
  await browser.close();
}

const reporteAuditoria = {
  baseUrl,
  generadoEn: new Date().toISOString(),
  total: resultados.length,
  aprobadas: resultados.filter((resultado) => resultado.defectos.length === 0)
    .length,
  fallidas: resultados.filter((resultado) => resultado.defectos.length > 0)
    .length,
  resultados,
};
await writeFile(
  `${outputDir}/reporte.json`,
  `${JSON.stringify(reporteAuditoria, null, 2)}\n`,
  "utf8",
);

for (const resultado of resultados) {
  const marca = resultado.defectos.length ? "✗" : "✓";
  console.log(`${marca} ${resultado.caso} · ${resultado.viewport}`);
  for (const defecto of resultado.defectos) console.log(`  - ${defecto}`);
}
console.log(
  `\n${reporteAuditoria.aprobadas}/${reporteAuditoria.total} vistas aprobadas. Reporte: ${outputDir}/reporte.json`,
);
if (reporteAuditoria.fallidas > 0) process.exit(1);
