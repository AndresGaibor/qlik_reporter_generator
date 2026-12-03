import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Button } from "./button";

test("usa type button por defecto para evitar envíos accidentales", () => {
  const html = renderToStaticMarkup(<Button>Guardar</Button>);
  expect(html).toContain('type="button"');
  expect(html).toContain("text-label");
});

test("respeta type submit cuando el formulario lo requiere", () => {
  const html = renderToStaticMarkup(<Button type="submit">Enviar</Button>);
  expect(html).toContain('type="submit"');
});

test("loading bloquea el botón y anuncia el estado ocupado", () => {
  const html = renderToStaticMarkup(<Button loading>Guardando</Button>);
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain("disabled");
  expect(html).toContain("animate-spin");
});

test("asChild conserva el elemento enlace sin inyectar type", () => {
  const html = renderToStaticMarkup(
    <Button asChild variant="outline">
      <a href="/reportes">Ir a reportes</a>
    </Button>,
  );
  expect(html).toContain("<a");
  expect(html).toContain('href="/reportes"');
  expect(html).not.toContain("type=");
});

test("aplica variantes y tamaños declarados", () => {
  const html = renderToStaticMarkup(
    <Button variant="destructive" size="sm">
      Eliminar
    </Button>,
  );
  expect(html).toContain("bg-[var(--color-danger-600)]");
  expect(html).toContain("h-8");
});
