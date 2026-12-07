import { ConfirmDialog } from "@/compartido/componentes/ui/confirm-dialog";

export function DialogoCancelarEjecucion({
  abierto,
  cancelando,
  onCerrar,
  onConfirmar,
}: {
  abierto: boolean;
  cancelando: boolean;
  onCerrar: () => void;
  onConfirmar: () => void;
}) {
  return (
    <ConfirmDialog
      open={abierto}
      titulo="¿Cancelar esta ejecución?"
      mensaje="El reporte podría generar archivos incompletos mientras se detiene el procesamiento. La ejecución se mostrará como cancelada cuando se confirme su detención. Algunos servicios podrían continuar unos minutos después de detenerse el procesamiento."
      confirmText={
        cancelando ? "Solicitando cancelación…" : "Cancelar ejecución"
      }
      cancelText="Continuar ejecución"
      variant="danger"
      confirmDisabled={cancelando}
      cancelDisabled={cancelando}
      onConfirm={onConfirmar}
      onCancel={onCerrar}
    />
  );
}
