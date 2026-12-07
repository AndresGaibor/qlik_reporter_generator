#!/usr/bin/env python3
"""Compare real Qlik and BigQuery CSV exports; never invent a reference."""
import argparse
import csv
import json
from collections import Counter
from pathlib import Path


def read_export(path, cases, row_ids):
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames is None or len(reader.fieldnames) != 2 or set(reader.fieldnames) != {"caso", "fila"}:
            raise ValueError(f"{path}: se requieren columnas caso,fila")
        data = Counter((row["caso"], row["fila"]) for row in reader)
    expected_markers = {("__inicio", "__inicio"), *((case, "__caso") for case in cases), *(("__datos", row) for row in row_ids)}
    allowed = expected_markers | {(case, row) for case in cases for row in row_ids}
    unexpected = set(data) - allowed
    missing = expected_markers - set(data)
    duplicates = [key for key, count in data.items() if count != 1]
    if unexpected or missing or duplicates:
        raise ValueError(f"{path}: exportación incompleta o inválida: inesperados={len(unexpected)}, marcadores ausentes={len(missing)}, duplicados={len(duplicates)}")
    return set(data) - expected_markers


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("qlik", type=Path)
    parser.add_argument("bigquery", type=Path)
    args = parser.parse_args()
    try:
        manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
        cases, row_ids = set(manifest["cases"]), set(manifest["rowIds"])
        if not cases or not row_ids:
            raise ValueError("Manifiesto vacío")
        qlik = read_export(args.qlik, cases, row_ids)
        bigquery = read_export(args.bigquery, cases, row_ids)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(2, f"ERROR: {error}\n")
    differences = sorted(qlik ^ bigquery)
    for case, row in differences:
        print(f"DIFF caso={case} fila={row} qlik={int((case, row) in qlik)} bigquery={int((case, row) in bigquery)}")
    failed = len({case for case, _ in differences})
    print(f"Casos iguales: {len(cases) - failed}/{len(cases)}; filas divergentes: {len(differences)}")
    return 1 if differences else 0


if __name__ == "__main__":
    raise SystemExit(main())
