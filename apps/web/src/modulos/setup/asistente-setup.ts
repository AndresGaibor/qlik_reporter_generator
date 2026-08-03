import type { ConfiguracionInicialEntrada } from "@reportes/contratos/configuracion";

export type PasoSetup = 1 | 2 | 3;
export type ErroresSetup = Partial<
  Record<keyof ConfiguracionInicialEntrada, string>
>;

export const DATOS_SETUP_INICIALES: ConfiguracionInicialEntrada = {
  proyectoId: "",
  dataset: "",
  bucket: "",
  googleJson: "",
  smtpHost: "",
  smtpPuerto: 587,
  smtpTls: true,
  smtpUsuario: "",
  smtpContrasena: "",
  smtpRemitente: "",
  adminNombre: "",
  adminCorreo: "",
  adminContrasena: "",
};

const esCorreo = (valor: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

function validarGoogle(
  datos: ConfiguracionInicialEntrada,
  errores: ErroresSetup,
) {
  if (!datos.proyectoId.trim())
    errores.proyectoId = "Ingresa el ID del proyecto de Google Cloud.";
  if (!datos.dataset.trim())
    errores.dataset = "Ingresa el nombre del dataset de BigQuery.";
  else if (!/^[A-Za-z_][A-Za-z0-9_]{0,1023}$/.test(datos.dataset.trim()))
    errores.dataset =
      "Usa solo letras, números y guion bajo; debe iniciar con una letra o _.";
  if (!datos.bucket.trim())
    errores.bucket = "Ingresa el nombre del bucket privado.";
  else if (datos.bucket.trim().length < 3)
    errores.bucket = "El nombre del bucket debe tener al menos 3 caracteres.";

  if (!datos.googleJson.trim()) {
    errores.googleJson = "Pega el contenido completo del archivo JSON.";
    return;
  }
  try {
    const credencial = JSON.parse(datos.googleJson) as Record<string, unknown>;
    if (
      credencial.type !== "service_account" ||
      typeof credencial.project_id !== "string" ||
      typeof credencial.client_email !== "string" ||
      typeof credencial.private_key !== "string"
    )
      errores.googleJson =
        "El JSON debe corresponder a una cuenta de servicio e incluir project_id, client_email y private_key.";
  } catch {
    errores.googleJson = "El contenido no es un JSON válido.";
  }
}

function validarCorreo(
  datos: ConfiguracionInicialEntrada,
  errores: ErroresSetup,
) {
  if (!datos.smtpHost.trim())
    errores.smtpHost = "Ingresa el servidor SMTP, por ejemplo smtp.gmail.com.";
  if (
    !Number.isInteger(datos.smtpPuerto) ||
    datos.smtpPuerto < 1 ||
    datos.smtpPuerto > 65535
  )
    errores.smtpPuerto = "Usa un puerto entre 1 y 65535.";
  if (!datos.smtpUsuario.trim())
    errores.smtpUsuario = "Ingresa el usuario de la cuenta SMTP.";
  if (!datos.smtpContrasena)
    errores.smtpContrasena =
      "Ingresa la contraseña o clave de aplicación SMTP.";
  if (!datos.smtpRemitente.trim() || !esCorreo(datos.smtpRemitente.trim()))
    errores.smtpRemitente = "Ingresa un correo remitente válido.";
}

function validarAdministrador(
  datos: ConfiguracionInicialEntrada,
  errores: ErroresSetup,
) {
  if (!datos.adminNombre.trim())
    errores.adminNombre =
      "Ingresa el nombre de la primera persona administradora.";
  if (!datos.adminCorreo.trim() || !esCorreo(datos.adminCorreo.trim()))
    errores.adminCorreo = "Ingresa un correo de administrador válido.";
  if (datos.adminContrasena.length < 12)
    errores.adminContrasena = "Usa al menos 12 caracteres.";
}

export function validarPasoSetup(
  paso: PasoSetup,
  datos: ConfiguracionInicialEntrada,
): ErroresSetup {
  const errores: ErroresSetup = {};
  if (paso === 1) validarGoogle(datos, errores);
  if (paso === 2) validarCorreo(datos, errores);
  if (paso === 3) validarAdministrador(datos, errores);
  return errores;
}

export function obtenerResumenSeguro(datos: ConfiguracionInicialEntrada) {
  return {
    proyectoId: datos.proyectoId.trim(),
    dataset: datos.dataset.trim(),
    bucket: datos.bucket.trim(),
    credencialGoogleLista: datos.googleJson.trim().length > 0,
    smtpHost: datos.smtpHost.trim(),
    smtpPuerto: datos.smtpPuerto,
    smtpTls: datos.smtpTls,
    smtpUsuario: datos.smtpUsuario.trim(),
    smtpRemitente: datos.smtpRemitente.trim(),
    smtpContrasenaLista: datos.smtpContrasena.length > 0,
    adminNombre: datos.adminNombre.trim(),
    adminCorreo: datos.adminCorreo.trim(),
    adminContrasenaLista: datos.adminContrasena.length >= 12,
  };
}
