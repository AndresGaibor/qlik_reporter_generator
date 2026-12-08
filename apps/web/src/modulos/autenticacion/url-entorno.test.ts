import { expect, test } from "vitest";
import { urlQlikCloud } from "./url-entorno";

test("acepta solo hosts HTTPS sin ruta", () => {
  expect(urlQlikCloud("empresa.qlikcloud.com")).toBe(
    "https://empresa.qlikcloud.com/",
  );
  expect(urlQlikCloud("empresa.qlikcloud.com/ruta")).toBeNull();
  expect(urlQlikCloud("empresa.qlikcloud.com?x=1")).toBeNull();
  expect(urlQlikCloud("https://empresa.qlikcloud.com")).toBeNull();
  expect(urlQlikCloud("")).toBeNull();
});
