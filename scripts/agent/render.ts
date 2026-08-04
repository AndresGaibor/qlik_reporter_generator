import {
  type AplicacionProyecto,
  type CatalogoProyecto,
  type ModuloProyecto,
  catalogoProyecto,
  consumidoresDe,
} from "./catalog";

const ENCABEZADO =
  "<!-- GENERATED FILE. DO NOT EDIT. Source: scripts/agent/catalog.ts. Regenerate: bun run agent:map -->";

const listaMd = (valores: string[], vacio = "Ninguno") =>
  valores.length > 0
    ? valores.map((valor) => `- \`${valor}\``).join("\n")
    : `- ${vacio}`;

const rutaEntrada = (modulo: ModuloProyecto, entrada: string) =>
  entrada.startsWith("apps/") || entrada.startsWith("packages/")
    ? entrada
    : `${modulo.path}/${entrada}`;

const normalizarModulo = (modulo: ModuloProyecto) => ({
  ...modulo,
  publicEntrypoints: modulo.publicEntrypoints.map((entrada) =>
    rutaEntrada(modulo, entrada),
  ),
  consumers: consumidoresDe(modulo.id),
});

const mapaNormalizado = (catalogo: CatalogoProyecto) => ({
  ...catalogo,
  modules: catalogo.modules.map(normalizarModulo),
});

const renderModuloReadme = (modulo: ModuloProyecto) => {
  const normalizado = normalizarModulo(modulo);
  return `${ENCABEZADO}

# ${modulo.name}

## Propósito

${modulo.purpose}

## Posee

${listaMd(modulo.owns)}

## No posee

${listaMd(modulo.doesNotOwn)}
`;
};

const renderModuloReadmeResto = (modulo: ModuloProyecto) => {
  const normalizado = normalizarModulo(modulo);
  return `
## Entradas públicas

${listaMd(normalizado.publicEntrypoints)}

## Dependencias

${listaMd(modulo.dependsOn)}

## Consumidores

${listaMd(normalizado.consumers)}

## Contratos

${listaMd(modulo.contracts)}

## Rutas

${listaMd(modulo.routes)}

## Pruebas

${listaMd(modulo.tests)}

## Comandos focalizados

${Object.entries(modulo.commands)
  .map(([nombre, comando]) => `- **${nombre}:** \`${comando}\``)
  .join("\n")}

## Navegación relacionada

- Instrucciones: \`${modulo.instructions}\`
- Mapa general: \`PROJECT_MAP.md\`
- Mapa legible por máquinas: \`project-map.json\`
`;
};

const yamlLista = (nombre: string, valores: string[]) =>
  valores.length === 0
    ? `${nombre}: []`
    : `${nombre}:\n${valores.map((valor) => `  - ${JSON.stringify(valor)}`).join("\n")}`;

const renderModuleYaml = (modulo: ModuloProyecto) => {
  const normalizado = normalizarModulo(modulo);
  return `# GENERATED FILE. DO NOT EDIT.
# Source: scripts/agent/catalog.ts
# Regenerate: bun run agent:map
schemaVersion: 1
id: ${JSON.stringify(modulo.id)}
name: ${JSON.stringify(modulo.name)}
kind: ${JSON.stringify(modulo.kind)}
path: ${JSON.stringify(modulo.path)}
purpose: ${JSON.stringify(modulo.purpose)}
${yamlLista("owns", modulo.owns)}
${yamlLista("doesNotOwn", modulo.doesNotOwn)}
${yamlLista("publicEntrypoints", normalizado.publicEntrypoints)}
${yamlLista("dependsOn", modulo.dependsOn)}
${yamlLista("consumers", normalizado.consumers)}
${yamlLista("contracts", modulo.contracts)}
${yamlLista("routes", modulo.routes)}
${yamlLista("tests", modulo.tests)}
instructions: ${JSON.stringify(modulo.instructions)}
`;
};

const renderRootAgents = () => `${ENCABEZADO}

# AGENTS.md

## Propósito

Este repositorio implementa una plataforma de reportes seguros sobre BigQuery con
Bun, Hono, React, PostgreSQL y Google Cloud Storage.

Antes de editar, localiza el módulo con \`PROJECT_MAP.md\` o:

\`\`\`bash
bun run project:list
bun run project:show <id>
bun run project:dependencies <id>
bun run project:dependents <id>
\`\`\`

## Inicio rápido

- Instalar: \`bun install --frozen-lockfile\`
- Diagnosticar: \`bun run doctor\`
- Desarrollo: \`bun run dev\`
- Verificación rápida: \`bun run check:quick\`
- Verificación afectada: \`bun run check:affected --base=origin/main\`
- Verificación completa: \`bun run check\`
- Regenerar mapas: \`bun run agent:map\`
- Auditar límites: \`bun run agent:boundaries\`
- Validar documentación y límites: \`bun run agent:check\`

## Navegación

- API y worker: \`apps/api\`
- Web: \`apps/web\`
- Contratos: \`packages/contratos\`
- Arquitectura: \`docs/arquitectura/README.md\`
- Operación: \`docs/operacion\`
- Diseño y planes: \`docs/superpowers\`

## Antes de modificar

1. Lee la tarjeta \`README.md\` del módulo.
2. Revisa su \`module.yaml\`.
3. Consulta dependencias y consumidores.
4. Localiza contratos y pruebas existentes.
5. Añade primero una prueba que reproduzca el cambio.
6. Si cambian imports, exports públicos, contratos o rutas, actualiza \`scripts/agent/catalog.ts\`.
7. Ejecuta el gate focalizado y después los gates afectados.

## Reglas

- La web nunca envía SQL libre ni identificadores físicos arbitrarios.
- La API reconstruye consultas únicamente desde catálogo persistido.
- La API no transporta CSV; el navegador descarga desde GCS mediante URLs firmadas.
- No imprimas ni documentes valores de \`.env\`, credenciales, bases locales o descargas.
- No edites archivos marcados como generados; modifica \`scripts/agent/catalog.ts\`.
- Toda dependencia de producción entre módulos debe aparecer en \`dependsOn\` y consumir una \`publicEntrypoint\`.
- Después de cambiar relaciones o rutas ejecuta \`bun run agent:map && bun run agent:check\`.
- No reviertas cambios locales ajenos ni edites migraciones ya aplicadas.
- No desactives pruebas, lint, typecheck ni validaciones de seguridad.

## Terminado

Un cambio termina con pruebas, gates aplicables, documentación/contratos actualizados,
diff revisado y reporte exacto de comandos ejecutados.
`;

const renderProjectMap = (catalogo: CatalogoProyecto) => {
  const filasApps = catalogo.applications
    .map(
      (app) => `| ${app.id} | \`${app.path}\` | ${app.kind} | ${app.purpose} |`,
    )
    .join("\n");
  const filasModulos = catalogo.modules
    .map((modulo) => {
      const consumidores = consumidoresDe(modulo.id).join(", ") || "—";
      const dependencias = modulo.dependsOn.join(", ") || "—";
      return `| ${modulo.id} | \`${modulo.path}\` | ${dependencias} | ${consumidores} |`;
    })
    .join("\n");

  return `${ENCABEZADO}

# Project Map

## Uso rápido

\`bun run project:show <id>\` muestra propósito, límites, entradas, contratos,
rutas, pruebas, dependencias y consumidores de un módulo.

## Aplicaciones

| ID | Ruta | Tipo | Responsabilidad |
|---|---|---|---|
${filasApps}

## Módulos

| ID | Ruta | Depende de | Consumidores |
|---|---|---|---|
${filasModulos}

## Flujos transversales

- **Setup:** web-setup → api-configuracion → api-plataforma.
- **Catálogo:** web-catalogo → api-catalogo → BigQuery metadata.
- **Definir reporte:** web-reportes → api-reportes → api-catalogo/api-universos.
- **Ejecutar reporte:** web-reportes → api-ejecuciones → BigQuery → GCS.
- **Descargar:** web-ejecuciones → api-ejecuciones → URL firmada → GCS.

## Documentación

- Índice: \`docs/INDEX.md\`
- Arquitectura: \`docs/arquitectura/README.md\`
- Puesta en marcha: \`docs/desarrollo/puesta-en-marcha.md\`
- Despliegue: \`docs/desarrollo/despliegue.md\`
- Operación GCS: \`docs/operacion/almacenamiento-gcs.md\`
`;
};

const modulosDeAplicacion = (app: AplicacionProyecto) =>
  catalogoProyecto.modules.filter((modulo) =>
    modulo.path.startsWith(`${app.path}/`),
  );

const renderApplicationReadme = (app: AplicacionProyecto) => `${ENCABEZADO}

# ${app.name}

## Responsabilidad

${app.purpose}

## Entradas

${listaMd(app.entrypoints)}

## Módulos

${modulosDeAplicacion(app)
  .map((modulo) => `- **${modulo.id}:** \`${modulo.path}\` — ${modulo.purpose}`)
  .join("\n")}

## Comandos

${Object.entries(app.commands)
  .map(([nombre, comando]) => `- **${nombre}:** \`${comando}\``)
  .join("\n")}

## Navegación

- Instrucciones locales: \`${app.instructions}\`
- Mapa general: \`PROJECT_MAP.md\`
`;

const reglasAplicacion = (app: AplicacionProyecto) => {
  if (app.id === "api")
    return [
      "Compón dependencias en `src/app.ts`; no escondas composición dentro de módulos.",
      "Los módulos funcionales no importan infraestructura interna de otros módulos.",
      "Rutas HTTP validan contratos y delegan; las reglas viven en aplicación o dominio.",
      "El worker comparte servicios y repositorios, pero no expone rutas HTTP.",
    ];
  if (app.id === "web")
    return [
      "Las rutas se componen en `src/app/router.tsx`.",
      "Cada módulo consume la API mediante su `api.ts` y contratos compartidos.",
      "Estados loading, empty y error deben permanecer explícitos.",
      "No dupliques componentes disponibles en `src/compartido`.",
    ];
  return [
    "Los contratos contienen schemas y tipos, no reglas de negocio ni adaptadores.",
    "Un cambio incompatible debe actualizar API, web y pruebas consumidoras.",
    "Prefiere imports por subruta pública `@reportes/contratos/<modulo>`.",
  ];
};

const renderApplicationAgents = (app: AplicacionProyecto) => `${ENCABEZADO}

# Instrucciones para ${app.name}

Antes de editar, ejecuta \`bun run project:show <id>\` para el módulo afectado y
lee su \`README.md\` y \`module.yaml\`.

## Reglas locales

${reglasAplicacion(app)
  .map((regla) => `- ${regla}`)
  .join("\n")}

## Verificación

${Object.values(app.commands)
  .map((comando) => `- \`${comando}\``)
  .join("\n")}
- \`bun run agent:boundaries\`
- \`bun run agent:check\`
`;

const ADAPTADOR = `${ENCABEZADO}

# Navegación del repositorio

Lee primero \`AGENTS.md\` y \`PROJECT_MAP.md\`. Para una tarea concreta usa
\`bun run project:show <id>\` y sigue el \`AGENTS.md\` más cercano al archivo.
No edites tarjetas generadas; modifica \`scripts/agent/catalog.ts\` y ejecuta
\`bun run agent:map && bun run agent:check\`. El gate compara imports, exports
públicos, contratos y rutas con el catálogo.
`;

const IGNORE = `# Fuente canónica para exclusión de agentes
.env
.env.*
!.env.example

*.pem
*.key
*.p12
*.pfx
*.sqlite
*.db
*.sql.gz

.git/
.worktrees/
node_modules/
dist/
coverage/
descargas/
.superpowers/
apps/api/drizzle/meta/
apps/api/local.db
`;

export const generarArtefactos = (
  catalogo: CatalogoProyecto = catalogoProyecto,
): Map<string, string> => {
  const artefactos = new Map<string, string>();
  artefactos.set("AGENTS.md", renderRootAgents());
  artefactos.set("PROJECT_MAP.md", renderProjectMap(catalogo));
  artefactos.set(
    "project-map.json",
    `${JSON.stringify(mapaNormalizado(catalogo), null, 2)}\n`,
  );
  artefactos.set("CLAUDE.md", ADAPTADOR);
  artefactos.set("GEMINI.md", ADAPTADOR);
  artefactos.set(".github/copilot-instructions.md", ADAPTADOR);
  artefactos.set(".cursor/rules/repository-navigation.mdc", ADAPTADOR);
  artefactos.set(".agentignore", IGNORE);
  artefactos.set(".cursorignore", IGNORE);
  artefactos.set(".geminiignore", IGNORE);

  for (const app of catalogo.applications.filter(
    (item) => item.id !== "worker",
  )) {
    artefactos.set(`${app.path}/README.md`, renderApplicationReadme(app));
    artefactos.set(`${app.path}/AGENTS.md`, renderApplicationAgents(app));
  }

  for (const modulo of catalogo.modules) {
    artefactos.set(
      `${modulo.path}/README.md`,
      `${renderModuloReadme(modulo)}${renderModuloReadmeResto(modulo)}`,
    );
    artefactos.set(`${modulo.path}/module.yaml`, renderModuleYaml(modulo));
  }

  return artefactos;
};
