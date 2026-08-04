import { Button } from "@/compartido/componentes/ui/button";

interface Props {
  script: string;
  onCerrar: () => void;
  onCopiar: () => void;
}

export function DialogoScriptSql({ script, onCerrar, onCopiar }: Props) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="presentation"
      onMouseDown={(evento) => {
        if (evento.target === evento.currentTarget) onCerrar();
      }}
    >
      <dialog
        open
        aria-modal="true"
        aria-labelledby="titulo-script-sql"
        className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="titulo-script-sql"
              className="text-xl font-semibold text-ink-900"
            >
              Script SQL de exportación
            </h2>
            <p className="mt-2 text-sm text-ink-500">
              Puedes copiarlo y ejecutarlo directamente en BigQuery. Necesitas
              permisos para consultar BigQuery y escribir en el bucket de
              Storage configurado.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={onCerrar}>
            Cerrar
          </Button>
        </div>
        <pre className="mt-5 min-h-0 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
          <code>{script}</code>
        </pre>
        <div className="mt-4 flex justify-end">
          <Button type="button" onClick={onCopiar}>
            Copiar script
          </Button>
        </div>
      </dialog>
    </div>
  );
}
