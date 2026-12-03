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
      mensaje="Se solicitará detener el procesamiento y cancelar el trabajo de BigQuery. Algunos servicios, como Talend, podrían continuar brevemente y dejar archivos incompletos. La ejecución solo se considerará detenida cuando el backend lo confirme."
      confirmText={
        cancelando ? "Solicitando cancelación…" : "Cancelar ejecución"
      }
      cancelText="Continuar procesamiento"
      variant="danger"
      confirmDisabled={cancelando}
      cancelDisabled={cancelando}
      onConfirm={onConfirmar}
      onCancel={onCerrar}
    />
  );
}
