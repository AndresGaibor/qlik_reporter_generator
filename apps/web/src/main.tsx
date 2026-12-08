import "@/index.css";
import { Proveedores, clienteConsultas } from "@/app/proveedores";
import { clienteApi } from "@/compartido/api/cliente";
import { NotificacionesProvider } from "@/compartido/componentes/feedback/notificaciones";
import {
  correspondeCierreLocal,
  emitirCierreSesion,
  limpiarAlmacenamientoPrivado,
} from "@/modulos/autenticacion/cierre-sesion";
import { RouterProvider } from "@tanstack/react-router";
import React from "react";
import ReactDOM from "react-dom/client";
import { router } from "./app/router";

const RUTAS_PUBLICAS: Record<string, true> = {
  "/login": true,
  "/sesion-cerrada": true,
};

clienteApi.onUnauthorized = (codigo) => {
  if (!correspondeCierreLocal(codigo)) return;
  clienteConsultas.clear();
  limpiarAlmacenamientoPrivado();
  emitirCierreSesion("caducada");
  const enLogin = window.location.pathname === "/login";
  router.navigate({
    to: "/login",
    search: enLogin
      ? { motivo: "sesion" }
      : {
          motivo: "sesion",
          retorno: `${window.location.pathname}${window.location.search}${window.location.hash}`,
        },
    replace: true,
  });
};

window.addEventListener("pageshow", (evento) => {
  if (!evento.persisted) return;
  if (!RUTAS_PUBLICAS[window.location.pathname]) window.location.reload();
});

const raiz = document.getElementById("root");
if (!raiz) throw new Error("No se encontró el elemento #root");

ReactDOM.createRoot(raiz).render(
  <React.StrictMode>
    <Proveedores>
      <NotificacionesProvider>
        <RouterProvider router={router} />
      </NotificacionesProvider>
    </Proveedores>
  </React.StrictMode>,
);
