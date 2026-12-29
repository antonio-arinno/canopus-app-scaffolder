# Canopus App Scaffolder

Agente de workspace para generar un starter multiempresa con compañía, usuarios,
roles, autenticación y suscripciones SaaS con Stripe (`billing`). Incluye un **bundle visual autocontenido** y un renderer
determinista de plantillas. Copilot Chat completa la aplicación; el renderer por
sí solo no implementa backend, autenticación ni controladores HTTP.

## Archivos

- `.github/agents/app-scaffolder.agent.md`: agente seleccionable en VS Code.
- `BASE_APLICACION_REUTILIZABLE.md`: especificación de arquitectura, esquema, seguridad, frontend, pruebas y criterios de salida.
- [templates/README.md](templates/README.md): contrato de integración del kit visual.
- [templates/application/](templates/application/): POM, configuración Angular/CI,
  tema, layouts público/privado, pantallas de identidad y servicios locales
  de estado/validación de formularios; fuentes/iconos y licencias.
- [templates/resources.json](templates/resources.json): procedencia y SHA-256 de
  los recursos Apache-2.0 incluidos, sin descargas durante generación.
- [scripts/scaffold.mjs](scripts/scaffold.mjs): check/render sin dependencias npm.
- [scripts/scaffold.test.mjs](scripts/scaffold.test.mjs): pruebas de autocontención,
  parametrización, escaping y no sobrescritura.

## Generar sin tener Canopus abierto

1. Clona/copia **sólo este scaffolder** y ábrelo en VS Code. No se necesita Canopus.
2. Clona o abre aparte el repositorio vacío que recibirá la aplicación.
3. Usa **File > Add Folder to Workspace...** y añade el repositorio destino. El workspace debe incluir el scaffolder y la carpeta de destino.
4. Con Node.js disponible, ejecuta `node scripts\scaffold.mjs check` desde este
   scaffolder. No necesita instalar paquetes, acceder a Canopus ni conexión web.
5. Selecciona `app-scaffolder` en Copilot Chat y especifica destino, nombre,
   artefacto Maven, paquete Java y unicidad username/email. Los overrides de marca
   son opcionales. Si el agente no aparece, revisa `.github/agents` y recarga.
6. El agente ejecuta el renderer y completa el backend/frontend, sin copiar código
   de negocio. Revisa resultados antes de confirmar cambios en Git.

Ejemplo:

> Genera Atlas en la carpeta raíz `atlas-app` de este workspace, artefacto `atlas`,
> paquete Java `com.example.atlas`, username/email únicos globalmente. Usa las
> plantillas locales de este scaffolder y su look & feel, con `backend/` y
> `frontend/`. Conserva `.git`, comprueba destino vacío y usa placeholders para
> secretos. No consultes Canopus. Ejecuta pruebas, builds y comprobación visual.

El agente no debe escribir en este repositorio, alterar Git ni pedir secretos reales por chat. Configura credenciales localmente después de generar el proyecto.

### Renderer opcional para inspeccionar las plantillas

Desde el scaffolder, con destino vacío confirmado:

```powershell
node scripts\scaffold.mjs render --target 'C:\workspace\atlas-app' --name Atlas --artifact atlas --package com.example.atlas
```

Permite `--mark A --footer 'Equipo Atlas' --primary '#1d4ed8' --secondary '#2563eb'`.
El nombre se escapa en HTML/XML/TypeScript, y paquete/artefacto/colores se validan.
Se preserva una carpeta `.git` existente; cualquier otro archivo (incluso oculto)
o symlink hace fallar la operación antes de escribir. No se resuelven secretos.
**No ejecutes después un segundo render sobre el mismo destino**: el agente debe
continuar sobre los archivos que creó esa ejecución, sin sobrescribir otros.

La salida organiza todos los módulos Maven bajo `backend/`; nada de Java ni un
POM reactor en la raíz. `frontend/` contiene recursos propios y configuración.
La raíz conserva README, configuración de entorno y CI transversal.

El frontend se organiza por funcionalidades: `core/` para infraestructura,
`layout/public/` y `layout/private/` para composiciones seleccionadas por rutas,
`shared/` para elementos realmente reutilizados y
`features/auth`, `features/profile`, `features/users`, `features/billing` para
pantallas y datos.
Cada componente tiene su carpeta; cada feature, sus servicios y rutas lazy.
El renderer coloca el kit en esta estructura y el agente completa las pantallas
y servicios siguiendo [el contrato de integración](templates/README.md).

Las siguientes generaciones mantienen fichas compactas con etiquetas discretas
y valores destacados, botones píldora y **Volver a la opción de origen** con
fallback seguro. El kit incluye estilos, retorno configurable y acciones
integradas; el agente conserva filtros/paginación y conecta los casos de uso.
La baja de usuarios es **deshabilitación**, nunca eliminación física: mantiene
identidad/referencias y bloquea login y JWT previos. El backend lo completa el
agente y debe verificarlo por HTTP; el renderer por sí solo no implementa esa baja.
La gestión de acceso incluye los niveles **Usuario/Administrador**: el alta
administrativa permite seleccionar (Usuario por defecto), el registro público
mantiene el primer administrador y el cambio posterior requiere confirmación,
auditoría y protección del último administrador. El agente implementa y valida
el backend; el kit entrega modelos, selector, ficha, listado y diálogo.

El agente está escrito en español. El layout público incluye cabecera pastel
con degradado y menú Bienvenido para iniciar sesión/registrarse; el privado
mantiene el degradado intenso, la navegación y el menú de cuenta. Los tonos se derivan de
la marca seleccionada, sin necesitar Canopus abierto.

## Validar el scaffolder sin Canopus ni otra aplicación

Prerrequisito del check/renderer: Node.js 20.19+ compatible. No hay paquetes npm
que instalar para esas dos operaciones.

```powershell
node scripts\scaffold.mjs check
node --test scripts\scaffold.test.mjs
```

Para compilar y probar el kit Angular con una fixture aislada:

```powershell
node scripts\validate-ui.mjs
```

Esta prueba crea sólo `.validation/ui/` dentro del scaffolder, materializa el
bundle y añade una entrada de prueba **sin API**, instala sus propias dependencias
y ejecuta tests/build. No lee Canopus ni Deneb ni sus `node_modules`. El primer
install necesita registro npm; no significa que se necesite el repositorio de
referencia. El check/renderer y los recursos locales funcionan sin red.
`--serve` deja la fixture disponible para inspección en `http://localhost:4307`;
Ctrl+C la detiene. El script rechaza una fixture previa para no sobrescribirla;
elimina sólo `.validation/ui/` al terminar salvo en modo serve.

La fixture importa todas las pantallas de forma anticipada para validarlas juntas.
Puede superar el aviso de 700 kB del bundle inicial (aproximadamente 795 kB en la
validación realizada), sin superar el límite de error de 1 MB. Las aplicaciones
completas deben usar rutas lazy por feature; no aumentar budgets para ocultarlo.

Versiones del bundle probado: Angular 21.2.25, CLI/build 21.2.26, Material/CDK
21.2.14, TypeScript 5.9.3, RxJS 7.8.2. Node: `^20.19.0 || ^22.12.0 || ^24.0.0`.
Son una combinación validada, no una promesa de soporte indefinido; verificar
[compatibilidad](https://angular.dev/reference/versions) y
[soporte](https://angular.dev/reference/releases) antes de cada generación.

### Validar una aplicación completada por el agente

Desde su raíz (no desde este scaffolder):

```powershell
Set-Location backend
.\mvnw.cmd -B -ntp clean verify
Set-Location ..\frontend
npm ci
npm test
npm run build
```

En Linux/macOS usar `./mvnw` dentro de `backend/`. La CI incluida usa esas mismas
carpetas. Validar registro/login/permisos/tenant/contraseña con HTTP real y
migraciones Flyway; H2 no sustituye una base MySQL desechable.

Arrancar backend con entorno configurado localmente, frontend con `npm start`,
y comprobar en navegador:

- Anónimo: raíz lleva a login; login y registro muestran tarjeta y marca propias.
- Sesión: toolbar gradiente, menú de cuenta, perfil; Usuarios sólo para admin.
- Usuarios: tabla/paginador, alta/detalle, loading/error/empty y deshabilitación
  autorizada sin borrado físico, con confirmación y bloqueo de JWT previos.
- Roles: alta administrativa USER por defecto y selección opcional ADMIN,
  visualización del nivel, cambio confirmado, auditoría y protección concurrente
  del último administrador.
- Fichas: etiquetas discretas/valores destacados, botones píldora, acciones
  integradas y retorno al origen con filtros/página o fallback en acceso directo.
- Perfil: campos y cambio de contraseña sin métricas de dominios excluidos.
- Escritorio/móvil (p. ej. 1440 y 390 px): lateral 240 px o superpuesto, tarjetas
  y formularios sin desbordamiento, foco/teclado y cierre del menú móvil.
- Roboto, iconos y favicon se cargan localmente; ninguna solicitud a Google
  Fonts/CDN o al servidor de Canopus. Nombre, monograma y pie no contienen marca
  de referencia. Comparar contra tokens/medidas documentados en el kit.
- No hay tokens `@@...@@`, paquetes provisionales ni módulos de negocio.
  Interpolaciones Angular y placeholders de secretos son intencionales.

### Revisión final de diagnósticos de VS Code

Esperar a que Java/TypeScript termine de importar la aplicación y revisar
**Problems** filtrado a su carpeta, además de ejecutar tests y builds:

- Eliminar imports sin usar que hayan quedado al generar o editar código. Son
  referencias del archivo, no pruebas de que una dependencia Maven/npm sobre.
  Revisar de nuevo los diagnósticos y validar los cambios con las herramientas
  existentes; no instalar un linter nuevo sólo para esta limpieza.
- Separar errores de código/configuración, avisos de código sin usar y avisos
  de soporte de versiones. Estos últimos requieren documentar la decisión de
  versión/soporte, no suprimir el aviso ni hacer un upgrade sin autorización.
- Si aparecen rutas de un proyecto retirado del workspace, usar
  **Developer: Reload Window**; si persisten, **Java: Clean Java Language Server
  Workspace**. No modificar el proyecto retirado para limpiar diagnósticos
  residuales.
- Informar de los diagnósticos pendientes y, si no se pudo acceder al editor,
  indicar que esta comprobación no se ejecutó. Un build correcto puede coexistir
  con imports sin usar y no sustituye esta revisión.

Las pruebas de la fixture validan sólo el kit de UI. No certifican seguridad,
persistencia ni comportamiento de una aplicación aún no generada.