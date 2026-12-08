import { ErrorClienteApi } from "@/compartido/api/cliente";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  ModalGestionarAcceso,
  type PermisosRecurso,
  type RecursoGestionAcceso,
} from "./modal-gestionar-acceso";

const usuarios = [
  {
    id: "22222222-2222-4222-8222-222222222222",
    nombre: "Beto Pérez",
    correo: "beto@empresa.com",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    nombre: "Carla Ruiz",
    correo: "carla@empresa.com",
  },
  {
    id: "44444444-4444-4444-8444-444444444444",
    nombre: "Diego Paz",
    correo: null,
  },
];

interface Diferido<T> {
  promise: Promise<T>;
  resolve: (valor: T) => void;
}

function diferido<T>(): Diferido<T> {
  return (
    Promise as unknown as { withResolvers<T>(): Diferido<T> }
  ).withResolvers<T>();
}

const recurso: RecursoGestionAcceso = {
  tipo: "reporte",
  id: "r-1",
  nombre: "Consolidado de ventas",
  detalle: "Espacio: Comercial",
  propietarioNombre: "Ana Torres",
};

const contexto = {
  tenantId: "tenant-1",
  organizacionId: "org-1",
  usuarioId: "11111111-1111-4111-8111-111111111111",
  modoUsuarioFinal: false,
  tenantNombre: "Corporación",
  tenantHost: "tenant.qlikcloud.com",
};

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

interface Opciones {
  recurso?: RecursoGestionAcceso;
  permisos?: PermisosRecurso;
  consultarPermisos?: () => Promise<PermisosRecurso>;
  consultarUsuarios?: () => Promise<typeof usuarios>;
  guardarPermisos?: (entrada: PermisosRecurso) => Promise<unknown>;
  invalidarConsultas?: () => Promise<unknown>;
  onCerrar?: () => void;
  onGuardado?: (aviso?: string) => void;
  contexto?: typeof contexto;
}

async function montar(opciones: Opciones = {}) {
  const props = {
    abierto: true,
    recurso: opciones.recurso ?? recurso,
    contexto: opciones.contexto ?? contexto,
    queryKeyPermisos: ["permisos", contexto.tenantId, recurso.id],
    queryKeyUsuarios: ["usuarios", contexto.tenantId, contexto.organizacionId],
    consultarPermisos:
      opciones.consultarPermisos ??
      vi.fn(
        async () =>
          opciones.permisos ?? {
            todaOrganizacion: false,
            usuarios: [usuarios[0].id],
          },
      ),
    consultarUsuarios:
      opciones.consultarUsuarios ?? vi.fn(async () => usuarios),
    guardarPermisos: opciones.guardarPermisos ?? vi.fn(async () => undefined),
    invalidarConsultas:
      opciones.invalidarConsultas ?? vi.fn(async () => undefined),
    onCerrar: opciones.onCerrar ?? vi.fn(),
    onGuardado: opciones.onGuardado ?? vi.fn(),
  };
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalGestionarAcceso {...props} />
      </QueryClientProvider>,
    );
  });
  return props;
}

function boton(texto: string) {
  return [...container.querySelectorAll("button")].find((item) =>
    item.textContent?.includes(texto),
  );
}

function combobox() {
  return container.querySelector<HTMLInputElement>('[role="combobox"]');
}

function listaAcceso() {
  return container.querySelector('[aria-label="Personas con acceso"]');
}

function listaSugerencias() {
  return container.querySelector('[role="listbox"]');
}

function escribir(valor: string) {
  const input = combobox();
  if (!input) throw new Error("No se encontró el buscador");
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )?.set;
  act(() => {
    setter?.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function tecla(key: string) {
  combobox()?.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
  );
}

async function esperarCargado() {
  await vi.waitFor(() =>
    expect(container.textContent).toContain("Acceso general"),
  );
}

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

test("muestra recurso, alcance, propietario, destinatarios y usuarios no disponibles", async () => {
  await montar({
    permisos: {
      todaOrganizacion: false,
      usuarios: [usuarios[0].id, "99999999-9999-4999-8999-999999999999"],
    },
  });
  await esperarCargado();

  expect(container.textContent).toContain("Compartir");
  expect(container.textContent).toContain("Consolidado de ventas");
  expect(container.textContent).toContain("Espacio: Comercial");
  expect(container.textContent).toContain(
    "No incluye los archivos de las ejecuciones.",
  );
  expect(container.textContent).toContain("Ana Torres");
  expect(container.textContent).toContain("Propietario");
  expect(container.textContent).toContain("Beto Pérez");
  expect(container.textContent).toContain(
    "Todas las personas de la lista pueden acceder al reporte.",
  );
  expect(container.textContent).toContain("Usuario no disponible");
  expect(boton("Guardar cambios")?.hasAttribute("disabled")).toBe(true);
});

test("busca por nombre o correo, selecciona con Enter y evita duplicados", async () => {
  await montar();
  await esperarCargado();

  escribir("carla");
  expect(container.textContent).toContain("Carla Ruiz");
  act(() => tecla("Enter"));

  await vi.waitFor(() =>
    expect(listaAcceso()?.textContent).toContain("carla@empresa.com"),
  );
  expect(boton("Guardar cambios")?.hasAttribute("disabled")).toBe(false);

  escribir("beto");
  expect(listaSugerencias()?.textContent).not.toContain("Beto Pérez");
});

test("retirar un destinatario pide confirmación al cerrar sin guardar", async () => {
  const onCerrar = vi.fn();
  await montar({ onCerrar });
  await esperarCargado();

  await act(async () =>
    container
      .querySelector<HTMLButtonElement>(
        '[aria-label="Quitar acceso a Beto Pérez"]',
      )
      ?.click(),
  );
  expect(listaAcceso()?.textContent).not.toContain("Beto Pérez");

  await act(async () => boton("Cancelar")?.click());
  expect(container.textContent).toContain("¿Descartar los cambios?");
  expect(onCerrar).not.toHaveBeenCalled();

  await act(async () => boton("Descartar cambios")?.click());
  expect(onCerrar).toHaveBeenCalledOnce();
});

test("ampliar a toda la organización exige confirmación y guarda el payload correcto", async () => {
  const guardarPermisos = vi.fn(async () => undefined);
  await montar({ guardarPermisos });
  await esperarCargado();

  const radios = container.querySelectorAll<HTMLInputElement>(
    'input[type="radio"]',
  );
  await act(async () =>
    radios[1].dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await act(async () => boton("Guardar cambios")?.click());

  expect(container.textContent).toContain(
    "¿Compartir con toda la organización?",
  );
  expect(guardarPermisos).not.toHaveBeenCalled();

  await act(async () => boton("Compartir y guardar")?.click());
  await vi.waitFor(() =>
    expect(guardarPermisos).toHaveBeenCalledWith({
      todaOrganizacion: true,
      usuarios: [],
    }),
  );
});

test("revocar todos los accesos compartidos exige confirmación", async () => {
  const guardarPermisos = vi.fn(async () => undefined);
  await montar({ guardarPermisos });
  await esperarCargado();

  await act(async () =>
    container
      .querySelector<HTMLButtonElement>(
        '[aria-label="Quitar acceso a Beto Pérez"]',
      )
      ?.click(),
  );
  await act(async () => boton("Guardar cambios")?.click());
  expect(container.textContent).toContain(
    "¿Retirar todos los accesos compartidos?",
  );
  expect(guardarPermisos).not.toHaveBeenCalled();

  await act(async () => boton("Retirar accesos")?.click());
  await vi.waitFor(() =>
    expect(guardarPermisos).toHaveBeenCalledWith({
      todaOrganizacion: false,
      usuarios: [],
    }),
  );
});

test("un error consultando permisos bloquea el guardado y permite reintentar", async () => {
  const consultarPermisos = vi
    .fn<() => Promise<PermisosRecurso>>()
    .mockRejectedValueOnce(new ErrorClienteApi("Sin permisos", 403))
    .mockResolvedValueOnce({ todaOrganizacion: false, usuarios: [] });

  await montar({ consultarPermisos });
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No se pudo consultar quién tiene acceso",
    ),
  );
  expect(boton("Guardar cambios")).toBeUndefined();

  await act(async () => boton("Reintentar")?.click());
  await esperarCargado();
  expect(consultarPermisos).toHaveBeenCalledTimes(2);
});

test("un error consultando usuarios conserva los permisos y permite reintentar", async () => {
  const consultarUsuarios = vi
    .fn<() => Promise<typeof usuarios>>()
    .mockRejectedValueOnce(new Error("sin red"))
    .mockResolvedValueOnce(usuarios);

  await montar({ consultarUsuarios });
  await esperarCargado();
  expect(container.textContent).toContain("No se pudieron buscar personas.");
  expect(container.textContent).toContain("Persona con acceso");

  await act(async () => boton("Reintentar")?.click());
  await vi.waitFor(() => expect(container.textContent).toContain("Beto Pérez"));
});

test("un error de guardado conserva el borrador y permite reintentar", async () => {
  const guardarPermisos = vi
    .fn<(entrada: PermisosRecurso) => Promise<unknown>>()
    .mockRejectedValueOnce(
      new ErrorClienteApi(
        "No tienes permisos para modificar el acceso.",
        403,
        "SIN_PERMISOS",
      ),
    )
    .mockResolvedValueOnce(undefined);
  await montar({ guardarPermisos });
  await esperarCargado();

  escribir("carla");
  act(() => tecla("Enter"));
  await act(async () => boton("Guardar cambios")?.click());

  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "No tienes permiso para modificar el acceso.",
    ),
  );
  expect(listaAcceso()?.textContent).toContain("Carla Ruiz");
  expect(boton("Guardar cambios")?.hasAttribute("disabled")).toBe(false);

  await act(async () => boton("Guardar cambios")?.click());
  await vi.waitFor(() => expect(guardarPermisos).toHaveBeenCalledTimes(2));
});

test("evita dos solicitudes de guardado por doble clic", async () => {
  const pendiente = diferido<void>();
  const guardarPermisos = vi.fn(() => pendiente.promise);
  await montar({
    guardarPermisos: guardarPermisos as unknown as (
      entrada: PermisosRecurso,
    ) => Promise<unknown>,
  });
  await esperarCargado();

  escribir("carla");
  act(() => tecla("Enter"));

  await act(async () => {
    boton("Guardar cambios")?.click();
    boton("Guardar cambios")?.click();
  });
  expect(guardarPermisos).toHaveBeenCalledTimes(1);

  await act(async () => pendiente.resolve());
  expect(guardarPermisos).toHaveBeenCalledTimes(1);
});

test("detecta cambios externos y permite revisar antes de guardar", async () => {
  const consultarPermisos = vi
    .fn<() => Promise<PermisosRecurso>>()
    .mockResolvedValueOnce({
      todaOrganizacion: false,
      usuarios: [usuarios[0].id],
    })
    .mockResolvedValueOnce({
      todaOrganizacion: false,
      usuarios: [usuarios[1].id],
    });

  await montar({ consultarPermisos });
  await esperarCargado();
  expect(container.textContent).toContain("Beto Pérez");

  await act(async () => {
    await client.refetchQueries({
      queryKey: ["permisos", contexto.tenantId, recurso.id],
    });
  });
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "El acceso cambió mientras editabas.",
    ),
  );
  expect(boton("Guardar cambios")?.hasAttribute("disabled")).toBe(true);

  await act(async () => boton("Revisar acceso")?.click());
  await vi.waitFor(() => expect(container.textContent).toContain("Carla Ruiz"));
  expect(container.textContent).not.toContain(
    "El acceso cambió mientras editabas.",
  );
});

test("al cambiar de tenant reinicia el formulario con los permisos del nuevo entorno", async () => {
  await montar();
  await esperarCargado();
  expect(container.textContent).toContain("Beto Pérez");

  const consultarPermisos = vi.fn(async () => ({
    todaOrganizacion: false,
    usuarios: [usuarios[1].id],
  }));
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ModalGestionarAcceso
          abierto
          recurso={recurso}
          contexto={{ ...contexto, tenantId: "tenant-2" }}
          queryKeyPermisos={["permisos", "tenant-2", recurso.id]}
          queryKeyUsuarios={["usuarios", "tenant-2", contexto.organizacionId]}
          consultarPermisos={consultarPermisos}
          consultarUsuarios={async () => usuarios}
          guardarPermisos={async () => undefined}
          invalidarConsultas={async () => undefined}
          onCerrar={vi.fn()}
          onGuardado={vi.fn()}
        />
      </QueryClientProvider>,
    );
  });

  await vi.waitFor(() =>
    expect(listaAcceso()?.textContent).toContain("Carla Ruiz"),
  );
  expect(listaAcceso()?.textContent).not.toContain("Beto Pérez");
  expect(consultarPermisos).toHaveBeenCalled();
});

test("excluye al propietario de la búsqueda aunque no esté añadido", async () => {
  await montar({
    recurso: {
      ...recurso,
      propietarioId: usuarios[0].id,
      propietarioNombre: "Beto Pérez",
      propietarioCorreo: "beto@empresa.com",
    },
    permisos: { todaOrganizacion: false, usuarios: [] },
  });
  await esperarCargado();
  escribir("beto");
  expect(listaSugerencias()?.textContent).not.toContain("Beto Pérez");
  expect(listaSugerencias()?.textContent).toContain(
    "No encontramos personas con ese nombre o correo.",
  );
});

test("avisa cuando hay más coincidencias que las visibles", async () => {
  const muchos = Array.from({ length: 10 }, (_, indice) => ({
    id: `0000000${indice}-0000-4000-8000-00000000000${indice}`,
    nombre: `Persona ${indice}`,
    correo: `persona${indice}@empresa.com`,
  }));
  await montar({
    consultarUsuarios: async () => muchos,
    permisos: { todaOrganizacion: false, usuarios: [] },
  });
  await esperarCargado();
  escribir("Persona");
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "Mostrando las primeras 8 coincidencias.",
    ),
  );
  expect(container.querySelectorAll('[role="option"]')).toHaveLength(8);
});
