import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { EmptyState } from "./empty-state";
import { ErrorState } from "./error-state";
import { Input } from "./input";
import { StatusBadge } from "./status-badge";

test("Input expone etiqueta accesible y estado inválido", () => {
  const html = renderToStaticMarkup(
    <label>
      Correo
      <Input aria-label="Correo" invalido defaultValue="x" />
    </label>,
  );
  expect(html).toContain('aria-invalid="true"');
  expect(html).toContain("border-danger-600");
  expect(html).toContain("h-10");
});

test("StatusBadge comunica estado con texto, no solo color", () => {
  const html = renderToStaticMarkup(
    <StatusBadge tono="exito" etiqueta="Completada" />,
  );
  expect(html).toContain("Completada");
  expect(html).toContain("bg-emerald-50");
});

test("EmptyState diferencia título, descripción y acciones", () => {
  const html = renderToStaticMarkup(
    <EmptyState
      titulo="Sin resultados"
      descripcion="Ajusta los filtros."
      accion={<button type="button">Crear</button>}
    />,
  );
  expect(html).toContain("Sin resultados");
  expect(html).toContain("Ajusta los filtros.");
  expect(html).toContain("Crear");
});

test("ErrorState ofrece reintento sin confundirse con vacío", () => {
  const html = renderToStaticMarkup(
    <ErrorState
      descripcion="Falló la consulta"
      onReintentar={() => {}}
    />,
  );
  expect(html).toContain('role="alert"');
  expect(html).toContain("Reintentar");
  expect(html).not.toContain("Sin resultados");
});
