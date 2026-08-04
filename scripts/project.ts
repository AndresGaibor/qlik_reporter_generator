import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface ModuloMapa {
  id: string;
  name: string;
  path: string;
  purpose: string;
  owns: string[];
  doesNotOwn: string[];
  publicEntrypoints: string[];
  dependsOn: string[];
  consumers: string[];
  contracts: string[];
  routes: string[];
  tests: string[];
  commands: Record<string, string>;
  docs: string[];
  instructions: string;
}
interface MapaProyecto {
  modules: ModuloMapa[];
}

const root = resolve(import.meta.dir, "..");
const mapa = JSON.parse(
  readFileSync(resolve(root, "project-map.json"), "utf8"),
) as MapaProyecto;
const [accion = "list", id] = process.argv.slice(2);
const porId = new Map(mapa.modules.map((modulo) => [modulo.id, modulo]));
const lista = (valores: string[]) =>
  valores.length ? valores.join(", ") : "ninguno";

const requerirModulo = () => {
  const modulo = id ? porId.get(id) : undefined;
  if (!modulo) {
    console.error(`Módulo desconocido: ${id ?? "(vacío)"}`);
    console.error(`Disponibles: ${[...porId.keys()].sort().join(", ")}`);
    process.exit(1);
  }
  return modulo;
};

if (accion === "list") {
  for (const modulo of [...mapa.modules].sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    console.log(`${modulo.id.padEnd(30)} ${modulo.path}`);
  }
  process.exit(0);
}

const modulo = requerirModulo();

if (accion === "dependencies") {
  console.log(`Dependencias de ${modulo.id}: ${lista(modulo.dependsOn)}`);
  process.exit(0);
}

if (accion === "dependents") {
  console.log(`Consumidores de ${modulo.id}: ${lista(modulo.consumers)}`);
  process.exit(0);
}

if (accion !== "show") {
  console.error(`Acción desconocida: ${accion}`);
  console.error("Usa: list, show, dependencies o dependents");
  process.exit(1);
}

console.log(`Módulo: ${modulo.id}`);
console.log(`Nombre: ${modulo.name}`);
console.log(`Ruta: ${modulo.path}`);
console.log(`Propósito: ${modulo.purpose}`);
console.log(`Posee: ${lista(modulo.owns)}`);
console.log(`No posee: ${lista(modulo.doesNotOwn)}`);
console.log(`Entradas: ${lista(modulo.publicEntrypoints)}`);
console.log(`Dependencias: ${lista(modulo.dependsOn)}`);
console.log(`Consumidores: ${lista(modulo.consumers)}`);
console.log(`Contratos: ${lista(modulo.contracts)}`);
console.log(`Rutas: ${lista(modulo.routes)}`);
console.log(`Pruebas: ${lista(modulo.tests)}`);
console.log(`Instrucciones: ${modulo.instructions}`);
console.log(`Documentación: ${lista(modulo.docs)}`);
for (const [nombre, comando] of Object.entries(modulo.commands)) {
  console.log(`Comando ${nombre}: ${comando}`);
}
