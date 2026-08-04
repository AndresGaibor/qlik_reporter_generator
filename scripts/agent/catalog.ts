export interface AplicacionProyecto {
  id: string;
  name: string;
  path: string;
  kind: "frontend" | "backend" | "worker" | "contracts";
  purpose: string;
  entrypoints: string[];
  instructions: string;
  commands: Record<string, string>;
}

export interface ModuloProyecto {
  id: string;
  name: string;
  kind: "application" | "bounded-context" | "shared" | "contracts";
  path: string;
  purpose: string;
  owns: string[];
  doesNotOwn: string[];
  publicEntrypoints: string[];
  dependsOn: string[];
  contracts: string[];
  routes: string[];
  tests: string[];
  commands: Record<string, string>;
  docs: string[];
  instructions: string;
}

export interface CatalogoProyecto {
  schemaVersion: 1;
  repository: {
    name: string;
    runtime: "bun";
    language: "typescript";
    architecture: string;
  };
  applications: AplicacionProyecto[];
  modules: ModuloProyecto[];
}

const instruccionesPara = (path: string) => {
  if (path.startsWith("apps/api/")) return "apps/api/AGENTS.md";
  if (path.startsWith("apps/web/")) return "apps/web/AGENTS.md";
  return "packages/contratos/AGENTS.md";
};

const modulo = (
  entrada: Omit<ModuloProyecto, "docs" | "instructions" | "commands"> & {
    test?: string;
  },
): ModuloProyecto => {
  const { test, ...datos } = entrada;
  return {
    ...datos,
    commands: {
      ...(test ? { test } : {}),
      typecheck: "bun run typecheck",
    },
    docs: [`${entrada.path}/README.md`],
    instructions: instruccionesPara(entrada.path),
  };
};

const api = (
  id: string,
  name: string,
  purpose: string,
  owns: string[],
  doesNotOwn: string[],
  dependsOn: string[],
  contracts: string[],
  routes: string[],
  entrypoints: string[],
) =>
  modulo({
    id: `api-${id}`,
    name,
    kind: "bounded-context",
    path: `apps/api/src/modulos/${id}`,
    purpose,
    owns,
    doesNotOwn,
    publicEntrypoints: entrypoints,
    dependsOn,
    contracts,
    routes,
    tests: [`apps/api/src/modulos/${id}/**/*.test.ts`],
    test: `bun test apps/api/src/modulos/${id}`,
  });

const web = (
  id: string,
  name: string,
  purpose: string,
  owns: string[],
  doesNotOwn: string[],
  dependsOn: string[],
  contracts: string[],
  routes: string[],
  entrypoints: string[],
) =>
  modulo({
    id: `web-${id}`,
    name,
    kind: "bounded-context",
    path: `apps/web/src/modulos/${id}`,
    purpose,
    owns,
    doesNotOwn,
    publicEntrypoints: entrypoints,
    dependsOn: ["web-compartido", ...dependsOn],
    contracts,
    routes,
    tests: [`apps/web/src/modulos/${id}/**/*.test.{ts,tsx}`],
    test: `bun run --cwd apps/web test:run -- src/modulos/${id}`,
  });

const contrato = (
  id: string,
  name: string,
  purpose: string,
  dependenciasAdicionales: string[] = [],
) =>
  modulo({
    id: `contratos-${id}`,
    name,
    kind: "contracts",
    path: `packages/contratos/src/${id}`,
    purpose,
    owns: ["schemas Zod", "tipos públicos", "payloads HTTP"],
    doesNotOwn: ["reglas de negocio", "persistencia", "componentes UI"],
    publicEntrypoints: [`packages/contratos/src/${id}/index.ts`],
    dependsOn:
      id === "comun"
        ? dependenciasAdicionales
        : ["contratos-comun", ...dependenciasAdicionales],
    contracts: [`@reportes/contratos/${id}`],
    routes: [],
    tests: [`packages/contratos/src/${id}/**/*.test.ts`],
    test: `bun test packages/contratos/src/${id}`,
  });

export const catalogoProyecto: CatalogoProyecto = {
  schemaVersion: 1,
  repository: {
    name: "plataforma-reportes-bigquery",
    runtime: "bun",
    language: "typescript",
    architecture:
      "monolito modular con web, API, worker y contratos compartidos",
  },
  applications: [
    {
      id: "api",
      name: "API HTTP",
      path: "apps/api",
      kind: "backend",
      purpose: "Compone módulos, seguridad, persistencia y rutas Hono.",
      entrypoints: [
        "apps/api/src/entradas/bun.ts",
        "apps/api/src/entradas/node.ts",
      ],
      instructions: "apps/api/AGENTS.md",
      commands: {
        dev: "bun run dev:api",
        test: "bun test apps/api/src",
        typecheck: "bun run --cwd apps/api typecheck",
      },
    },
    {
      id: "worker",
      name: "Worker de ejecuciones",
      path: "apps/api",
      kind: "worker",
      purpose:
        "Reclama ejecuciones, consulta BigQuery y exporta CSV privados a GCS.",
      entrypoints: ["apps/api/src/entradas/worker.ts"],
      instructions: "apps/api/AGENTS.md",
      commands: {
        dev: "bun run --cwd apps/api dev:worker",
        build: "bun run build",
      },
    },
    {
      id: "web",
      name: "Aplicación web",
      path: "apps/web",
      kind: "frontend",
      purpose:
        "Interfaz React para administración, reportes, ejecuciones y descargas.",
      entrypoints: ["apps/web/src/main.tsx", "apps/web/src/app/router.tsx"],
      instructions: "apps/web/AGENTS.md",
      commands: {
        dev: "bun run dev:web",
        test: "bun run --cwd apps/web test:run",
        typecheck: "bun run --cwd apps/web typecheck",
      },
    },
    {
      id: "contracts",
      name: "Contratos compartidos",
      path: "packages/contratos",
      kind: "contracts",
      purpose: "Schemas Zod y tipos compartidos entre API y web.",
      entrypoints: ["packages/contratos/src/index.ts"],
      instructions: "packages/contratos/AGENTS.md",
      commands: {
        test: "bun test packages/contratos/src",
        typecheck: "bun run --cwd packages/contratos typecheck",
      },
    },
  ],
  modules: [
    modulo({
      id: "api-nucleo",
      name: "Núcleo de aplicación",
      kind: "shared",
      path: "apps/api/src/nucleo",
      purpose:
        "Primitivas independientes de proveedor para errores, eventos, HTTP, tiempo e idempotencia.",
      owns: [
        "abstracciones compartidas",
        "errores base",
        "puertos transversales",
      ],
      doesNotOwn: [
        "rutas de negocio",
        "persistencia concreta",
        "SDK de Google",
      ],
      publicEntrypoints: ["apps/api/src/nucleo"],
      dependsOn: ["contratos-comun"],
      contracts: [],
      routes: [],
      tests: ["apps/api/src/nucleo/**/*.test.ts"],
    }),
    modulo({
      id: "api-plataforma",
      name: "Plataforma API",
      kind: "shared",
      path: "apps/api/src/plataforma",
      purpose:
        "Adaptadores transversales de configuración, correo, HTTP, observabilidad, persistencia y cifrado.",
      owns: ["adaptadores técnicos", "conexión PostgreSQL", "seguridad HTTP"],
      doesNotOwn: ["casos de uso funcionales", "contratos de producto"],
      publicEntrypoints: [
        "apps/api/src/plataforma/configuracion/entorno.ts",
        "apps/api/src/plataforma/persistencia/conexion.ts",
        "apps/api/src/plataforma/persistencia/esquema.ts",
        "apps/api/src/plataforma/seguridad/servicio-cifrado.ts",
      ],
      dependsOn: ["api-nucleo", "api-autenticacion-local", "api-configuracion"],
      contracts: [],
      routes: [],
      tests: ["apps/api/src/plataforma/**/*.test.ts"],
      test: "bun test apps/api/src/plataforma",
    }),
    api(
      "configuracion",
      "Configuración",
      "Gestiona setup, credenciales cifradas, SMTP y límites globales.",
      [
        "configuración inicial",
        "credenciales Google cifradas",
        "SMTP",
        "límites globales",
      ],
      ["sesiones", "catálogo", "ejecuciones"],
      [
        "api-plataforma",
        "api-usuarios",
        "api-nucleo",
        "contratos-configuracion",
        "contratos-autenticacion-local",
      ],
      ["@reportes/contratos/configuracion"],
      ["/api/setup", "/api/admin/configuracion", "/api/admin/datasets"],
      ["aplicacion/servicio-configuracion.ts", "http/rutas.ts"],
    ),
    api(
      "autenticacion-local",
      "Autenticación local",
      "Gestiona contraseñas, sesiones y recuperación de acceso.",
      ["credenciales locales", "sesiones", "tokens de recuperación"],
      ["roles", "permisos de catálogo", "configuración SMTP"],
      ["api-plataforma", "api-nucleo", "contratos-autenticacion-local"],
      ["@reportes/contratos/autenticacion-local"],
      ["/api/auth"],
      ["aplicacion/servicio-autenticacion.ts", "http/rutas.ts"],
    ),
    api(
      "usuarios",
      "Usuarios",
      "Administra usuarios, roles, límites, activación y estado.",
      ["usuarios", "roles", "límites por usuario", "activación"],
      ["sesiones", "permisos de tablas", "definiciones de reportes"],
      [
        "api-plataforma",
        "api-autenticacion-local",
        "api-nucleo",
        "contratos-usuarios",
        "contratos-autenticacion-local",
      ],
      ["@reportes/contratos/usuarios"],
      ["/api/admin/usuarios"],
      ["aplicacion/servicio-usuarios.ts", "http/rutas.ts"],
    ),
    api(
      "catalogo",
      "Catálogo",
      "Sincroniza metadatos BigQuery, publica tablas y asigna permisos directos.",
      [
        "tablas publicadas",
        "columnas",
        "alias",
        "campo de fecha",
        "columnas obligatorias y orden de exportación",
        "permisos directos",
      ],
      ["credenciales Google", "universos", "definiciones de reportes"],
      [
        "api-configuracion",
        "api-usuarios",
        "api-plataforma",
        "api-nucleo",
        "contratos-catalogo",
        "contratos-configuracion",
        "contratos-autenticacion-local",
      ],
      ["@reportes/contratos/catalogo"],
      ["/api/catalogo", "/api/admin/catalogo"],
      [
        "aplicacion/servicio-catalogo.ts",
        "http/rutas.ts",
        "infraestructura/cliente-bigquery-metadatos.ts",
      ],
    ),
    api(
      "universos",
      "Universos",
      "Agrupa tablas por granularidad y controla su visibilidad por usuario.",
      ["universos", "asignaciones de tablas", "permisos de universos"],
      ["metadatos físicos de BigQuery", "reportes", "ejecuciones"],
      [
        "api-catalogo",
        "api-usuarios",
        "api-plataforma",
        "api-nucleo",
        "contratos-universos",
        "contratos-autenticacion-local",
      ],
      ["@reportes/contratos/universos"],
      ["/api/universos", "/api/admin/universos"],
      [
        "http/rutas.ts",
        "infraestructura/repositorio-universos-postgres.ts",
        "dominio/resolver-tabla-universo.ts",
      ],
    ),
    api(
      "reportes",
      "Reportes",
      "Guarda definiciones seguras de reportes y resuelve orígenes visibles.",
      [
        "definiciones de reporte",
        "propiedad de reportes",
        "selección lógica de origen",
      ],
      ["SQL libre", "presupuesto", "archivos CSV", "ejecución BigQuery"],
      [
        "api-catalogo",
        "api-universos",
        "api-usuarios",
        "api-plataforma",
        "api-nucleo",
        "contratos-reportes",
        "contratos-autenticacion-local",
      ],
      [
        "@reportes/contratos/reportes",
        "@reportes/contratos/catalogo",
        "@reportes/contratos/universos",
      ],
      ["/api/reportes"],
      [
        "aplicacion/servicio-reportes.ts",
        "aplicacion/construir-consulta-reporte.ts",
        "dominio/costo-estimado.ts",
        "http/rutas.ts",
      ],
    ),
    api(
      "ejecuciones",
      "Ejecuciones",
      "Construye consultas autorizadas, reserva presupuesto, procesa cola y firma descargas.",
      [
        "ejecuciones",
        "dry-run",
        "presupuesto",
        "cola",
        "metadatos de archivos",
        "URLs firmadas",
      ],
      [
        "definiciones de reporte",
        "catálogo editable",
        "contenido CSV en PostgreSQL",
      ],
      [
        "api-reportes",
        "api-catalogo",
        "api-configuracion",
        "api-plataforma",
        "api-universos",
        "api-nucleo",
        "contratos-ejecuciones",
        "contratos-configuracion",
        "contratos-autenticacion-local",
      ],
      ["@reportes/contratos/ejecuciones"],
      ["/api/ejecuciones", "/api/reportes/:id/ejecutar"],
      [
        "aplicacion/servicio-ejecuciones.ts",
        "aplicacion/procesador-ejecuciones.ts",
        "http/rutas.ts",
      ],
    ),
    modulo({
      id: "web-app",
      name: "Composición web",
      kind: "application",
      path: "apps/web/src/app",
      purpose:
        "Compone router, layout, proveedores y navegación según sesión y rol.",
      owns: ["árbol de rutas", "layout global", "navegación principal"],
      doesNotOwn: ["reglas de negocio", "schemas HTTP", "persistencia"],
      publicEntrypoints: [
        "apps/web/src/app/router.tsx",
        "apps/web/src/app/proveedores.tsx",
      ],
      dependsOn: [
        "web-compartido",
        "web-autenticacion",
        "web-setup",
        "web-inicio",
        "web-reportes",
        "web-ejecuciones",
        "web-catalogo",
        "web-universos",
        "web-usuarios",
        "contratos-autenticacion-local",
      ],
      contracts: ["@reportes/contratos/autenticacion-local"],
      routes: [
        "/",
        "/login",
        "/recuperar",
        "/restablecer",
        "/setup",
        "/reportes",
        "/reportes/nuevo",
        "/reportes/$id",
        "/descargas",
        "/catalogo",
        "/universos",
        "/usuarios",
        "/configuracion",
      ],
      tests: ["apps/web/src/app/**/*.test.{ts,tsx}"],
      test: "bun run --cwd apps/web test:run -- src/app",
    }),
    modulo({
      id: "web-compartido",
      name: "Web compartido",
      kind: "shared",
      path: "apps/web/src/compartido",
      purpose:
        "Cliente HTTP, componentes UI, feedback, formularios, hooks y utilidades reutilizables.",
      owns: [
        "design system",
        "cliente API",
        "hooks genéricos",
        "utilidades de presentación",
      ],
      doesNotOwn: ["pantallas funcionales", "contratos de dominio", "rutas"],
      publicEntrypoints: [
        "apps/web/src/compartido/api/cliente.ts",
        "apps/web/src/compartido/componentes",
        "apps/web/src/compartido/utiles/fechas.ts",
      ],
      dependsOn: ["contratos-comun"],
      contracts: ["@reportes/contratos/comun"],
      routes: [],
      tests: ["apps/web/src/compartido/**/*.test.{ts,tsx}"],
      test: "bun run --cwd apps/web test:run -- src/compartido",
    }),
    web(
      "autenticacion",
      "Autenticación web",
      "Presenta inicio de sesión y recuperación de acceso.",
      ["formularios de acceso", "estado visual de autenticación"],
      ["sesiones persistidas", "roles", "usuarios"],
      ["contratos-autenticacion-local"],
      ["@reportes/contratos/autenticacion-local"],
      ["/login", "/recuperar", "/restablecer"],
      ["api.ts", "paginas.tsx"],
    ),
    web(
      "setup",
      "Setup y configuración web",
      "Guía configuración inicial y edición administrativa.",
      ["asistente setup", "formulario de configuración"],
      ["cifrado", "validación de credenciales Google", "persistencia"],
      ["contratos-configuracion"],
      ["@reportes/contratos/configuracion"],
      ["/setup", "/configuracion"],
      ["pagina-setup.tsx", "pagina-configuracion.tsx", "api.ts"],
    ),
    web(
      "inicio",
      "Inicio",
      "Resume accesos principales y orienta al usuario autenticado.",
      ["panel inicial"],
      ["métricas de ejecución", "catálogo", "usuarios"],
      ["web-ejecuciones"],
      [],
      ["/"],
      ["pagina-inicio.tsx"],
    ),
    web(
      "usuarios",
      "Usuarios web",
      "Administra usuarios, roles, límites y activación.",
      ["pantalla de usuarios", "formularios administrativos"],
      ["autenticación", "persistencia", "permisos de datos"],
      [
        "contratos-usuarios",
        "contratos-autenticacion-local",
        "web-catalogo",
        "web-universos",
      ],
      [
        "@reportes/contratos/usuarios",
        "@reportes/contratos/autenticacion-local",
      ],
      ["/usuarios"],
      ["pagina-usuarios.tsx", "api.ts"],
    ),
    web(
      "catalogo",
      "Catálogo web",
      "Permite sincronizar, publicar y configurar tablas visibles.",
      [
        "pantalla de catálogo",
        "selección de campo de fecha",
        "columnas obligatorias y orden de exportación",
        "permisos directos",
      ],
      ["consulta BigQuery", "credenciales", "universos"],
      ["contratos-catalogo"],
      ["@reportes/contratos/catalogo"],
      ["/catalogo"],
      ["pagina-catalogo.tsx", "api.ts"],
    ),
    web(
      "universos",
      "Universos web",
      "Administra agrupaciones de tablas y asignaciones por usuario.",
      ["pantalla de universos", "formularios de agrupación"],
      ["tablas físicas", "ejecuciones", "reportes guardados"],
      ["contratos-universos", "contratos-catalogo", "web-catalogo"],
      ["@reportes/contratos/universos", "@reportes/contratos/catalogo"],
      ["/universos"],
      ["pagina-universos.tsx", "api.ts"],
    ),
    web(
      "reportes",
      "Reportes web",
      "Crea, lista y muestra definiciones de reporte sobre orígenes autorizados.",
      [
        "formulario de reporte",
        "listado",
        "detalle",
        "resolución visual de origen",
      ],
      ["ejecución BigQuery", "presupuesto", "descarga de CSV"],
      [
        "contratos-reportes",
        "contratos-catalogo",
        "contratos-universos",
        "web-ejecuciones",
        "web-catalogo",
        "web-universos",
      ],
      [
        "@reportes/contratos/reportes",
        "@reportes/contratos/catalogo",
        "@reportes/contratos/universos",
      ],
      ["/reportes", "/reportes/nuevo", "/reportes/$id"],
      [
        "pagina-reportes.tsx",
        "pagina-nuevo-reporte.tsx",
        "pagina-detalle-reporte.tsx",
        "api.ts",
      ],
    ),
    web(
      "ejecuciones",
      "Ejecuciones y descargas web",
      "Muestra progreso y descarga partes CSV directamente desde GCS.",
      ["listado de descargas", "progreso", "descarga secuencial", "reintento"],
      ["firma de URLs", "almacenamiento GCS", "presupuesto"],
      ["contratos-ejecuciones"],
      ["@reportes/contratos/ejecuciones"],
      ["/descargas"],
      [
        "pagina-descargas.tsx",
        "descargador-secuencial.ts",
        "api.ts",
        "componentes/descarga-ejecucion.tsx",
        "componentes/dialogo-script-sql.tsx",
        "presentacion-ejecucion.ts",
      ],
    ),
    contrato(
      "comun",
      "Contratos comunes",
      "Define la envoltura uniforme de respuestas API.",
    ),
    contrato(
      "autenticacion-local",
      "Contratos de autenticación",
      "Define sesión pública y payloads de acceso local.",
    ),
    contrato(
      "configuracion",
      "Contratos de configuración",
      "Define setup, estado público y límites globales.",
    ),
    contrato(
      "usuarios",
      "Contratos de usuarios",
      "Define usuarios, roles, límites y operaciones administrativas.",
      ["contratos-autenticacion-local"],
    ),
    contrato(
      "catalogo",
      "Contratos de catálogo",
      "Define tablas, columnas obligatorias, publicación y permisos directos.",
    ),
    contrato(
      "universos",
      "Contratos de universos",
      "Define agrupaciones, granularidades y visibilidad.",
    ),
    contrato(
      "reportes",
      "Contratos de reportes",
      "Define creación, listado y detalle de definiciones seguras.",
      ["contratos-universos"],
    ),
    contrato(
      "ejecuciones",
      "Contratos de ejecuciones",
      "Define estados, costos, progreso, archivos y manifiestos.",
    ),
  ],
};

export const consumidoresDe = (id: string) =>
  catalogoProyecto.modules
    .filter((moduloProyecto) => moduloProyecto.dependsOn.includes(id))
    .map((moduloProyecto) => moduloProyecto.id)
    .sort();
