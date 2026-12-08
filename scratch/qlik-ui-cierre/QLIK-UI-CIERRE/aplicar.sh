#!/usr/bin/env bash
set -euo pipefail
DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
if [[ -n "$(git status --porcelain)" ]]; then
  echo 'El repositorio tiene cambios locales. Guarda los cambios en un commit antes de aplicar.' >&2
  exit 1
fi
PATCHES=("$DIR/01-explorador.patch" "$DIR/02a-estados-admin.patch" "$DIR/02b-tabla-admin.patch" "$DIR/02c-cancelacion.patch" "$DIR/03-configuracion-entrada.patch")
printf 'HEAD: %s\n' "$(git rev-parse HEAD)"
git apply --check "${PATCHES[@]}"
git apply "${PATCHES[@]}"
git diff --check
printf '\nParches aplicados. Completa CIERRE-FINAL-PARA-AGENTE.md, valida y revisa antes del commit.\n'
