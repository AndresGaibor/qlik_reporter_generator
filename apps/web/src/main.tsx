import "@/index.css";
import { Proveedores, clienteConsultas } from "@/app/proveedores";
import { clienteApi } from "@/compartido/api/cliente";
import { NotificacionesProvider } from "@/compartido/componentes/feedback/notificaciones";
import { RouterProvider } from "@tanstack/react-router";
import React from "react";
import ReactDOM from "react-dom/client";
import { router } from "./app/router";

clienteApi.onUnauthorized = () => {
  clienteConsultas.clear();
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
