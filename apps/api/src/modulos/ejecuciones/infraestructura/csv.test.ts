import { describe, expect, test } from "bun:test";
import { codificarFilaCsv, nombreParteCsv } from "./csv";
describe("CSV de exportación", () => {
  test("escapa comas, comillas, saltos y valores nulos", () => {
    expect(codificarFilaCsv(["a,b", 'c"d', "línea\nnueva", null, 4])).toBe(
      '"a,b","c""d","línea\nnueva",,4\n',
    );
  });
  test("genera nombres ordenables", () =>
    expect(nombreParteCsv(12)).toBe("parte-012.csv"));
});
