import crypto from "node:crypto";
const ALGORITMO = "aes-256-gcm";
export class ServicioCifrado {
  private readonly clave: Buffer;
  constructor(clavePrincipal: string) {
    this.clave = Buffer.from(clavePrincipal, "base64");
    if (this.clave.length !== 32)
      throw new Error(
        "CIFRADO_CLAVE_PRINCIPAL debe contener 32 bytes en base64",
      );
  }
  cifrar(textoPlano: string) {
    const iv = crypto.randomBytes(12);
    const cifrador = crypto.createCipheriv(ALGORITMO, this.clave, iv);
    const cifrado = Buffer.concat([
      cifrador.update(textoPlano, "utf8"),
      cifrador.final(),
    ]);
    return {
      cifrado: cifrado.toString("base64"),
      iv: iv.toString("base64"),
      tag: cifrador.getAuthTag().toString("base64"),
    };
  }
  descifrar(cifrado: string, iv: string, tag: string) {
    const descifrador = crypto.createDecipheriv(
      ALGORITMO,
      this.clave,
      Buffer.from(iv, "base64"),
    );
    descifrador.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([
      descifrador.update(Buffer.from(cifrado, "base64")),
      descifrador.final(),
    ]).toString("utf8");
  }
}
export function crearServicioCifrado(
  clave = process.env.CIFRADO_CLAVE_PRINCIPAL ?? "",
) {
  return new ServicioCifrado(clave);
}
