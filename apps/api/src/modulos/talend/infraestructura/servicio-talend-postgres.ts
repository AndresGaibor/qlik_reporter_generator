import type { ConfigurarTalend } from "@qlik/contratos/admin";
import { type InferSelectModel, eq } from "drizzle-orm";
import type { ConexionDb } from "../../../plataforma/persistencia/conexion.js";
import { conexionesDestino } from "../../../plataforma/persistencia/esquema.js";
import {
  type ConfiguracionProveedorTalend,
  ProveedorTokenTalend,
} from "../aplicacion/proveedor-token-talend.js";

interface ServicioCifrado {
  cifrar(valor: string): { cifrado: string; iv: string; tag: string };
  descifrar(cifrado: string, iv: string, tag: string): string;
}

const TIPO = "talend";
type FilaConexion = InferSelectModel<typeof conexionesDestino>;

export class ServicioTalendPostgres {
  constructor(
    private readonly db: ConexionDb,
    private readonly cifrado: ServicioCifrado,
    private readonly proveedor = new ProveedorTokenTalend(),
  ) {}

  async obtener(organizacionId: string, tenantQlikId: string) {
    const fila = await this.fila(organizacionId, tenantQlikId);
    if (!fila) {
      return {
        configurada: false,
        region: null,
        clientId: null,
        secretoMascarado: null,
        tareaId: null,
        espacioId: null,
        audience: null,
        estado: null,
        verificadoEn: null,
        mensajeError: null,
      };
    }
    const config = fila.config as Record<string, unknown>;
    return {
      configurada: true,
      region: texto(config.region),
      clientId: texto(config.clientId),
      secretoMascarado: fila.secretoRefs ? "••••••••" : null,
      tareaId: texto(config.tareaId),
      espacioId: texto(config.espacioId),
      audience: texto(config.audience),
      estado: fila.estado as "activo" | "error" | "desconectado",
      verificadoEn: texto(config.verificadoEn),
      mensajeError: fila.mensajeError,
    };
  }

  async guardar(
    organizacionId: string,
    tenantQlikId: string,
    entrada: ConfigurarTalend,
  ) {
    const existente = await this.fila(organizacionId, tenantQlikId);
    const secreto = entrada.clientSecret
      ? this.cifrado.cifrar(entrada.clientSecret)
      : (existente?.secretoRefs as Record<string, unknown> | undefined);
    if (!secreto) {
      throw new Error(
        "Debes proporcionar el Client Secret de la Service Account de Talend",
      );
    }
    const config = {
      region: entrada.region.trim().toLowerCase(),
      clientId: entrada.clientId.trim(),
      tareaId: entrada.tareaId?.trim() ?? "",
      ...(entrada.espacioId ? { espacioId: entrada.espacioId.trim() } : {}),
      ...(entrada.audience ? { audience: entrada.audience } : {}),
    };
    const valores = {
      organizacionId,
      tenantQlikId,
      tipo: TIPO,
      nombre: "Talend Service Account",
      config,
      secretoRefs: { clientSecret: secreto } as Record<string, unknown>,
      estado: "activo",
      esPredeterminada: true,
      mensajeError: null,
    };
    if (existente) {
      await this.db
        .update(conexionesDestino)
        .set({ ...valores, actualizadoEn: new Date() })
        .where(eq(conexionesDestino.id, existente.id));
    } else {
      await this.db.insert(conexionesDestino).values(valores);
    }
    this.proveedor.limpiar();
    return this.obtener(organizacionId, tenantQlikId);
  }

  async probar(organizacionId: string, tenantQlikId: string) {
    const fila = await this.fila(organizacionId, tenantQlikId);
    if (!fila) {
      throw new Error("Talend no está configurado para este tenant");
    }
    const configuracion = await this.configuracionConSecreto(fila);
    const inicio = Date.now();
    try {
      await this.proveedor.obtenerToken(configuracion);
      await this.db
        .update(conexionesDestino)
        .set({
          estado: "activo",
          mensajeError: null,
          config: {
            ...(fila.config as Record<string, unknown>),
            verificadoEn: new Date().toISOString(),
          },
          actualizadoEn: new Date(),
        })
        .where(eq(conexionesDestino.id, fila.id));
      return {
        exitoso: true,
        mensaje: "Credenciales de Service Account válidas.",
        latenciaMs: Date.now() - inicio,
      };
    } catch (error) {
      const mensaje =
        error instanceof Error ? error.message : "Error de autenticación";
      await this.db
        .update(conexionesDestino)
        .set({
          estado: "error",
          mensajeError: mensaje,
          actualizadoEn: new Date(),
        })
        .where(eq(conexionesDestino.id, fila.id));
      return {
        exitoso: false,
        mensaje,
        latenciaMs: Date.now() - inicio,
      };
    }
  }

  async obtenerToken(
    organizacionId: string,
    tenantQlikId: string,
  ): Promise<string> {
    const fila = await this.fila(organizacionId, tenantQlikId);
    if (!fila) throw new Error("Talend no está configurado para este tenant");
    return this.proveedor.obtenerToken(
      await this.configuracionConSecreto(fila),
    );
  }

  private fila(organizacionId: string, tenantQlikId: string) {
    return this.db.query.conexionesDestino.findFirst({
      where: (tabla, { and: _and, eq: _eq }) =>
        _and(
          _eq(tabla.organizacionId, organizacionId),
          _eq(tabla.tenantQlikId, tenantQlikId),
          _eq(tabla.tipo, TIPO),
          _eq(tabla.esPredeterminada, true),
        ),
    });
  }

  private async configuracionConSecreto(
    fila: FilaConexion | undefined,
  ): Promise<ConfiguracionProveedorTalend> {
    if (!fila) throw new Error("Talend no está configurado");
    const config = fila.config as Record<string, unknown>;
    const refs = fila.secretoRefs as Record<string, unknown>;
    const secreto = refs.clientSecret as
      | { cifrado: string; iv: string; tag: string }
      | undefined;
    if (!secreto) throw new Error("Falta el Client Secret de Talend");
    return {
      region: texto(config.region) ?? "",
      clientId: texto(config.clientId) ?? "",
      clientSecret: this.cifrado.descifrar(
        secreto.cifrado,
        secreto.iv,
        secreto.tag,
      ),
      audience: texto(config.audience) ?? undefined,
    };
  }
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() ? valor.trim() : null;
}
