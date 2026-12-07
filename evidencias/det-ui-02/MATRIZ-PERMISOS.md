# Matriz de permisos · DET-UI-02

| Perfil | Resumen | Historial | Información técnica | Gestionar acceso | Editar Qlik | Ejecutar |
| --- | --- | --- | --- | --- | --- | --- |
| Administrador | Sí | Sí | Sí | Sí | Sí | Sí |
| Administrador en modo usuario final | Sí | Sí | No | No | Solo consultar | Sí |
| Propietario operativo | Sí | Sí | No | Sí | Sí | Sí |
| Compartido operativo | Sí | Sí | No | No | Solo consultar | Sí |
| Sin acceso | 403 | — | — | — | — | — |

- El backend aplica autorización; la UI no es la única barrera.
- El modo usuario final reduce información, no concede permisos.
- La cookie de modo usuario final no permite escalar privilegios.
- No se creó un permiso nuevo.
