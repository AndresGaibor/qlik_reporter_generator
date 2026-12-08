import { DialogoModal } from "@/compartido/componentes/ui/dialogo-modal";
import { useId } from "react";
import { PanelPreferenciasDescarga } from "./panel-preferencias-descarga";

export function ModalPreferenciasDescarga({
  abierto,
  onCerrar,
}: {
  abierto: boolean;
  onCerrar: () => void;
}) {
  const tituloId = useId();
  if (!abierto) return null;
  return (
    <DialogoModal
      abierto
      tituloId={tituloId}
      className="max-w-[560px]"
      onCerrar={onCerrar}
    >
      <h2 id={tituloId} className="text-xl font-semibold text-ink-900">
        Preferencias de descarga
      </h2>
      <p className="mt-1 text-sm text-ink-500">
        Se guardan en este navegador y no se sincronizan entre equipos.
      </p>
      <div className="mt-4">
        <PanelPreferenciasDescarga sinTitulo onCancelar={onCerrar} />
      </div>
    </DialogoModal>
  );
}
