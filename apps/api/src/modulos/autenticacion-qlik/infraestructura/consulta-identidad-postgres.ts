import { and, eq, sql } from "drizzle-orm";
import {
  membresiasOrganizacion,
  organizaciones,
  tenantsQlik,
  usuarios,
} from "../../../plataforma/persistencia/esquema.js";
import type {
  ConexionDb,
  EntornoLogin,
  TenantQlikAutenticable,
} from "../aplicacion/puertos/repositorio-autenticacion.js";
import { resolverEsSuperadministrador } from "../dominio/superadministrador.js";
import { validarYNormalizarHost } from "../dominio/validador-host-qlik.js";

export async function obtenerTenantPorHost(
  db: ConexionDb,
  host: string,
): Promise<TenantQlikAutenticable | null> {
  const tenant = await db.query.tenantsQlik.findFirst({
    where: eq(tenantsQlik.host, validarYNormalizarHost(host)),
  });
  return tenant
    ? {
        id: tenant.id,
        host: tenant.host,
        estado: tenant.estado as "activo" | "desconectado" | "suspendido",
      }
    : null;
}

export async function obtenerTenantPorId(
  db: ConexionDb,
  id: string,
): Promise<TenantQlikAutenticable | null> {
  const tenant = await db.query.tenantsQlik.findFirst({
    where: eq(tenantsQlik.id, id),
  });
  return tenant
    ? {
        id: tenant.id,
        host: tenant.host,
        estado: tenant.estado as "activo" | "desconectado" | "suspendido",
      }
    : null;
}

export async function obtenerEntornoPredeterminado(
  db: ConexionDb,
): Promise<TenantQlikAutenticable | null> {
  const activas = await db.query.organizaciones.findMany({
    where: eq(organizaciones.estado, "activa"),
  });
  if (activas.length === 0) return null;
  const organizacionesActivas = new Set(activas.map((org) => org.id));
  const tenants = await db.query.tenantsQlik.findMany({
    where: eq(tenantsQlik.estado, "activo"),
  });
  const disponibles = tenants.filter((tenant) =>
    organizacionesActivas.has(tenant.organizacionId),
  );
  // Un solo entorno seleccionable es inequívoco aunque existan organizaciones vacías.
  const unico =
    disponibles.length === 1
      ? disponibles[0]
      : activas.length === 1
        ? disponibles.find((tenant) => tenant.esPrincipal)
        : undefined;
  return unico
    ? {
        id: unico.id,
        host: unico.host,
        estado: unico.estado as "activo" | "desconectado" | "suspendido",
      }
    : null;
}

export async function listarEntornosLogin(
  db: ConexionDb,
): Promise<EntornoLogin[]> {
  const organizacionesActivas = await db.query.organizaciones.findMany({
    where: eq(organizaciones.estado, "activa"),
  });
  if (organizacionesActivas.length === 0) return [];
  const nombrePorOrganizacion = new Map(
    organizacionesActivas.map((org) => [org.id, org.nombre]),
  );
  const tenants = await db.query.tenantsQlik.findMany({
    where: eq(tenantsQlik.estado, "activo"),
  });
  return tenants
    .flatMap((tenant) => {
      const organizacionNombre = nombrePorOrganizacion.get(
        tenant.organizacionId,
      );
      if (!organizacionNombre) return [];
      return [
        {
          id: tenant.id,
          nombre: tenant.nombre,
          organizacionNombre,
          esPrincipal: tenant.esPrincipal,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.organizacionNombre.localeCompare(b.organizacionNombre) ||
        Number(b.esPrincipal) - Number(a.esPrincipal) ||
        (a.nombre ?? "").localeCompare(b.nombre ?? ""),
    );
}

export async function obtenerTenantPorCorreoUsuario(
  db: ConexionDb,
  correo: string,
  superadminMail?: string,
): Promise<TenantQlikAutenticable | null> {
  const correoNormalizado = correo.trim().toLowerCase();

  let superadminCorreos = superadminMail ?? "";
  if (!superadminCorreos) {
    try {
      const resultado = await db.execute(
        sql`SELECT valor FROM app_config WHERE clave = 'superadmin_email' LIMIT 1`,
      );
      const fila = resultado[0] as
        | { valor: Record<string, unknown> }
        | undefined;
      if (fila?.valor?.value) {
        superadminCorreos = String(fila.valor.value);
      }
    } catch {
      // app_config no existe todavía — ignorar
    }
  }

  const usuario = await db.query.usuarios.findFirst({
    where: eq(usuarios.correo, correoNormalizado),
  });

  let organizacionId: string | null = null;

  if (usuario) {
    const membresia = await db.query.membresiasOrganizacion.findFirst({
      where: eq(membresiasOrganizacion.usuarioId, usuario.id),
    });
    if (membresia) {
      organizacionId = membresia.organizacionId;
    }
  }

  if (organizacionId) {
    const org = await db.query.organizaciones.findFirst({
      where: eq(organizaciones.id, organizacionId),
    });

    if (org && org.estado === "activa") {
      const tenantObj = await db.query.tenantsQlik.findFirst({
        where: and(
          eq(tenantsQlik.organizacionId, organizacionId),
          eq(tenantsQlik.estado, "activo"),
        ),
      });
      if (tenantObj) {
        return {
          id: tenantObj.id,
          host: tenantObj.host,
          estado: tenantObj.estado as "activo" | "desconectado" | "suspendido",
        };
      }
    }
  }

  const esSuperadmin = resolverEsSuperadministrador({
    persistido: Boolean(usuario?.esSuperadmin),
    correo: correoNormalizado,
    correosHeredados:
      superadminMail ??
      process.env.SUPERADMINMAIL ??
      process.env.SUPERADMIN_EMAIL,
  });

  if (esSuperadmin) {
    const tenantPrincipal = await db.query.tenantsQlik.findFirst({
      where: eq(tenantsQlik.estado, "activo"),
    });
    if (tenantPrincipal) {
      return {
        id: tenantPrincipal.id,
        host: tenantPrincipal.host,
        estado: tenantPrincipal.estado as
          | "activo"
          | "desconectado"
          | "suspendido",
      };
    }
  }

  return null;
}
