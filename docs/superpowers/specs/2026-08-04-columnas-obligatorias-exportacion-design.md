# Columnas obligatorias y orden de exportación

## Objetivo

Permitir que cada tabla publicada defina columnas obligatorias para todos sus reportes. La columna de fecha siempre será obligatoria y ocupará la primera posición del orden estable.

## Configuración

La configuración vive en Catálogo, dentro del formulario de publicación de cada tabla. El administrador elige el campo de fecha y una lista ordenada de columnas obligatorias adicionales.

Para `VENTAS_COMERCIAL_DIARIAS_D`, la configuración prevista es:

1. `Fecha`
2. `COD_UOP`
3. `Codigo_de_Barras`

## Reglas

- El campo de fecha se incluye automáticamente como primera columna obligatoria.
- Solo pueden configurarse columnas presentes en la tabla sincronizada.
- No se permiten duplicados.
- El creador de reportes selecciona y bloquea las columnas obligatorias.
- Limpiar columnas conserva las obligatorias.
- La API normaliza cualquier payload para añadir columnas obligatorias faltantes.
- La ejecución vuelve a validar la configuración actual del catálogo.
- El orden estable de filas usa las columnas obligatorias en el orden configurado.
- Cada CSV mantiene un máximo de 1.000.000 de filas.
