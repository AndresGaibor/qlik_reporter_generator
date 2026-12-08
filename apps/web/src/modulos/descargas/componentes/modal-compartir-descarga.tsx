import {
  type ContextoGestionAcceso,
  ModalGestionarAcceso,
} from "@/compartido/componentes/ui/modal-gestionar-acceso";
import type { ResumenDescargaEjecucion } from "@qlik/contratos/descargas";
import { useQueryClient } from "@tanstack/react-query";
import {
  guardarCompartidoDescarga,
  listarUsuariosCompartibles,
  obtenerCompartidoDescarga,
} from "../api";
import { formatearFechaISO } from "../presentacion-ejecucion";

interface Props {
  descarga: ResumenDescargaEjecucion;
  contexto: ContextoGestionAcceso;
  onCerrar: () => void;
  onGuardado: (aviso?: string) => void;
}

export function ModalCompartirDescarga({
  descarga,
  contexto,
  onCerrar,
  onGuardado,
}: Props) {
  const cliente = useQueryClient();
  const esPropietario =
    Boolean(descarga.creadoPorUsuarioId) &&
    descarga.creadoPorUsuarioId === contexto.usuarioId;
  return (
    <ModalGestionarAcceso
      abierto
      titulo="Compartir resultados"
      recurso={{
        tipo: "descarga",
        id: descarga.id,
        nombre: descarga.reporteNombre,
        detalle: `Ejecución del ${formatearFechaISO(descarga.creadoEn)}`,
        propietarioId: descarga.creadoPorUsuarioId,
        propietarioNombre: esPropietario ? "Tú" : null,
        propietarioCorreo: descarga.propietarioCorreo,
      }}
      contexto={contexto}
      queryKeyPermisos={[
        "permisos-descarga",
        contexto.organizacionId,
        contexto.tenantId,
        contexto.usuarioId,
        contexto.modoUsuarioFinal,
        descarga.id,
      ]}
      queryKeyUsuarios={[
        "usuarios-compartibles-descargas",
        contexto.organizacionId,
        contexto.tenantId,
        contexto.usuarioId,
        contexto.modoUsuarioFinal,
      ]}
      consultarPermisos={() => obtenerCompartidoDescarga(descarga.id)}
      consultarUsuarios={listarUsuariosCompartibles}
      guardarPermisos={(entrada) =>
        guardarCompartidoDescarga(descarga.id, entrada)
      }
      invalidarConsultas={async () => {
        await Promise.all([
          cliente.invalidateQueries({
            queryKey: ["descargas", contexto.tenantId, contexto.usuarioId],
          }),
          cliente.invalidateQueries({
            queryKey: [
              "descargas",
              "administracion",
              contexto.tenantId,
              contexto.usuarioId,
            ],
          }),
          cliente.invalidateQueries({ queryKey: ["permisos-descarga"] }),
          cliente.invalidateQueries({ queryKey: ["explorador-gcs"] }),
          cliente.invalidateQueries({ queryKey: ["carpeta-usuario-gcs"] }),
          cliente.invalidateQueries({ queryKey: ["carpetas-usuarios-gcs"] }),
        ]);
      }}
      onCerrar={onCerrar}
      onGuardado={onGuardado}
    />
  );
}
