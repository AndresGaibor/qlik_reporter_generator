import {
  type ContextoGestionAcceso,
  ModalGestionarAcceso,
} from "@/compartido/componentes/ui/modal-gestionar-acceso";
import type { ResumenReporte } from "@qlik/contratos";
import { useQueryClient } from "@tanstack/react-query";
import {
  guardarCompartidoReporte,
  listarUsuariosCompartiblesReporte,
  obtenerCompartidoReporte,
} from "../api";

interface Props {
  reporte: ResumenReporte;
  contexto: ContextoGestionAcceso;
  onCerrar: () => void;
  onGuardado: (aviso?: string) => void;
}

export function ModalCompartirReporte({
  reporte,
  contexto,
  onCerrar,
  onGuardado,
}: Props) {
  const cliente = useQueryClient();
  return (
    <ModalGestionarAcceso
      abierto
      titulo="Compartir reporte"
      recurso={{
        tipo: "reporte",
        id: reporte.id,
        nombre: reporte.nombre,
        detalle: reporte.espacioNombre
          ? `Espacio: ${reporte.espacioNombre}`
          : undefined,
        propietarioId: reporte.propietarioIdQlik ?? null,
        propietarioNombre:
          reporte.creadoPorNombre ?? (reporte.esPropietario ? "Tú" : null),
      }}
      contexto={contexto}
      queryKeyPermisos={[
        "permisos-reporte",
        contexto.organizacionId,
        contexto.tenantId,
        contexto.usuarioId,
        contexto.modoUsuarioFinal,
        reporte.id,
      ]}
      queryKeyUsuarios={[
        "usuarios-compartibles-reportes",
        contexto.organizacionId,
        contexto.tenantId,
        contexto.usuarioId,
        contexto.modoUsuarioFinal,
      ]}
      consultarPermisos={() => obtenerCompartidoReporte(reporte.id)}
      consultarUsuarios={listarUsuariosCompartiblesReporte}
      guardarPermisos={(entrada) =>
        guardarCompartidoReporte(reporte.id, entrada)
      }
      invalidarConsultas={async () => {
        await Promise.all([
          cliente.invalidateQueries({
            queryKey: ["reportes", contexto.tenantId],
          }),
          cliente.invalidateQueries({
            queryKey: ["reporte", contexto.tenantId, reporte.id],
          }),
          cliente.invalidateQueries({ queryKey: ["permisos-reporte"] }),
        ]);
      }}
      onCerrar={onCerrar}
      onGuardado={onGuardado}
    />
  );
}
