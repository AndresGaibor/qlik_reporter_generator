# SPACE-03 · POC y habilitación

## Estado

**Bloqueada.** No hay tenant Qlik de pruebas ni credenciales autorizadas en este
entorno. Las operaciones nuevas permanecen deshabilitadas:

```dotenv
ESPACIOS_CREACION_HABILITADA=false
ESPACIOS_MOVIMIENTO_HABILITADO=false
```

## Para habilitar en un tenant de pruebas

1. Configurar las variables anteriores en el entorno aislado.
2. Verificar `GET /api/reportes/capacidades`.
3. Ejecutar la matriz de SPACE-02/SPACE-03 con un Dataflow de prueba.
4. Confirmar identidad personal con PAT/OAuth/cuenta de servicio.
5. Confirmar el estado de operaciones pendientes desde dos sesiones.
6. No usar Dataflows productivos ni exponer tokens.

La habilitación no se considera aprobada por fixtures. Mientras no exista POC,
las operaciones deben permanecer deshabilitadas.
