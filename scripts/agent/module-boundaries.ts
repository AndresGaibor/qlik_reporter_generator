import { existsSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

export interface ModuloAuditable {
  id: string;
  path: string;
  dependsOn: string[];
  publicEntrypoints: string[];
  routes: string[];
}

export interface MapeoImportacion {
  prefix: string;
  path: string;
}

export interface AuditoriaRutaTanStack {
  kind: "tanstack";
  moduleId: string;
  files: string[];
}

export interface AuditoriaRutaHono {
  kind: "hono";
  compositionFiles: string[];
}

export type AuditoriaRuta = AuditoriaRutaTanStack | AuditoriaRutaHono;

export type TipoViolacionLimite =
  | "dependencia-no-declarada"
  | "entrada-no-publica"
  | "ruta-no-documentada";

export interface ViolacionLimite {
  tipo: TipoViolacionLimite;
  archivo: string;
  linea: number;
  moduloOrigen: string;
  moduloDestino?: string;
  especificador?: string;
  ruta?: string;
  mensaje: string;
}

export interface OpcionesAuditoriaLimites {
  root: string;
  modules: ModuloAuditable[];
  aliases?: MapeoImportacion[];
  packages?: MapeoImportacion[];
  routeAudits?: AuditoriaRuta[];
}

export interface ResultadoAuditoriaLimites {
  violaciones: ViolacionLimite[];
  dependenciasObservadas: Array<{ origen: string; destino: string }>;
}

interface ImportacionEncontrada {
  especificador: string;
  linea: number;
}

const extensionesCodigo = new Set([".ts", ".tsx", ".mts", ".cts"]);
const esArchivoPrueba = (nombre: string) =>
  /\.(?:test|spec)\.[cm]?tsx?$/.test(nombre);
const normalizar = (ruta: string) =>
  ruta.split(sep).join("/").replace(/^\.\//, "");
const sinExtension = (ruta: string) =>
  ruta.replace(/\.(?:[cm]?ts|tsx|jsx|js)$/, "");
const sinIndice = (ruta: string) => sinExtension(ruta).replace(/\/index$/, "");
const rutaModulo = (root: string, modulo: ModuloAuditable) =>
  resolve(root, modulo.path);

const listarCodigo = async (directorio: string): Promise<string[]> => {
  if (!existsSync(directorio)) return [];
  const entradas = await readdir(directorio, { withFileTypes: true });
  const archivos: string[] = [];
  for (const entrada of entradas) {
    if (entrada.name === "node_modules" || entrada.name === ".git") continue;
    const ruta = join(directorio, entrada.name);
    if (entrada.isDirectory()) archivos.push(...(await listarCodigo(ruta)));
    else if (
      extensionesCodigo.has(extname(entrada.name)) &&
      !esArchivoPrueba(entrada.name)
    ) {
      archivos.push(ruta);
    }
  }
  return archivos;
};

const extraerImportaciones = (contenido: string, archivo: string) => {
  const fuente = ts.createSourceFile(
    archivo,
    contenido,
    ts.ScriptTarget.Latest,
    true,
    archivo.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const importaciones: ImportacionEncontrada[] = [];
  const registrar = (nodo: ts.Node, literal: ts.Expression | undefined) => {
    if (!literal || !ts.isStringLiteralLike(literal)) return;
    const posicion = fuente.getLineAndCharacterOfPosition(
      nodo.getStart(fuente),
    );
    importaciones.push({
      especificador: literal.text,
      linea: posicion.line + 1,
    });
  };

  const visitar = (nodo: ts.Node): void => {
    if (ts.isImportDeclaration(nodo) || ts.isExportDeclaration(nodo)) {
      registrar(nodo, nodo.moduleSpecifier);
    } else if (ts.isCallExpression(nodo)) {
      const esImportDinamico =
        nodo.expression.kind === ts.SyntaxKind.ImportKeyword;
      const esRequire =
        ts.isIdentifier(nodo.expression) && nodo.expression.text === "require";
      if (esImportDinamico || esRequire) registrar(nodo, nodo.arguments[0]);
    }
    ts.forEachChild(nodo, visitar);
  };
  visitar(fuente);
  return importaciones;
};

const resolverEspecificador = (
  archivoRelativo: string,
  especificador: string,
  mapeos: MapeoImportacion[],
) => {
  if (especificador.startsWith(".")) {
    return normalizar(join(dirname(archivoRelativo), especificador));
  }
  const mapeo = [...mapeos]
    .sort((a, b) => b.prefix.length - a.prefix.length)
    .find(({ prefix }) => especificador.startsWith(prefix));
  if (!mapeo) return null;
  const resto = especificador.slice(mapeo.prefix.length);
  return normalizar(join(mapeo.path, resto));
};

const propietarioDe = (
  ruta: string,
  modulosOrdenados: ModuloAuditable[],
): ModuloAuditable | undefined => {
  const objetivo = normalizar(ruta);
  return modulosOrdenados.find((modulo) => {
    const base = normalizar(modulo.path).replace(/\/$/, "");
    return objetivo === base || objetivo.startsWith(`${base}/`);
  });
};

const entradaAbsoluta = (modulo: ModuloAuditable, entrada: string) => {
  const normalizada = normalizar(entrada);
  const baseModulo = normalizar(modulo.path).replace(/\/$/, "");
  if (
    normalizada === baseModulo ||
    normalizada.startsWith(`${baseModulo}/`) ||
    normalizada.startsWith("apps/") ||
    normalizada.startsWith("packages/") ||
    normalizada.startsWith("scripts/")
  ) {
    return normalizada;
  }
  return normalizar(join(modulo.path, normalizada));
};

const esEntradaPublica = async (
  root: string,
  modulo: ModuloAuditable,
  destino: string,
) => {
  const objetivo = sinIndice(normalizar(destino));
  for (const entrada of modulo.publicEntrypoints) {
    const publica = entradaAbsoluta(modulo, entrada);
    const publicaNormalizada = sinIndice(publica);
    if (objetivo === publicaNormalizada) return true;
    const absoluta = resolve(root, publica);
    if (existsSync(absoluta) && (await stat(absoluta)).isDirectory()) {
      if (objetivo.startsWith(`${publicaNormalizada}/`)) return true;
    }
  }
  return false;
};

const extraerRutasTanStack = (contenido: string, archivo: string) => {
  const fuente = ts.createSourceFile(
    archivo,
    contenido,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const rutas: Array<{ ruta: string; linea: number }> = [];
  const visitar = (nodo: ts.Node): void => {
    if (
      ts.isCallExpression(nodo) &&
      ts.isIdentifier(nodo.expression) &&
      nodo.expression.text === "createRoute"
    ) {
      const configuracion = nodo.arguments[0];
      if (configuracion && ts.isObjectLiteralExpression(configuracion)) {
        const propiedad = configuracion.properties.find(
          (candidata): candidata is ts.PropertyAssignment =>
            ts.isPropertyAssignment(candidata) &&
            ((ts.isIdentifier(candidata.name) &&
              candidata.name.text === "path") ||
              (ts.isStringLiteral(candidata.name) &&
                candidata.name.text === "path")),
        );
        if (propiedad && ts.isStringLiteralLike(propiedad.initializer)) {
          const posicion = fuente.getLineAndCharacterOfPosition(
            propiedad.initializer.getStart(fuente),
          );
          rutas.push({
            ruta: propiedad.initializer.text,
            linea: posicion.line + 1,
          });
        }
      }
    }
    ts.forEachChild(nodo, visitar);
  };
  visitar(fuente);
  return rutas;
};

const extraerMontajesHono = (
  contenido: string,
  archivo: string,
  mapeos: MapeoImportacion[],
  modulosOrdenados: ModuloAuditable[],
) => {
  const fuente = ts.createSourceFile(
    archivo,
    contenido,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );
  const bindings = new Map<string, ModuloAuditable>();
  for (const sentencia of fuente.statements) {
    if (!ts.isImportDeclaration(sentencia)) continue;
    if (!ts.isStringLiteralLike(sentencia.moduleSpecifier)) continue;
    const destino = resolverEspecificador(
      archivo,
      sentencia.moduleSpecifier.text,
      mapeos,
    );
    if (!destino) continue;
    const propietario = propietarioDe(destino, modulosOrdenados);
    if (!propietario || !sentencia.importClause) continue;
    if (sentencia.importClause.name) {
      bindings.set(sentencia.importClause.name.text, propietario);
    }
    const nombrados = sentencia.importClause.namedBindings;
    if (nombrados && ts.isNamedImports(nombrados)) {
      for (const elemento of nombrados.elements) {
        bindings.set(elemento.name.text, propietario);
      }
    }
  }

  const montajes: Array<{
    modulo: ModuloAuditable;
    ruta: string;
    linea: number;
  }> = [];
  const visitar = (nodo: ts.Node): void => {
    if (
      ts.isCallExpression(nodo) &&
      ts.isPropertyAccessExpression(nodo.expression) &&
      nodo.expression.name.text === "route"
    ) {
      const ruta = nodo.arguments[0];
      const aplicacion = nodo.arguments[1];
      const fabrica =
        aplicacion && ts.isCallExpression(aplicacion)
          ? aplicacion.expression
          : aplicacion;
      if (
        ruta &&
        ts.isStringLiteralLike(ruta) &&
        fabrica &&
        ts.isIdentifier(fabrica)
      ) {
        const modulo = bindings.get(fabrica.text);
        if (modulo) {
          const posicion = fuente.getLineAndCharacterOfPosition(
            ruta.getStart(fuente),
          );
          montajes.push({
            modulo,
            ruta: ruta.text.replace(/\/$/, "") || "/",
            linea: posicion.line + 1,
          });
        }
      }
    }
    ts.forEachChild(nodo, visitar);
  };
  visitar(fuente);
  return montajes;
};

const rutasRelacionadas = (declarada: string, observada: string) => {
  const limpiar = (ruta: string) => ruta.replace(/\/$/, "") || "/";
  const a = limpiar(declarada);
  const b = limpiar(observada);
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`);
};

const auditarRutas = async (
  opciones: OpcionesAuditoriaLimites,
  modulosPorId: Map<string, ModuloAuditable>,
  modulosOrdenados: ModuloAuditable[],
  mapeos: MapeoImportacion[],
) => {
  const violaciones: ViolacionLimite[] = [];
  for (const auditoria of opciones.routeAudits ?? []) {
    if (auditoria.kind === "tanstack") {
      const modulo = modulosPorId.get(auditoria.moduleId);
      if (!modulo) continue;
      for (const archivo of auditoria.files) {
        const absoluta = resolve(opciones.root, archivo);
        if (!existsSync(absoluta)) continue;
        const contenido = await readFile(absoluta, "utf8");
        for (const encontrada of extraerRutasTanStack(contenido, archivo)) {
          if (modulo.routes.includes(encontrada.ruta)) continue;
          violaciones.push({
            tipo: "ruta-no-documentada",
            archivo: normalizar(archivo),
            linea: encontrada.linea,
            moduloOrigen: modulo.id,
            ruta: encontrada.ruta,
            mensaje: `${modulo.id} define ${encontrada.ruta} pero no la declara en routes.`,
          });
        }
      }
      continue;
    }

    for (const archivo of auditoria.compositionFiles) {
      const absoluta = resolve(opciones.root, archivo);
      if (!existsSync(absoluta)) continue;
      const contenido = await readFile(absoluta, "utf8");
      const montajes = extraerMontajesHono(
        contenido,
        normalizar(archivo),
        mapeos,
        modulosOrdenados,
      );
      for (const montaje of montajes) {
        if (
          montaje.modulo.routes.some((ruta) =>
            rutasRelacionadas(ruta, montaje.ruta),
          )
        ) {
          continue;
        }
        violaciones.push({
          tipo: "ruta-no-documentada",
          archivo: normalizar(archivo),
          linea: montaje.linea,
          moduloOrigen: montaje.modulo.id,
          ruta: montaje.ruta,
          mensaje: `${montaje.modulo.id} se monta en ${montaje.ruta} pero no lo declara en routes.`,
        });
      }
    }
  }
  return violaciones;
};

export const auditarLimitesModulares = async (
  opciones: OpcionesAuditoriaLimites,
): Promise<ResultadoAuditoriaLimites> => {
  const modulosOrdenados = [...opciones.modules].sort(
    (a, b) => b.path.length - a.path.length,
  );
  const modulosPorId = new Map(
    opciones.modules.map((modulo) => [modulo.id, modulo]),
  );
  const mapeos = [...(opciones.aliases ?? []), ...(opciones.packages ?? [])];
  const violaciones: ViolacionLimite[] = [];
  const dependencias = new Set<string>();

  for (const modulo of opciones.modules) {
    const archivos = await listarCodigo(rutaModulo(opciones.root, modulo));
    for (const archivoAbsoluto of archivos) {
      const archivo = normalizar(relative(opciones.root, archivoAbsoluto));
      const contenido = await readFile(archivoAbsoluto, "utf8");
      for (const importacion of extraerImportaciones(contenido, archivo)) {
        const destino = resolverEspecificador(
          archivo,
          importacion.especificador,
          mapeos,
        );
        if (!destino) continue;
        const moduloDestino = propietarioDe(destino, modulosOrdenados);
        if (!moduloDestino || moduloDestino.id === modulo.id) continue;

        dependencias.add(`${modulo.id}\0${moduloDestino.id}`);
        if (!modulo.dependsOn.includes(moduloDestino.id)) {
          violaciones.push({
            tipo: "dependencia-no-declarada",
            archivo,
            linea: importacion.linea,
            moduloOrigen: modulo.id,
            moduloDestino: moduloDestino.id,
            especificador: importacion.especificador,
            mensaje: `${modulo.id} importa ${moduloDestino.id} pero no lo declara en dependsOn.`,
          });
          continue;
        }

        if (!(await esEntradaPublica(opciones.root, moduloDestino, destino))) {
          violaciones.push({
            tipo: "entrada-no-publica",
            archivo,
            linea: importacion.linea,
            moduloOrigen: modulo.id,
            moduloDestino: moduloDestino.id,
            especificador: importacion.especificador,
            mensaje: `${modulo.id} accede a una entrada interna de ${moduloDestino.id}.`,
          });
        }
      }
    }
  }

  violaciones.push(
    ...(await auditarRutas(opciones, modulosPorId, modulosOrdenados, mapeos)),
  );
  const dependenciasObservadas = [...dependencias]
    .map((relacion) => {
      const [origen, destino] = relacion.split("\0");
      return { origen, destino };
    })
    .sort((a, b) =>
      a.origen === b.origen
        ? a.destino.localeCompare(b.destino)
        : a.origen.localeCompare(b.origen),
    );

  return {
    violaciones: violaciones.sort((a, b) =>
      a.archivo === b.archivo
        ? a.linea - b.linea
        : a.archivo.localeCompare(b.archivo),
    ),
    dependenciasObservadas,
  };
};
