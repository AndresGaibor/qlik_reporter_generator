import { Button } from "@/compartido/componentes/ui/button";
import { Icon } from "@/compartido/componentes/ui/icon";
import { Tooltip } from "@/compartido/componentes/ui/tooltip";
import { construirUrlVerAutomatizacionQlik } from "@/compartido/utiles/qlik-urls";

export function EnlaceAutomatizacionQlik({
  host,
  automatizacionId,
}: {
  host: string;
  automatizacionId: string;
}) {
  return (
    <Tooltip contenido="Abre el historial de ejecuciones del worker en Qlik Automate.">
      <Button variant="outline" size="sm" asChild>
        <a
          href={construirUrlVerAutomatizacionQlik(
            host,
            automatizacionId,
            "history",
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="ext" size="sm" /> Ver worker en Qlik
        </a>
      </Button>
    </Tooltip>
  );
}
