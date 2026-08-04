import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AsistenteConfiguracion } from "./pagina-setup";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;
let container: HTMLDivElement | undefined;

afterEach(() => {
  if (root) act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

function montar(onCompletar = vi.fn()) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  act(() => root?.render(<AsistenteConfiguracion onCompletar={onCompletar} />));
  return { vista: container, onCompletar };
}

function escribir(nombre: string, valor: string) {
  const elemento = container?.querySelector<
    HTMLInputElement | HTMLTextAreaElement
  >(`[name="${nombre}"]`);
  if (!elemento) throw new Error(`No existe ${nombre}`);
  act(() => {
    const descriptor = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(elemento),
      "value",
    );
    descriptor?.set?.call(elemento, valor);
    elemento.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function pulsar(texto: string) {
  const boton = [...(container?.querySelectorAll("button") ?? [])].find(
    (actual) => actual.textContent?.includes(texto),
  );
  if (!boton) throw new Error(`No existe botón ${texto}`);
  act(() => boton.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

describe("asistente visual de configuración", () => {
  test("muestra orientación, placeholders y errores antes de avanzar", () => {
    const { vista } = montar();
    expect(vista.textContent).toContain("Paso 1 de 3");
    expect(vista.textContent).toContain("Qué necesitarás");
    expect(
      vista.querySelector<HTMLInputElement>('[name="proyectoId"]')?.placeholder,
    ).toBe("ej. mi-proyecto-reportes");
    expect(
      vista.querySelector<HTMLInputElement>('[name="bucket"]')?.placeholder,
    ).toBe("ej. bkt_dwh/POCs/TalendDescargados");
    expect(
      vista.querySelector<HTMLTextAreaElement>('[name="googleJson"]')
        ?.placeholder,
    ).toContain('"type": "service_account"');

    pulsar("Guardar y continuar");
    expect(vista.textContent).toContain(
      "Ingresa el ID del proyecto de Google Cloud.",
    );
    expect(vista.textContent).toContain("Paso 1 de 3");
  });

  test("avanza, vuelve y conserva los datos ingresados", () => {
    const { vista } = montar();
    escribir("proyectoId", "mi-proyecto-reportes");
    escribir("dataset", "reportes_operativos");
    escribir("bucket", "reportes-privados-prod");
    escribir(
      "googleJson",
      JSON.stringify({
        type: "service_account",
        project_id: "mi-proyecto-reportes",
        client_email: "reportes@mi-proyecto.iam.gserviceaccount.com",
        private_key: "MATERIAL_DE_PRUEBA",
      }),
    );
    pulsar("Guardar y continuar");
    expect(vista.textContent).toContain("Paso 2 de 3");
    expect(vista.textContent).toContain("Configuración del correo");

    pulsar("Volver");
    expect(vista.textContent).toContain("Paso 1 de 3");
    expect(
      vista.querySelector<HTMLInputElement>('[name="proyectoId"]')?.value,
    ).toBe("mi-proyecto-reportes");
  });

  test("completa los tres pasos sin mostrar valores sensibles en el resumen", () => {
    const { vista, onCompletar } = montar();
    escribir("proyectoId", "proyecto-pruebas-ui");
    escribir("dataset", "datos_pruebas");
    escribir("bucket", "bucket-pruebas-ui");
    escribir(
      "googleJson",
      JSON.stringify({
        type: "service_account",
        project_id: "proyecto-pruebas-ui",
        client_email: "cuenta@example.test",
        private_key: "MATERIAL_GOOGLE_PRUEBA",
      }),
    );
    pulsar("Guardar y continuar");
    escribir("smtpHost", "smtp.example.test");
    escribir("smtpPuerto", "587");
    escribir("smtpUsuario", "correo@example.test");
    escribir("smtpContrasena", "VALOR_SMTP_PRUEBA");
    escribir("smtpRemitente", "correo@example.test");
    pulsar("Guardar y continuar");
    escribir("adminNombre", "Persona de Prueba");
    escribir("adminCorreo", "admin@example.test");
    escribir("adminContrasena", "VALOR_ADMIN_PRUEBA_2026");

    expect(vista.textContent).toContain("Revisa la configuración");
    expect(vista.textContent).not.toContain("MATERIAL_GOOGLE_PRUEBA");
    expect(vista.textContent).not.toContain("VALOR_SMTP_PRUEBA");
    expect(vista.textContent).not.toContain("VALOR_ADMIN_PRUEBA_2026");
    pulsar("Completar configuración");
    expect(onCompletar).toHaveBeenCalledTimes(1);
    expect(onCompletar).toHaveBeenCalledWith(
      expect.objectContaining({
        proyectoId: "proyecto-pruebas-ui",
        adminCorreo: "admin@example.test",
      }),
    );
  });
});
