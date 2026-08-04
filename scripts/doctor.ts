import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
let errores = 0;

const estado = (ok: boolean, mensaje: string, solucion?: string) => {
  console.log(`${ok ? "✓" : "✗"} ${mensaje}`);
  if (!ok) {
    errores += 1;
    if (solucion) console.log(`  Solución: ${solucion}`);
  }
};

console.log("Plataforma Reportes Doctor\n");
const [major, minor] = Bun.version.split(".").map(Number);
estado(
  major > 1 || (major === 1 && minor >= 3),
  `Bun ${Bun.version}`,
  "instala Bun 1.3 o posterior",
);

for (const ruta of [
  "package.json",
  "bun.lock",
  "AGENTS.md",
  "PROJECT_MAP.md",
  "project-map.json",
]) {
  estado(
    existsSync(resolve(root, ruta)),
    `Existe ${ruta}`,
    "ejecuta bun run agent:map",
  );
}

estado(
  existsSync(resolve(root, "node_modules")),
  "Dependencias instaladas",
  "ejecuta bun install --frozen-lockfile",
);

const documentos = Bun.spawnSync({
  cmd: ["bun", "run", "agent:check"],
  cwd: root,
  stdout: "pipe",
  stderr: "pipe",
  env: process.env,
});
estado(
  documentos.exitCode === 0,
  "Documentación para agentes sincronizada",
  "ejecuta bun run agent:map",
);

const git = Bun.spawnSync({
  cmd: ["git", "status", "--short"],
  cwd: root,
  stdout: "pipe",
  stderr: "pipe",
});
if (git.exitCode === 0 && git.stdout.toString().trim()) {
  console.log(
    "! Hay cambios locales; consérvalos y revisa el diff antes de commit.",
  );
}

if (errores > 0) {
  console.error(`\nDiagnóstico fallido: ${errores} problema(s).`);
  process.exit(1);
}
console.log("\nEntorno listo para trabajar.");
