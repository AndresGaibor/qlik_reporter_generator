#!/usr/bin/env bash
# Basic high-confidence check of tracked files. Complements, does not replace, Gitleaks.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
failed=0
patterns=(
  'AKIA[0-9A-Z]{16}'
  'AIza[0-9A-Za-z_-]{35}'
  'gh[pousr]_[A-Za-z0-9]{30,}'
  'github_pat_[A-Za-z0-9_]{50,}'
  '^[[:space:]]*-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----[[:space:]]*$'
)
for pattern in "${patterns[@]}"; do
  status=0
  git grep -I -l -E -e "$pattern" -- . ':!scripts/ops/secret-scan.sh' || status=$?
  if [[ $status -eq 0 ]]; then
    echo 'Secret scan: possible credential; inspect listed files locally (values not printed).'
    failed=1
  elif [[ $status -ne 1 ]]; then
    echo 'Secret scan: scanner failed.' >&2
    exit "$status"
  fi
done
while IFS= read -r file; do
  case "${file##*/}" in
    .env.example|.env.*.example) ;;
    .env|.env.*) echo "Secret scan: tracked environment file: $file"; failed=1 ;;
  esac
done < <(git ls-files)
if [[ $failed -ne 0 ]]; then exit 1; fi
echo 'Secret scan: basic checks passed.'
