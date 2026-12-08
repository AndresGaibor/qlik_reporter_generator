import { Button } from "@/compartido/componentes/ui/button";
import { Card } from "@/compartido/componentes/ui/card";
import { MarcaQlikReport } from "@/compartido/componentes/ui/marca-qlik-report";
import { obtenerEntornoCierre } from "@/modulos/autenticacion/api";
import { urlQlikCloud } from "@/modulos/autenticacion/url-entorno";
import { CheckCircle2, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";

interface EntornoCierre {
  host: string;
  nombre: string | null;
  organizacionNombre: string;
}

export function PaginaSesionCerrada() {
  const [entorno, setEntorno] = useState<EntornoCierre | null>(null);
  const [resolviendo, setResolviendo] = useState(true);

  useEffect(() => {
    let activo = true;
    obtenerEntornoCierre()
      .then(({ tenant }) => {
        if (activo) setEntorno(tenant);
      })
      .catch(() => {
        if (activo) setEntorno(null);
      })
      .finally(() => {
        if (activo) setResolviendo(false);
      });
    return () => {
      activo = false;
    };
  }, []);

  const enlaceQlik = entorno ? urlQlikCloud(entorno.host) : null;

  return (
    <div className="ambient flex min-h-screen items-center justify-center bg-app px-4 py-8">
      <Card className="w-full max-w-[27rem] border-line-200 bg-surface shadow-panel">
        <div className="px-7 py-7">
          <div className="flex justify-center">
            <MarcaQlikReport tam="lg" />
          </div>
          <div className="mt-6 flex justify-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>
          <h1 className="mt-3 text-center text-xl font-semibold text-ink-900">
            Sesión cerrada
          </h1>
          <p className="mt-1 text-center text-base text-ink-600">
            Has salido de Qlik Report
          </p>
          {!resolviendo && entorno && (
            <p className="mt-1 text-center text-sm text-ink-500">
              {entorno.organizacionNombre}
              {entorno.nombre &&
              !/^https?:\/\//i.test(entorno.nombre) &&
              !/\.qlikcloud\.com\/?$/i.test(entorno.nombre)
                ? ` — ${entorno.nombre}`
                : ""}
            </p>
          )}

          <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">
              Tu sesión de Qlik Cloud podría seguir abierta.
            </p>
            <p className="mt-1">
              Si utilizas una computadora compartida, cierra también esa sesión.
            </p>
            {enlaceQlik && (
              <p className="mt-2">
                En Qlik Cloud, abre el menú de tu perfil y selecciona Cerrar
                sesión.
              </p>
            )}
          </div>

          <div className="mt-5 space-y-2">
            <Button asChild className="h-11 w-full font-medium">
              <a href="/login">Iniciar sesión</a>
            </Button>
            {enlaceQlik && (
              <Button
                asChild
                variant="outline"
                className="h-11 w-full font-medium"
              >
                <a href={enlaceQlik} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  Abrir Qlik Cloud
                </a>
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
