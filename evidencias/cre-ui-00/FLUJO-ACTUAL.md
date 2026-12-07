# Flujo actual de creación

```text
/reportes
  └─ Crear reporte
       └─ Modal «Crear reporte»
            1. Carga GET /api/reportes/plantillas
            2. Muestra entorno activo (sin selector de espacio)
            3. Selecciona plantilla (GET ya cargado)
            4. Nombre: «Copia de <plantilla>» o entrada manual
            5. POST /api/reportes/desde-plantilla
            6. Clona en Qlik y abre editor en ventana nueva
            7. Éxito: toast + invalidación del listado
```

## Pasos reales

1. **Entrada:** botón Crear reporte en el listado. No hay una ruta de creación separada.
2. **Contexto:** entorno activo de la sesión; el tenant no se elige dentro del modal.
3. **Consulta:** plantillas configuradas para el tenant, filtradas por disponibilidad en Qlik.
4. **Selección:** selector buscable; si hay una sola, se autoselecciona y sugiere nombre.
5. **Nombre:** obligatorio, 1–255 caracteres; contador y validación.
6. **Envío:** el botón queda deshabilitado hasta que la selección y el nombre sean válidos.
7. **Creación:** clonación con el nombre indicado y el espacio/descripción de la plantilla.
8. **Resultado:** abre el editor; si la ventana no está disponible, el modal muestra el éxito y un enlace manual.

## No existe

- selector de espacio dentro del modal;
- descripción del reporte;
- campos, filtros o parámetros configurables;
- estimación/preflight;
- confirmación adicional;
- detección de duplicados;
- edición posterior desde esta aplicación (se abre Qlik);
- reintento automático ante error ambiguo (solo actualización del listado).
