import { readFileSync } from "node:fs";
import { resolve } from "node:path";

interface ModuloMapa {
  id: string;
  path: string;
  commands: Record<string, string>;
}
interface MapaProyecto {
  modules: ModuloMapa[];
}

const root = resolve(import.meta.dir, "..");
const argumentos = process.argv.slice(2);
const ejecutar = argumentos.includes("--run");
const base = argumentos.find((arg) => arg.startsWith("--base="))?.slice(7);
const mapa = JSON.parse(
  readFileSync(resolve(root, "project-map.json"), "utf8"),
) as MapaProyecto;

const git = (...args: string[]) => {
  const resultado = Bun.spawnSync({
    cmd: ["git", ...args],
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  return resultado.exitCode === 0
    ? resultado.stdout.toString().split("\n").filter(Boolean)
    : [];
};

const archivos = new Set<string>();
if (base)
  for (const ruta of git("diff", "--name-only", `${base}...HEAD`))
    archivos.add(ruta);
for (const ruta of git("diff", "--name-only")) archivos.add(ruta);
for (const ruta of git("diff", "--cached", "--name-only")) archivos.add(ruta);
for (const ruta of git("ls-files", "--others", "--exclude-standard"))
  archivos.add(ruta);

const modulos = [...mapa.modules].sort((a, b) => b.path.length - a.path.length);
const afectados = new Map<string, ModuloMapa>();
let tocaInfraestructuraRaiz = false;
let tocaDocumentacionAgentes = false;

for (const archivo of archivos) {
  const modulo = modulos.find(
    (candidato) =>
      archivo === candidato.path || archivo.startsWith(`${candidato.path}/`),
  );
  if (modulo) afectados.set(modulo.id, modulo);
  if (
    /^(package\.json|bun\.lock|tsconfig|biome|Dockerfile|compose|\.github\/)/.test(
      archivo,
    )
  ) {
    tocaInfraestructuraRaiz = true;
  }
  if (
    /^(AGENTS\.md|PROJECT_MAP\.md|project-map\.json|scripts\/agent\/|scripts\/(generate-project-map|check-agent-docs|project|doctor|check-affected)\.ts)/.test(
      archivo,
    )
  ) {
    tocaDocumentacionAgentes = true;
  }
}

console.log(`Archivos cambiados: ${archivos.size}`);
console.log(
  `Módulos afectados: ${afectados.size ? [...afectados.keys()].sort().join(", ") : "ninguno"}`,
);

const comandos = new Set<string>();
if (tocaDocumentacionAgentes) comandos.add("bun run agent:check");
for (const modulo of afectados.values()) {
  if (modulo.commands.test) comandos.add(modulo.commands.test);
}
if (afectados.size > 0 || tocaInfraestructuraRaiz)
  comandos.add("bun run typecheck");
if (tocaInfraestructuraRaiz) comandos.add("bun run lint");

if (comandos.size === 0) comandos.add("bun run agent:check");
console.log("Gates recomendados:");
for (const comando of comandos) console.log(`- ${comando}`);

if (!ejecutar) process.exit(0);

for (const comando of comandos) {
  console.log(`\n> ${comando}`);
  const resultado = Bun.spawnSync({
    cmd: ["sh", "-lc", comando],
    cwd: root,
    stdout: "inherit",
    stderr: "inherit",
    env: process.env,
  });
  if (resultado.exitCode !== 0) process.exit(resultado.exitCode);
}
