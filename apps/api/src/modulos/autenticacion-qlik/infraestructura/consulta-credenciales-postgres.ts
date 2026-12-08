import { and, eq } from "drizzle-orm";
import { credencialesQlik } from "../../../plataforma/persistencia/esquema.js";
import type {
  ConexionDb,
  ServicioCifradoPuerto,
  TokenRefrescoQlik,
} from "../aplicacion/puertos/repositorio-autenticacion.js";
import type {
  CredencialesQlik,
  InfoSesion,
  TokensQlik,
} from "../dominio/modelos.js";

interface PaqueteCifrado {
  cifrado: string;
  iv: string;
  tag: string;
}

export async function obtenerCredenciales(
  db: ConexionDb,
  cifrado: ServicioCifradoPuerto,
  infoSesion: InfoSesion,
): Promise<CredencialesQlik | null> {
  const credencial = await db.query.credencialesQlik.findFirst({
    where: eq(credencialesQlik.identidadQlikId, infoSesion.identidadQlikId),
  });
  if (
    !credencial ||
    credencial.estado !== "activa" ||
    credencial.tokenExpiraEn <= new Date()
  ) {
    return null;
  }
  try {
    const datos = leerPaquete(credencial.tokenAccesoCifrado);
    return {
      host: infoSesion.tenantHost,
      token: cifrado.descifrar(datos.cifrado, datos.iv, datos.tag),
    };
  } catch {
    return null;
  }
}

export async function obtenerTokenRefresco(
  db: ConexionDb,
  cifrado: ServicioCifradoPuerto,
  infoSesion: InfoSesion,
): Promise<TokenRefrescoQlik | null> {
  const credencial = await db.query.credencialesQlik.findFirst({
    where: eq(credencialesQlik.identidadQlikId, infoSesion.identidadQlikId),
  });
  if (
    !credencial ||
    credencial.estado !== "activa" ||
    !credencial.tokenRefrescoCifrado
  ) {
    return null;
  }
  try {
    const datos = leerPaquete(credencial.tokenRefrescoCifrado);
    return {
      token: cifrado.descifrar(datos.cifrado, datos.iv, datos.tag),
      version: credencial.version,
    };
  } catch {
    return null;
  }
}

export async function guardarTokensRenovados(
  db: ConexionDb,
  cifrado: ServicioCifradoPuerto,
  infoSesion: InfoSesion,
  tokens: TokensQlik,
  versionEsperada: number,
): Promise<boolean> {
  const acceso = JSON.stringify(cifrado.cifrar(tokens.tokenAcceso));
  const refresco = tokens.tokenRefresco
    ? JSON.stringify(cifrado.cifrar(tokens.tokenRefresco))
    : undefined;
  const filas = await db
    .update(credencialesQlik)
    .set({
      tokenAccesoCifrado: acceso,
      ...(refresco ? { tokenRefrescoCifrado: refresco } : {}),
      tokenExpiraEn: new Date(Date.now() + tokens.expiraEnSegundos * 1000),
      scopes: tokens.scopes,
      estado: "activa",
      version: versionEsperada + 1,
      actualizadoEn: new Date(),
    })
    .where(
      and(
        eq(credencialesQlik.identidadQlikId, infoSesion.identidadQlikId),
        eq(credencialesQlik.version, versionEsperada),
        eq(credencialesQlik.estado, "activa"),
      ),
    )
    .returning({ id: credencialesQlik.id });
  return filas.length > 0;
}

export async function marcarCredencialInvalida(
  db: ConexionDb,
  infoSesion: InfoSesion,
): Promise<void> {
  await db
    .update(credencialesQlik)
    .set({ estado: "expirada", actualizadoEn: new Date() })
    .where(eq(credencialesQlik.identidadQlikId, infoSesion.identidadQlikId));
}

function leerPaquete(valor: string): PaqueteCifrado {
  const datos = JSON.parse(valor) as Partial<PaqueteCifrado>;
  if (
    typeof datos.cifrado !== "string" ||
    typeof datos.iv !== "string" ||
    typeof datos.tag !== "string"
  ) {
    throw new Error("Paquete cifrado inválido");
  }
  return { cifrado: datos.cifrado, iv: datos.iv, tag: datos.tag };
}
