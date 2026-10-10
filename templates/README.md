# Plantillas autocontenidas

Este bundle contiene la estructura `backend/` + `frontend/`, un kit visual Angular
de identidad y recursos locales. No es una copia del backend ni de los dominios
de Canopus. El agente completa los casos de uso y conecta el kit con los contratos
descritos en la especificación.

`node scripts/scaffold.mjs check` comprueba el bundle sin generar ni descargar nada.
`node scripts/scaffold.mjs render --target <carpeta-vacia> --name Atlas --artifact atlas --package com.example.atlas`
materializa las plantillas. No sobrescribe archivos ni altera `.git`.

Los archivos bajo `application/` se copian al destino (incluida la CI raíz); sólo el sufijo `.tpl`
se elimina. Los marcadores `@@...@@` tienen contextos explícitos (JSON, HTML/XML
o color hexadecimal) y se sustituyen mediante el renderer, no con reemplazos
globales de nombres o paquetes.

## Kit visual

- Roboto e iconos Material **locales**, con licencias dentro de `public/assets/`.
- Tema Azure Blue de Angular Material; gradiente `#1d4ed8` / `#2563eb`,
  fondo `#f8fbff` / `#f3f6fb`, texto slate y bordes `#e2e8f0`.
- Cabecera de 64 px, monograma de 34 px, navegación lateral de 240 px,
  tarjetas de 16 px, secciones de 14 px y entradas de navegación de 12 px.
- Shell público/privado, menú de cuenta, pie parametrizable y navegación
  de Perfil/Usuarios. Bajo 960 px el lateral pasa a modo superpuesto.
- Login/registro, lista paginada, alta de usuario y perfil/detalle/cambio
  de contraseña usan componentes presentacionales con inputs/outputs tipados.
- Los formularios reciben `pending`/`error` del controlador generado, emiten
  solicitudes y nunca realizan HTTP ni deciden permisos del servidor.

`frontend/src/app/core/ui/brand.ts` centraliza nombre, monograma, pie y colores.
El generador también aplica nombre a título/favicon y paquete/artefacto al POM.
`--mark`, `--footer`, `--primary` y `--secondary` permiten overrides opcionales.
Sin overrides: monograma inicial del nombre, pie con nombre y paleta observada.

## Integración obligatoria por el agente

1. Completar el reactor bajo `backend/` con los cinco módulos funcionales; no
   ejecutar Maven mientras sólo exista el POM plantilla.
2. Completar bootstrap, rutas y controladores; validar el manifiesto Angular
   incluido y generar su lockfile. Azure Blue ya precede a `src/styles.scss`
   y `public/` ya está registrado como assets; no eliminar esas entradas.
3. Conectar `AppShellComponent` con autenticación read-only, logout y permisos;
   conectar cada output del kit con los casos de uso HTTP y mapear DTOs a sus
   view models. Nunca introducir `companyId` en requests de administración.
4. Usar los componentes del kit en **todas** las pantallas de identidad, no sólo
   importar el CSS. Mantener validación por campo, loading/error/empty y snackbars
   con un único emisor. Las tablas emiten paginación server-side.
5. Mantener guard en la ruta destino, nunca mezclar `redirectTo` y `canActivate`.
   Definir `rootDir: "./src"` en ambos tsconfig derivados (app y spec).
6. Generar las pruebas funcionales y visuales que exige la especificación.

El renderer no genera una aplicación completa por sí solo. Su salida es el punto
de partida determinista del agente; no incluye credenciales, endpoints ficticios,
usuarios de prueba persistidos ni una falsa implementación de autenticación.
