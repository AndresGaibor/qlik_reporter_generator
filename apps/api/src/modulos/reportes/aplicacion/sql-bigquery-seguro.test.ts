import { describe, expect, it } from "bun:test";
import {
  normalizarConsultaUnica,
  resolverFuentesSql,
} from "./sql-bigquery-seguro.js";

const scope = {
  projectId: "p",
  dataset: "d",
  datasetsPermitidos: ["other.src"],
};

describe("fuentes SQL y exportación seguras", () => {
  it("califica fuentes y no modifica literales ni comentarios", () => {
    const result = resolverFuentesSql(
      "SELECT 'FROM fake; abc', EXTRACT(YEAR FROM fecha) FROM ventas /* JOIN fake */ WHERE id > 0;",
      scope,
    );
    expect(result.tables).toEqual(["p.d.ventas"]);
    expect(result.sql).toContain("FROM `p.d.ventas`");
    expect(result.sql).toContain("'FROM fake; abc'");
  });
  it("valida todas las fuentes en JOIN, CTE, UNION y subconsulta", () => {
    const sql =
      "WITH x AS (SELECT id FROM ventas) SELECT x.id FROM x JOIN `other.src.b` b ON x.id=b.id WHERE x.id IN (SELECT id FROM d.c) UNION ALL SELECT id FROM d.z";
    const result = resolverFuentesSql(sql, scope);
    expect(result.tables).toEqual([
      "p.d.ventas",
      "other.src.b",
      "p.d.c",
      "p.d.z",
    ]);
    expect(result.sql).toContain("FROM x JOIN");
    expect(() =>
      resolverFuentesSql(sql.replace("other.src.b", "other.secret.b"), scope),
    ).toThrow("FUERA_DE_ALCANCE");
  });
  it("permite fuentes cruzadas explícitas si no se configura allowlist", () => {
    expect(
      resolverFuentesSql("SELECT id FROM `other.src.b`", {
        projectId: "p",
        dataset: "d",
      }).tables,
    ).toEqual(["other.src.b"]);
  });
  it("distingue punto y coma de literal, comentarios y separadores", () => {
    expect(normalizarConsultaUnica("SELECT 'a;b' AS x; -- fin")).toBe(
      "SELECT 'a;b' AS x",
    );
    expect(normalizarConsultaUnica("SELECT 1 /* ; */")).toBe("SELECT 1");
    expect(() => normalizarConsultaUnica("SELECT 1; SELECT 2")).toThrow();
    expect(() => normalizarConsultaUnica("SELECT 'sin cerrar")).toThrow();
  });
});
