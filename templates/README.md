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
- Layouts públicos y privados independientes, seleccionados por rutas; menú de
  cuenta, pie parametrizable y navegación de Perfil/Usuarios. Bajo 960 px el
  lateral privado pasa a modo superpuesto.
- Shell público: cabecera pastel con degradado, marca en mayúsculas y botón
  Bienvenido/icono de cuenta a la derecha, con menú Iniciar sesión/Registrarse.
  Layout privado: degradado intenso y menú de cuenta/perfil/logout. Los colores
  claros se derivan de la paleta parametrizada, no de valores externos.
- Login/registro, lista paginada, alta de usuario y perfil/detalle/cambio
  de contraseña usan componentes presentacionales con inputs/outputs tipados.
- Fichas compactas con `.detail-summary`: etiquetas muted de `.75rem`, valores
  de `.875rem` y peso 700, dos columnas en escritorio y una en móvil, con
  ajuste de valores largos. No mostrar secciones vacías ni métricas ficticias.
  El detalle muestra nivel Usuario/Administrador y conserva los roles reales;
  el perfil muestra su nivel y conserva cambio de contraseña.
- `AccessLevelDialogComponent` ofrece confirmación presentacional para el cambio
  de nivel. `IdentityFormComponent.allowAccessLevel` habilita el selector sólo
  en el alta administrativa; el default es USER. El componente no llama API ni
  autoriza; el contenedor define permisos y persiste el cambio.
- Botones de texto/rellenos/elevados/outlined con radio `999px`, sin alterar
  iconos, FAB, menús o paginador. `.card-actions` integra las acciones en la ficha.
- `UserCardComponent.returnUrl` acepta una ruta interna o `UrlTree`, y
  `returnLabel` su texto; ambos los decide el contenedor. El slot `[card-actions]`
  permite integrar la acción de deshabilitar y su estado/error.
- Los formularios reciben `pending`/`error` del controlador generado, emiten
  solicitudes y nunca realizan HTTP ni deciden permisos del servidor.
- `core/ui/` incluye `FormStateService`, `FormValidationService` y
  `RequestStateService`. Sus fábricas crean estados de Signals independientes
  por formulario/operación; no compartir una instancia mutable entre pantallas.
  Los controladores poseen ese estado y lo pasan a los componentes mediante
  inputs (`pending`, `error`, `fieldErrors`, `loading`).
- `FormValidationService` centraliza los mensajes de validación touched/dirty y
  permite mostrar errores de campo del servidor junto a los controles. Los
  componentes presentacionales conservan la validación local y nunca hacen HTTP.
- `FormState` emite un único Snackbar Material al completar o fallar el envío:
  éxito 3,5 segundos; error 5 segundos, centrado abajo y con acción Cerrar. Los
  errores por campo permanecen junto al campo. No duplicar el Snackbar en el
  interceptor ni en el componente presentacional.
- El interceptor gestiona la sesión únicamente ante 401 en una petición
  protegida. El 401 de login/registro se entrega al flujo local. El 403 no borra
  sesión: el controlador muestra “No tienes permisos…” una vez; en listados se
  conserva el mensaje en el estado de petición. Registrar `MatSnackBarModule`
  en los providers del bootstrap.

`frontend/src/app/core/config/brand.ts` centraliza nombre, monograma, pie y colores.
El generador también aplica nombre a título/favicon y paquete/artefacto al POM.
`--mark`, `--footer`, `--primary` y `--secondary` permiten overrides opcionales.
Sin overrides: monograma inicial del nombre, pie con nombre y paleta observada.

## Integración obligatoria por el agente

### Organización del frontend

- `core/auth/`, `core/http/`, `core/notifications/` y `core/config/` contienen
  infraestructura global; nunca un servicio API que agrupe todos los dominios.
- `layout/public/` y `layout/private/` contienen layouts separados y sus recursos.
- `shared/ui/`, `shared/models/`, `shared/validators/` y `shared/i18n/` contienen
  únicamente contratos/componentes/utilidades reutilizados entre features.
- `features/auth/ui/auth-card/` y `features/users/ui/users-card/` contienen
  presentacionales específicos de esas funcionalidades.
- Al completar la aplicación, crear `features/auth/login/`, `auth/register/`,
  `profile/detail/`, `users/list/`, `users/detail/` y `users/form/`, con TypeScript
  y HTML colocados juntos, y SCSS sólo cuando existan estilos propios.
- Colocar `UserService` y sus contratos en `features/users/data/` y
  `ProfileService` en `features/profile/data/`. La sesión global pertenece a
  `core/auth/`; el modelo de usuario compartido no debe importar una feature.
- Cada feature define sus rutas standalone en `*.routes.ts`, cargadas con
  `loadChildren` desde las rutas raíz y `loadComponent` para pantallas.
  Proteger entradas y navegación entre hijos con guards; no repetir `user/user`.

El bundle ya respeta esta distribución. No crear carpetas vacías ni controladores
con mocks para simular una aplicación completa.

Los imports internos usan `@app/*`, `@core/*`, `@shared/*`, `@features/*` y
`@layout/*`, definidos en `tsconfig.json` mediante `paths` relativos al propio
archivo, sin `baseUrl`. App/spec heredan los aliases. HTML/SCSS de componentes
siguen siendo relativos; los paquetes externos mantienen sus nombres.
El check resuelve los aliases y rechaza destinos de import inexistentes.

1. Completar el reactor bajo `backend/` con los seis módulos funcionales
   (incluido `billing`, que el kit no implementa); no
   ejecutar Maven mientras sólo exista el POM plantilla.
2. Completar bootstrap, rutas y controladores; validar el manifiesto Angular
   incluido y generar su lockfile. Azure Blue ya precede a `src/styles.scss`
   y `public/` ya está registrado como assets; no eliminar esas entradas.
3. Mantener la raíz Angular como `RouterOutlet`; asignar `PublicLayoutComponent`
   a `/auth/**` y `PrivateLayoutComponent` a `/profile/**`, `/users/**` y
   `/billing`. Añadir al lateral el enlace **Suscripción** sólo para ADMIN.
   Proveer `LAYOUT_SESSION` mediante `useExisting` para nombre, permisos y logout,
   sin duplicar la lógica de autenticación;
   conectar cada output del kit con los casos de uso HTTP y mapear DTOs a sus
   view models. Nunca introducir `companyId` en requests de administración.
4. Usar los componentes del kit en **todas** las pantallas de identidad, no sólo
   importar el CSS. En cada contenedor, crear estados aislados con
   `FormStateService.createState()` para cada formulario y
   `RequestStateService.createState()` para cada operación de carga; perfil y
   cambio de contraseña deben poder avanzar en paralelo sin compartir pending,
   errores ni respuestas. Pasar señales mediante inputs y conectar outputs a
   HTTP. Centralizar mensajes locales/servidor con `FormValidationService`,
   mantener errores por campo, carga/error/empty y un Snackbar por resultado.
   El interceptor no muestra Snackbar para errores que maneja el contenedor.
   Las tablas emiten paginación server-side y descartan respuestas obsoletas.
5. Mantener guard en la ruta destino, nunca mezclar `redirectTo` y `canActivate`.
   Definir `rootDir: "./src"` en ambos tsconfig derivados (app y spec).
6. Generar las pruebas funcionales y visuales que exige la especificación.

### Retorno y baja de usuarios

En cada detalle/alta/edición, pasar al kit el origen interno validado y una
etiqueta **Volver a <opción de origen>**. Conservar query params de página/filtros.
Validar rutas permitidas y permisos en el contenedor; nunca aceptar URLs externas.
Con acceso directo o sin origen válido usar `/users` para administración, y el
inicio privado para perfil. No depender sólo de `history.back()`.

Ejemplo de composición del detalle (el agente completa el caso de uso real):

```html
<app-user-card [user]="user()" [returnUrl]="returnUrl" returnLabel="Volver a usuarios">
  <button card-actions mat-flat-button color="warn" type="button"
      [disabled]="deactivationState.pending()" (click)="deactivate()">
    {{ deactivationState.pending() ? 'Deshabilitando…' : 'Deshabilitar usuario' }}
  </button>
</app-user-card>
```

La baja persiste `users.enabled=false`, no elimina la fila ni roles/referencias.
El backend generado debe impedir login y uso de JWT anteriores, filtrar consultas
activas, mantener unicidad de identidad y exigir ADMIN del tenant sin autobaja.
Confirmar pérdida de acceso y conservación de datos; mostrar errors/pending y
volver al origen sólo tras éxito. No añadir reactivación ni auditoría sin petición.
El renderer no contiene backend Java: este comportamiento lo implementa el agente
según la especificación y lo valida con pruebas HTTP/persistencia.

### Niveles de acceso

El modelo compartido define sólo `USER` y `ADMIN`, sus etiquetas y sus
descripciones. `IdentityFormComponent` emite `accessLevel` sólo cuando se crea
una cuenta y el contenedor habilita `[allowAccessLevel]="true"` para el alta
administrativa. El registro público y el perfil no muestran selector. La ficha
de detalle muestra el nivel y el slot `[card-actions]` permite integrar la
acción de cambio, disponible sólo para ADMIN editando otra cuenta. El contenedor
abre `AccessLevelDialogComponent`; cancelar no hace una petición y confirmar
envía `accessLevel` más `expectedAccessLevel` del último DTO. No mostrar aviso de
autocambio.

El backend, no el renderer, es responsable de garantizar los dos niveles
`ROLE_USER`/`ROLE_ADMIN`, el default USER al crear, el primer ADMIN de registro,
la autorización por tenant, el control expected-level, la prohibición de
autocambio, el último ADMIN activo bajo concurrencia y la auditoría atómica.
Roles vigentes se vuelven a leer de BD en cada petición. La UI sincroniza el
perfil ante inicio de sesión y 403; no cierra sesión ni reintenta la petición
fallida. Los detalles de endpoint, migración y pruebas son obligatorios en
[la especificación](../BASE_APLICACION_REUTILIZABLE.md).

El renderer no genera una aplicación completa por sí solo. Su salida es el punto
de partida determinista del agente; no incluye credenciales, endpoints ficticios,
usuarios de prueba persistidos ni una falsa implementación de autenticación.
