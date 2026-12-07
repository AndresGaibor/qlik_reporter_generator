import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { EstadoError } from "./estado-error";

test("muestra un detalle sanitizado y una referencia para soporte", () => {
  const html = renderToStaticMarkup(
    <EstadoError
      titulo="No se pudieron cargar los reportes"
      descripcion="Inténtalo nuevamente."
      referencia="inc-2026-0042"
      mensaje={
        "Authorization: Bearer token-secreto password=hunter2 SELECT * FROM usuarios WHERE id = 1 at handler (/srv/app/src/x.ts:10:5) persona@empresa.com"
      }
    />,
  );

  expect(html).toContain("Información para soporte");
  expect(html).toContain("Referencia: inc-2026-0042");
  expect(html).not.toContain("Bearer");
  expect(html).not.toContain("hunter2");
  expect(html).not.toContain("SELECT");
  expect(html).not.toContain("/srv/");
  expect(html).not.toContain("persona@empresa.com");
});

test("omite referencias con formato inesperado", () => {
  const html = renderToStaticMarkup(
    <EstadoError mensaje="Fallo" referencia="<script>alert(1)</script>" />,
  );
  expect(html).not.toContain("Referencia:");
  expect(html).not.toContain("<script>");
});
