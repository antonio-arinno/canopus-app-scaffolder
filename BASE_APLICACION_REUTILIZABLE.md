# Base de aplicación reutilizable

Fecha de revisión: 2026-11-07. Estado: especificación y bundle local del scaffolder; no es una aplicación generada.

## Propósito y alcance

Generar aplicaciones independientes con compañía, usuarios, roles, autenticación
y suscripción SaaS por compañía. Es un starter de aplicación, no un framework
propio ni una copia completa de Canopus.

El núcleo base obligatorio es `organization/company`, `organization/user`,
`security` y `billing`. "Sin lógica de negocio" excluye catálogo, proyectos e
imputaciones. La base sí tiene reglas de identidad (pertenencia a compañía,
permisos, unicidad, registro y cambio de contraseña) y de suscripción (planes,
límite de usuarios y cobro).

La especificación separa características observadas en Canopus de requisitos y advertencias para la plantilla. No afirma que Canopus ya satisfaga todas las mejoras propuestas.

Canopus se usó como referencia visual de sólo lectura al preparar este bundle.
Las futuras generaciones **no necesitan Canopus abierto ni disponible**: usar
[templates/README.md](templates/README.md), sus plantillas y recursos locales.
No consultar rutas externas, copiar componentes de negocio ni depender de otro
repositorio para completar el diseño.

## Estructura obligatoria de salida

```text
<aplicacion>/
  backend/
    pom.xml
    mvnw, mvnw.cmd, .mvn/
    shared/, organization/, security/, billing/, web-adapters/, main/
  frontend/
    package.json, package-lock.json, angular.json
    src/, public/
  .github/workflows/ci.yml
  .env.example
  README.md
```

El reactor Maven y todos sus módulos están bajo `backend/`, nunca en la raíz.
Angular y sus recursos están bajo `frontend/`. Scripts, CI y README deben ejecutar
Maven desde `backend/` y npm desde `frontend/`; las rutas de recursos de cada build
no deben depender del directorio de trabajo de la sesión.

## Stack y arquitectura

| Área | Base observada | Criterio para aplicaciones generadas |
|---|---|---|
| Backend | Spring Boot 3.5.16, Java 21, Maven | Usar una versión Spring Boot 3 y Java compatibles. Antes de generar, verificar soporte vigente en fuentes oficiales si hay acceso; informar versiones exactas y pedir confirmación si la elección implica cambiar el baseline solicitado. |
| Arquitectura | Monolito modular por capacidades, inspirado en DDD | Separar dominio, aplicación, contratos, persistencia y API. Describirlo como arquitectura modular pragmática, no DDD estricto por defecto. |
| Persistencia | Spring Data JPA, MySQL y Flyway | Migraciones propias; Hibernate valida, Flyway define el esquema. |
| Frontend | Canopus: Angular 19, TypeScript 5.6, RxJS 7.8, Angular Material | Bundle de validación: Angular 21.2.25, CLI/build 21.2.26, Material/CDK 21.2.14, TypeScript 5.9.3, RxJS 7.8.2. Standalone, Signals y RxJS. Verificar soporte antes de generar; confirmar cualquier cambio de major solicitado por el usuario. Angular 19 ya no tiene soporte. |
| Tests | H2, MockMvc, tests backend y build Angular | H2 no demuestra equivalencia con MySQL; validar migraciones con una base desechable MySQL cuando sea posible. |
| CI | GitHub Actions, Java 21, Node.js 22 | Tests backend y build frontend repetibles mediante Maven Wrapper, `npm ci` y lockfile. |

## Módulos mínimos

- `organization`: compañía, usuario y rol; contratos, casos de uso y persistencia.
  Como `Company` mapea la suscripción y el alta de usuarios aplica el límite,
  contiene además `PlanType`, `SubscriptionStatus` (`<base>.billing.domain`) y
  `PlanLimitExceededException` (`<base>.billing.error`).
- `billing`: casos de uso de suscripción, puerto `BillingGateway` y su adaptador
  `stripe-java`. Es el único módulo que depende del SDK de Stripe.
- `security`: Spring Security, JWT, filtros, PasswordEncoder e identidad actuales.
- `web-adapters`: registro, controladores HTTP (incluido `BillingController`) y
  mappers puros.
- `shared`: errores y contratos técnicos reutilizados; no alberga entidades ni lógica de negocio.
- `main`: aplicación ejecutable, perfiles, configuración, Flyway y composición.

Grafo permitido: `security -> organization`; `billing -> organization + shared`;
`web-adapters -> organization + billing + security + shared`; `main` ensambla.
`organization` nunca depende de `billing`. Mantenerlo acíclico. No crear módulos vacíos ni módulos de producto/proyecto/imputación sin una necesidad real.

## Esquema inicial limpio

Cada aplicación nueva empieza con exactamente una migración `V1__init_core.sql`. Esa V1 puede crear **sólo** estas tablas:

1. `companies`: clave primaria, datos básicos de la compañía y, desde la propia
   V1, las columnas de suscripción:

   | Columna | Definición |
   |---|---|
   | `billing_customer_id` | `VARCHAR(255) NULL UNIQUE` |
   | `billing_subscription_id` | `VARCHAR(255) NULL UNIQUE` |
   | `plan_type` | `VARCHAR(50) NOT NULL DEFAULT 'FREE'` |
   | `subscription_status` | `VARCHAR(50) NOT NULL DEFAULT 'ACTIVE'` |
   | `max_users` | `INT NOT NULL DEFAULT 3` |
   | `current_period_end` | `TIMESTAMP NULL` |
   | `billing_checkout_plan` | `VARCHAR(50) NULL` |
   | `billing_checkout_request_id` | `VARCHAR(36) NULL` |
   | `billing_checkout_session_id` | `VARCHAR(255) NULL` |

2. `users`: clave primaria, credenciales hasheadas, identidad, `enabled BOOLEAN NOT NULL DEFAULT TRUE` y clave foránea obligatoria a `companies`.
3. `roles`: clave primaria y nombre de rol con unicidad.
4. `users_roles`: relación usuario-rol con claves foráneas, clave primaria/única compuesta y restricciones adecuadas.

Incluir índices y constraints de unicidad que correspondan a la política de identidad elegida. Los roles iniciales pueden insertarse en V1; los inserts no deben crear más tablas. No incluir otras tablas, importar migraciones de Canopus (`V1`..`V6`) ni crear y luego borrar tablas de negocio; la suscripción no se añade con `ALTER TABLE` posteriores. La única V2 inicial es la auditoría de niveles descrita más abajo, propia de la aplicación generada. Tras desplegar V1, no reescribirla: añadir V2, V3, etc.

Usar Flyway como dueño del esquema y `spring.jpa.hibernate.ddl-auto=validate`. No habilitar `baseline-on-migrate` por defecto para una base nueva.

## Identidad y seguridad

### Requisitos

- Registro público y transaccional de compañía y primer administrador. Un único
  método `@Transactional` de la capa de aplicación crea ambos; el controlador no
  debe encadenar dos guardados con transacciones propias, porque la compañía
  quedaría confirmada sin administrador si el usuario falla (p. ej. email ya
  registrado). No capturar la excepción dentro de la transacción ni envolver los
  errores esperados en un `500`: email, username o compañía duplicados revierten
  todo y responden `409 Conflict`, también si los detecta una restricción única.
- Login JWT y autorización stateless con Spring Security.
- Roles iniciales `ROLE_USER` y `ROLE_ADMIN`; la creación y deshabilitación administrativa de usuarios requiere rol admin.
- Perfil propio y cambio de contraseña que verifica la contraseña actual; BCrypt mediante PasswordEncoder.
- Resolver usuario/compañía desde la autenticación del servidor; nunca confiar en `companyId` enviado por el cliente.
- Filtrar queries y resolver cada referencia por ID dentro del tenant autenticado.
- Responder `401` si falta autenticación válida y `403` si un principal autenticado carece del rol requerido.
- Guardar el secreto JWT fuera del código, estable entre instancias/reinicios y con entropía suficiente. No registrar passwords, tokens ni claves.
- Probar aislamiento usando dos compañías y peticiones HTTP reales, no sólo mocks de controladores.

### Criterio de autorización para nuevas capacidades

- Usar `SecurityFilterChain` para declarar rutas públicas, exigir autenticación
  por defecto y aplicar restricciones HTTP globales y estables. No convertirla
  en una matriz anticipada de roles para módulos de negocio que todavía no
  existen.
- Aplicar permisos ligados a operaciones en el límite adecuado de la aplicación.
  La seguridad de método, por ejemplo `@PreAuthorize`, es apropiada cuando
  protege directamente un caso de uso; elegir una ubicación clara para cada
  política y no duplicar la misma comprobación en varias capas.
- Comprobar el acceso a recursos y el aislamiento de tenant en el servidor,
  dentro de los casos de uso y las consultas. Derivar la identidad y compañía
  del contexto autenticado, nunca de datos de tenant confiados al cliente.
- Evaluar los permisos a partir de los casos de uso reales de cada aplicación;
  no asumir que los roles iniciales `USER` y `ADMIN` cubren todas las
  capacidades futuras. No añadir roles o permisos de negocio al starter sin
  requisitos explícitos y confirmados.

### Baja lógica de usuarios obligatoria

- La baja establece `enabled=false`; nunca ejecuta un borrado físico del usuario.
  Conservar ID, identidad, compañía, contraseña, roles y referencias de negocio.
  Las futuras facturas, pedidos, albaranes y fichajes conservarán su autoría.
  Prohibir cascadas que borren esos registros al dar de baja una cuenta.
- Listado y detalle administrativos habituales consultan sólo cuentas activas
  del tenant autenticado. Las búsquedas de unicidad incluyen las deshabilitadas:
  no liberar su username/email ni reutilizar su identidad.
- Login y filtro Bearer consultan el estado vigente en el servidor. Una cuenta
  deshabilitada no puede iniciar sesión ni usar un JWT emitido antes de su baja.
  Un JWT con firma y caducidad válidas no basta si el usuario está deshabilitado.
- Sólo ADMIN del mismo tenant puede dar de baja; impedir la autodeshabilitación.
  Si se utiliza `DELETE /api/users/{id}`, documentar y probar su semántica lógica:
  respuesta de éxito únicamente tras persistir la deshabilitación.
- En el detalle usar **Deshabilitar usuario**, confirmando que perderá acceso
  pero se conservarán sus datos. Bloquear dobles envíos, mostrar pending/error,
  permitir reintento y volver al listado sólo tras éxito del servidor.
- No generar reactivación ni historial de cambios de estado sin petición expresa.

### Niveles de acceso y auditoría obligatorios

- Hay exactamente dos niveles de acceso: `USER` y `ADMIN`, representados por los
  roles existentes `ROLE_USER` y `ROLE_ADMIN`. No crear roles configurables ni
  una jerarquía paralela de permisos. Toda respuesta de usuario incluye
  `accessLevel` (`USER` o `ADMIN`), además de los roles efectivos.
- El registro público crea compañía y primer administrador; no ofrece selector
  ni acepta que el cliente determine su nivel. Sólo la creación administrativa
  (`POST /api/users`) admite `accessLevel`, opcional y con default `USER`.
  Requiere `ADMIN` del mismo tenant. El perfil propio nunca permite cambiarlo.
- Sólo un administrador del mismo tenant puede cambiar el nivel de otra cuenta
  activa mediante `PUT /api/users/{id}/access-level`, con `accessLevel` y
  `expectedAccessLevel`. El nivel esperado es control de concurrencia optimista:
  si no coincide con el nivel actual y la petición no es ya un no-op, devolver
  `409 Conflict` sin modificar ni auditar. Un no-op no genera auditoría.
- Prohibir cualquier cambio de nivel sobre la propia cuenta. Impedir tanto el
  cambio como la deshabilitación lógica del último administrador activo de la
  compañía. Estas reglas se aplican en backend; guardas y botones sólo mejoran UX.
- Hacer atómica y serializable respecto de la compañía la creación de un ADMIN,
  los cambios de nivel y la deshabilitación. Dentro de una transacción, adquirir
  primero un bloqueo pesimista de la fila `companies` afectada y después leer
  estado/contar administradores activos; todos los caminos que alteran el
  conjunto de administradores deben usar el mismo bloqueo. Con MySQL, no iniciar
  una lectura consistente antes de adquirirlo; volver a consultar el estado
  vigente después del bloqueo. No confiar sólo en un `COUNT` sin serializar las
  escrituras concurrentes.
- Añadir una migración Flyway nueva (V2 o posterior), sin reescribir V1, para
  auditar las asignaciones/cambios administrativos de nivel. Guardar actor,
  usuario objetivo, compañía, nivel previo (nullable al asignar al crear),
  nivel nuevo y fecha/hora UTC. El cambio/alta y su evento se confirman o revierten
  juntos. Registrar altas administrativas, pero no la asignación automática del
  primer ADMIN durante el registro público. No crear evento para no-op ni ofrecer
  pantalla de auditoría sin petición expresa. No borrar físicamente cuentas ni
  eventos; configurar las FK como restrictivas y preservar atribución.
- Las autoridades del servidor se leen de la BD en cada petición autenticada:
  roles incluidos en un JWT no son fuente autoritativa después de emitirlo.
  La respuesta de identidad/perfil refleja el nivel vigente. La UI sincroniza
  esa identidad al iniciar una sesión y después de un `403`; si el usuario ha
  perdido permiso, actualiza navegación/permisos sin cerrar sesión ni repetir
  automáticamente la petición fallida. No convertir un `403` en `401`.

### Decisiones que el usuario debe confirmar o que el agente debe explicitar

- Unicidad global o por compañía para username/email; el login debe ser consistente con las restricciones de BD.
- Canopus asigna username como password inicial: **no copiar ese comportamiento**. Elegir contraseña segura o flujo de invitación/activación sin entregar secretos por chat.
- Caducidad y almacenamiento del token, logout y política de sesión. No afirmar que hay refresh token, recuperación, MFA o revocación si no se construyen.
- Parametrizar CORS y URL del API; no heredar IPs/orígenes de Canopus.
- Desactivar CSRF sólo con una estrategia explícita Bearer; reevaluar si se autentica mediante cookies.

## Suscripciones y facturación obligatorias (`billing`)

### Dominio y persistencia

- `PlanType`: `FREE` (3 usuarios), `PRO` (15), `ENTERPRISE` (100).
- `SubscriptionStatus`: `ACTIVE`, `TRIALING`, `PAST_DUE`, `CANCELED`.
- `Company` usa nombres agnósticos al proveedor (`billing_*`); ni el dominio ni
  el esquema contienen tipos o nombres de Stripe.
- El registro público crea la compañía en `FREE`, `ACTIVE`, `max_users=3`. El
  cliente no puede enviar ni modificar plan, estado, límite o identificadores.

### Límite de usuarios

- Todo alta de empleado comprueba, en el caso de uso de `organization`, que el
  estado sea `ACTIVE` o `TRIALING` y que las cuentas activas (`enabled=true`) de
  la compañía sean menos que `max_users`. Si no, lanzar
  `PlanLimitExceededException` -> `409 Conflict` con un mensaje que invite a
  mejorar el plan.
- Las cuentas deshabilitadas no ocupan plaza: la baja lógica la libera, aunque
  su username/email siguen reservados.
- Validación concurrente: en una transacción `READ_COMMITTED`, adquirir el mismo
  bloqueo pesimista de la fila `companies` que usan los cambios de ADMIN y contar
  después. Dos altas simultáneas con una sola plaza crean un único usuario.

### Integración con Stripe

- `com.stripe:stripe-java` con versión fijada y compatible, sólo en el módulo
  `billing`. `StripeBillingService` depende del puerto `BillingGateway`.
- Checkout en modo `subscription`: crea o reutiliza el Customer, envía en
  `metadata` `companyId`, `targetPlan` y `checkoutRequestId`, y usa una reserva
  confirmada en transacción independiente más clave de idempotencia para no
  duplicar cobros ante dobles clics o reintentos. Una compañía con suscripción
  cambia de plan o cancela desde el Billing Portal, no con otro Checkout.
- El webhook verifica la firma con `Webhook.constructEvent` sobre el cuerpo
  crudo. Sólo después, si `getObject()` viene vacío, usa `deserializeUnsafe()`
  comprobando el tipo (`Session` o `Subscription`).
- Procesa `checkout.session.completed` y
  `customer.subscription.updated|deleted|paused|resumed`; es idempotente, tolera
  duplicados y desorden consultando la suscripción vigente en Stripe, e ignora
  suscripciones antiguas. Al completar el checkout guarda los identificadores y
  limpia los tres campos `billing_checkout_*`.
- El plan se deriva del price ID real de la suscripción. Los límites de pago sólo
  se amplían en `ACTIVE`/`TRIALING`. `canceled` o `incomplete_expired` degradan a
  `FREE`/`ACTIVE`/3 sin borrar ni deshabilitar usuarios.
- Los errores del proveedor tienen status explícito en el handler y no exponen
  secretos ni detalles internos.

### API

| Endpoint | Acceso | Contrato |
|---|---|---|
| `GET /api/billing/status` | autenticado | `planType`, `subscriptionStatus`, `maxUsers`, `currentUsersCount` (activos), `currentPeriodEnd` |
| `POST /api/billing/checkout` | `ROLE_ADMIN` | recibe `planType` (`PRO`/`ENTERPRISE`), devuelve `{ "url": "..." }` |
| `POST /api/billing/portal` | `ROLE_ADMIN` | devuelve `{ "url": "..." }` |
| `POST /api/billing/webhook` | público (`permitAll`, sin JWT) | cuerpo crudo y cabecera `Stripe-Signature` |

La compañía se resuelve siempre desde el principal autenticado. Sólo el webhook
es público y su autenticación es la firma.

### Frontend `features/billing`

Usar la versión Angular del bundle (Angular 21) con standalone, `inject()` y
Signals; no degradar a Angular 19.

- `data/billing.service.ts` (`getStatus`, `createCheckoutSession`,
  `createPortalSession`), pantalla propia y `billing.routes.ts` lazy bajo
  `/billing` en el layout privado.
- Resumen con plan, estado, uso de usuarios (`currentUsersCount / maxUsers`) y
  renovación; tres `mat-card` responsivas: Free 0 €/mes (3 usuarios), Pro
  29 €/mes (15) y Enterprise 99 €/mes (100). Los importes mostrados son
  informativos y deben coincidir con los precios configurados en Stripe.
- Enlace **Suscripción** en el lateral, pantalla y acciones sólo para
  `ROLE_ADMIN`: **Plan actual** deshabilitado, **Mejorar plan** (Checkout) y
  **Gestionar suscripción y facturas** (portal) si hay plan de pago. Redirigir con
  `window.location.href`.
- `RequestStateService` para el estado, `FormStateService` para acciones y
  Snackbar; bloquear dobles envíos. Informar el retorno
  `/billing?billing=success|cancelled` sin dar el pago por confirmado hasta que
  el backend refleje el webhook.

### Variables de Stripe

Siempre externalizadas, nunca hardcodeadas. Conservan estos nombres sin prefijo
de aplicación y llevan placeholders documentados en `.env.example` y
`application.properties`:

```properties
stripe.api.key=${STRIPE_API_KEY:sk_test_placeholder}
stripe.webhook.secret=${STRIPE_WEBHOOK_SECRET:whsec_placeholder}
stripe.price.pro=${STRIPE_PRICE_PRO:price_pro_placeholder}
stripe.price.enterprise=${STRIPE_PRICE_ENTERPRISE:price_enterprise_placeholder}
app.frontend.url=${<PREFIX>_FRONTEND_URL:http://localhost:4200}
```

- Los placeholders permiten arrancar sin Stripe, pero nunca operar: rechazar
  checkout, portal y webhook con valores vacíos o placeholder. En particular,
  no verificar firmas con `whsec_placeholder`, que es público.
- Los perfiles `prod` declaran estas variables y `<PREFIX>_FRONTEND_URL` sin
  default para fallar al arrancar si faltan.
- Los price IDs empiezan por `price_` (no `prod_`) y son distintos entre sí.

## Contratos y errores

- Requests/responses con DTOs, nunca entidad JPA como contrato de entrada/salida.
- Validación Jakarta Bean Validation y reglas de aplicación; relaciones resueltas en el tenant.
- Mappers puros: no consultar DB ni calcular métricas por registro.
- Respuesta de error consistente, por ejemplo `timestamp`, `status`, `error`, `message`, `fieldErrors`.
- Handler para validación, 404, conflictos de unicidad/integridad y errores esperados; sin stack traces, SQL o secretos en respuestas.
- Configurar por separado los errores del filtro de seguridad, que no necesariamente pasan por MVC.
- Mantener contratos y status HTTP explícitos y probados.

## Frontend

### Look & feel local obligatorio

Materializar primero [templates/application/](templates/application/) con
[scripts/scaffold.mjs](scripts/scaffold.mjs). El agente completa la aplicación
sobre estos archivos de su propia ejecución; no los sustituye por un diseño
genérico ni ejecuta `ng new` sobre ellos.

- Usar Azure Blue de Angular Material antes del SCSS global. Roboto e iconos
  Material se incluyen localmente, con licencias Apache-2.0; no cargar Google
  Fonts/CDN ni el favicon de Canopus. Las URLs de procedencia del manifiesto son
  sólo atribución, no dependencias de generación o runtime.
- Conservar gradiente azul `#1d4ed8` / `#2563eb`, fondo `#f8fbff` / `#f3f6fb`,
  texto slate, bordes `#e2e8f0`, tarjetas redondeadas y sombras suaves salvo que
  el usuario indique otra paleta.
- Cabecera de 64 px, monograma de 34 px, lateral de 240 px, tarjeta de 16 px,
  sección de 14 px, navegación activa de 12 px y menú de cuenta con perfil/logout.
  En móvil, lateral superpuesto; formularios/detalles pasan a una columna.
- Cabecera pública azul pastel con degradado derivado de la paleta y texto azul;
  marca en mayúsculas. Arriba a la derecha, botón **Bienvenido** con icono
  `account_circle`, que abre menú Material **Iniciar sesión** / **Registrarse**.
  Cabecera pública sin borde inferior ni franja `::after`: sólo sombra difusa
  `0 8px 24px` con el color secundario al 18%, conservando el fondo pastel.
  La transición adicional del privado no se aplica al público.
  Login/registro tienen un único botón de envío redondeado;
  el cambio de pantalla se realiza desde Bienvenido.
  En el listado de usuarios, toda la fila abre el detalle, cambia de color al
  pasar el ratón y tiene foco visible y acceso por Enter/Espacio. Sin columna
  de acciones ni baja desde el listado; la deshabilitación confirmada vive en detalle.
  No mostrar dos enlaces de autenticación en la cabecera. Mantener menú
  accesible por teclado y visible sin desbordamiento en móvil.
- Cabecera privada con degradado intenso primario/secundario y menú de cuenta.
  Fondo con degradado suave; tonos pastel derivados mediante `color-mix`
  conservan overrides de marca. No copiar la pantalla vacía del ejemplo.
- Parametrizar marca, monograma, pie, título, favicon, artefacto Maven y package
  Java. No conservar `Canopus`, inicial `C`, nombres personales ni copy corporativo.
- Integrar `PublicLayoutComponent`, `PrivateLayoutComponent`,
  `AuthCardComponent`, `UsersCardComponent`,
  `AccessLevelDialogComponent`, `UserCardComponent`, `IdentityFormComponent` y
  `PasswordFormComponent` en las
  pantallas reales. Sus inputs/outputs no dependen de DTOs ni servicios externos;
  los controladores generados conectan la API, permisos y estados mediante mappers.
- En el alta administrativa, habilitar en `IdentityFormComponent` el selector
  `USER`/`ADMIN`, con `USER` por defecto y sus descripciones; no habilitarlo en
  registro público, perfil o edición de identidad. Mostrar el nivel legible en
  listado y ficha. El detalle de otra cuenta permite cambiarlo con confirmación,
  usa `expectedAccessLevel` recibido del servidor y no muestra un mensaje de
  autocambio; deshabilita/omite la acción para la propia cuenta. Cancelar no
  envía petición. Mostrar el nivel propio junto a los roles en el perfil.
- Mantener navegación de identidad y suscripción exclusivamente. No recuperar
  métricas, menús, modelos o dependencias de negocio por reproducir el aspecto
  visual.
- Validar `rootDir: "./src"` en tsconfig app/spec y comprobar navegación real:
  un redirect nunca lleva `canActivate`; proteger la ruta destino.
- Servir también los textos de paginación en español mediante `MatPaginatorIntl`.
  Mantener contraste/foco, etiquetas accesibles, teclado y reduced motion.

### Organización por funcionalidades

- `core/auth/`: sesión, contratos de autenticación y guards; `core/http/`:
  interceptores y mapeo técnico de errores; `core/notifications/`: Snackbar;
  `core/config/`: marca y configuración global. Sin pantallas de dominio.
- `layout/public/` y `layout/private/`: layouts independientes, cada uno con
  cabecera, composición, `<router-outlet>` y pie. La raíz Angular conserva sólo
  el outlet principal. Reutilizar únicamente contratos/piezas compartidos y
  enlazar `LAYOUT_SESSION` con la sesión real.
- `shared/ui/`, `shared/models/`, `shared/validators/` y `shared/i18n/`: sólo
  componentes, contratos y utilidades reutilizados entre funcionalidades.
- `features/auth/`: `login/`, `register/`, `ui/auth-card/` y `auth.routes.ts`.
- `features/profile/`: `data/profile.service.ts`, `detail/` y `profile.routes.ts`.
- `features/users/`: `data/user.service.ts`, contratos propios en `data/`,
  `list/`, `detail/`, `form/`, `ui/users-card/` y `users.routes.ts`.
- `features/billing/`: `data/billing.service.ts`, pantalla y `billing.routes.ts`.
- Cada pantalla/componente tiene su carpeta con TypeScript, HTML externo y SCSS
  si necesita estilos propios. Colocar pruebas junto al código probado.
- Las rutas raíz cargan rutas por feature mediante `loadChildren`; cada pantalla
  sigue siendo standalone y lazy con `loadComponent`. Proteger también la
  navegación entre hijos, sin combinar guards con redirects.
- Servicios HTTP por funcionalidad, sin `ApiService` monolítico ni dependencias
  de `core`/`shared` hacia `features`. No repetir niveles como `user/user` ni
  crear carpetas vacías. Conservar URLs públicas y contratos al reorganizar.
- Imports internos y rutas lazy con aliases `@app`, `@core`, `@shared`,
  `@features` y `@layout`, definidos como `paths` en tsconfig raíz y heredados
  por app/spec, sin necesitar `baseUrl`. Mantener recursos HTML/SCSS relativos
  y paquetes externos sin cambios. Validar aliases también en tests y renderer.

### Comportamiento y estado

- Formularios reactivos con validación, mensajes por campo y prevención de envíos repetidos.
- Signals privados/read-only para loading/submitting/error/result; RxJS para HTTP; inyección funcional y `track` estable.
- `core/ui/` incluye `FormStateService`, `FormValidationService` y
  `RequestStateService`. Los dos servicios de estado ofrecen `createState()`:
  cada contenedor crea una instancia local por formulario/operación y expone
  Signals de sólo lectura. No mantener copias paralelas de `pending`, errores y
  loading en los mismos contenedores.
- Los contenedores poseen el estado y lo pasan por inputs a
  `AuthCardComponent`, `UserCardComponent`, `IdentityFormComponent`,
  `PasswordFormComponent` y `UsersCardComponent`. Componentes presentacionales
  no hacen HTTP ni emiten notificaciones. `FormValidationService` centraliza
  mensajes de validación touched/dirty y los mensajes de campo del servidor.
- `FormState` emite una notificación Material de éxito/error por resultado:
  éxito 3500 ms, error 5000 ms, posición inferior centrada, acción Cerrar y
  clases `app-snackbar-success` / `app-snackbar-error`. El error general también
  queda visible en el formulario y los errores de campo junto a cada control;
  no mostrar dos Snackbars por una misma respuesta.
- Los flujos login, registro, alta de usuario, edición de perfil y cambio de
  contraseña usan instancias FormState independientes; el perfil puede guardar
  identidad y cambiar contraseña a la vez sin interferencia. Listados, lecturas
  de perfil/detalle usan RequestState, con identificadores de solicitud para
  ignorar respuestas obsoletas y evitar que una carga antigua apague la actual.
- El interceptor no muestra Snackbar de API. Sólo gestiona 401 de una petición
  protegida (limpia sesión y redirige); excluye 401 de login/registro. Cada
  controlador muestra el error de su flujo. Un 403 conserva la sesión y muestra
  falta de permisos; errores de red/servidor usan mensajes seguros.
- Interceptores funcionales para token y errores, registrados en una única cadena y en orden intencional; errores conservan la propagación RxJS.
- Login/registro muestran feedback desde su estado local, sin que el interceptor borre sesión ni redirija ante credenciales inválidas. Sólo un 401 de una petición protegida invalida la sesión. Un 403 nunca cierra una sesión válida.
- Estados loading/error/empty, navegación por features, guards como UX y diseño adaptable; autorización backend sigue siendo obligatoria.
- Evitar estado mutable global compartido entre formularios y peticiones. Crear una lane de RequestState por operación y descartar respuestas obsoletas, especialmente en paginación; formularios distintos pueden enviar en paralelo.
- Pantallas: login, registro, lista paginada de usuarios, alta/detalle, perfil, cambio de contraseña y suscripción.

### Fichas y acciones

- Consultas de detalle con etiquetas discretas (`--app-muted`, `.75rem`) y
  valores destacados (`.875rem`, peso 700), mediante `dl/dt/dd` agrupados en
  `.detail-summary`. Dos columnas en escritorio y una en móvil; emails y otros
  valores largos deben partirse sin desbordar.
- Mantener fichas compactas, con acciones dentro de la tarjeta. Mostrar sólo
  información disponible; no generar paneles vacíos, métricas ficticias ni
  información de dominios excluidos. Conservar roles reales en el panel Acceso
  y el formulario de contraseña en el perfil.
- Botones de texto, rellenos, elevados y outlined con forma píldora
  (`border-radius: 999px`). No deformar botones de icono, FAB, menús ni paginador.
  Acciones destructivas conservan color de advertencia y confirmación.
- Cada pantalla secundaria de detalle/alta/edición debe tener **Volver a
  <opción de origen>** dentro de la ficha. El contenedor proporciona destino
  interno y etiqueta; `UserCardComponent` admite `returnUrl` (string/UrlTree)
  y `returnLabel`, además de acciones proyectadas con `[card-actions]`.
- Conservar ruta y query params de origen (página/filtros) al abrir una ficha.
  Validar el origen contra rutas internas permitidas y los permisos actuales;
  no aceptar URLs externas ni ejecutar `history.back()` como único mecanismo.
  En acceso directo, recarga sin origen o destino no autorizado, usar el
  fallback de la feature (usuarios: `/users`). El perfil abierto desde el menú
  vuelve al origen interno permitido o al inicio privado de la aplicación.

## Paginación y rendimiento

- Contrato `PageResponse`: `content`, `totalElements`, `totalPages`, `size`, `number`; límites server-side y orden estable.
- Lista Material Paginator.
- No incluir contadores `countProducts`, `countProjects`, `time` ni tecnologías asignadas por herencia de Canopus.
- Seleccionar datos necesarios y evitar N+1. No paginar colecciones con fetch join si provoca paginación en memoria.
- No crear reporting ni consultas de dominios excluidos.

## Configuración y entrega

- Perfiles `dev`, `test`, `prod`; nunca activar `dev` como perfil productivo predeterminado.
- DB URL/user/password y JWT secret desde entorno/secret store. Entregar `.env.example` sólo con placeholders; no pedir ni escribir valores reales.
- CI backend + frontend. Health público sin detalles; métricas privadas; logs sin información sensible.
- `show-sql` desactivado en prod. Flyway con permisos de migración separados de la cuenta runtime cuando la infraestructura lo permita.
- Documentar TLS, backup y despliegue como tareas operativas, no declarar que el código los configura automáticamente.
- README con prerrequisitos, build, tests, arranque, endpoints, configuración y forma segura de provisionar el primer administrador.

## Pruebas y gates

1. `clean verify` del reactor y build Angular con lockfile.
2. Registro, login correcto/incorrecto, acceso anónimo, token inválido y autorización USER/ADMIN mediante MockMvc.
3. Health público; endpoints de métricas sólo ADMIN.
4. Aislamiento entre dos compañías, unicidad, rollback del registro y cambio de
   contraseña. El rollback se prueba por HTTP y persistencia real: registrar una
   compañía nueva con email (y con username) ya existente responde `409` y no
   deja la compañía en BD; reintentar después con datos libres funciona. La
   prueba no puede ser `@Transactional`, porque ocultaría el commit parcial.
5. DTOs, errores, paginación y límites; sin métricas de producto/proyecto.
6. Arranque y migraciones en DB desechable, preferiblemente MySQL además de H2.
7. Búsqueda final de tokens `{{...}}`, paquetes/nombres provisionales, `canopus`,
   dominios excluidos (`project`, `product`, `technology`, `imputation` y sus
   equivalentes en español) y credenciales Stripe (`sk_`, `rk_`, `pk_`,
   `whsec_`, `price_`, `prod_`); explicar coincidencias intencionales. Ningún
   valor real: sólo se admiten los placeholders documentados, los literales de
   prefijo usados para validar y valores ficticios evidentes en tests.
8. Informar checks ejecutados y resultados reales; marcar lo que no se pudo validar.
9. `backend/` y `frontend/` existen; no hay reactor o módulos Java en la raíz.
10. Validar bootstrap y navegación en navegador, no sólo build: login/registro
    público, sesión/perfil privado, permisos del menú, tabla y formulario de alta.
    Comprobar anchos de escritorio y móvil, lateral, campos, estados y recursos
    locales de fuentes/iconos sin peticiones a Google Fonts ni Canopus.
11. Antes de generar, ejecutar `node scripts/scaffold.mjs check`; para cambios
    del bundle ejecutar sus pruebas de renderer y su fixture Angular documentadas
    en README. Estas pruebas del kit no sustituyen pruebas de API/tenant ni MySQL.
12. Tras finalizar la importación Java/TypeScript, revisar los diagnósticos de
    VS Code de la aplicación generada. Eliminar imports sin usar introducidos por
    la generación o las modificaciones; no confundirlos con dependencias Maven/npm
    innecesarias. Volver a revisar y ejecutar la validación existente más pequeña
    que cubra los cambios de código. Un build correcto no demuestra ausencia de
    avisos del editor; no añadir herramientas sólo para limpiar imports.
13. Clasificar los diagnósticos restantes: errores de código/configuración,
    avisos de código sin usar, avisos de soporte de versiones y diagnósticos
    residuales de carpetas retiradas del workspace. Recargar la ventana o limpiar
    el workspace del servidor Java cuando sean residuales, sin modificar otros
    proyectos. Documentar los pendientes y la revisión no disponible; no ocultar
    avisos de soporte ni actualizar versiones sin la confirmación correspondiente.
14. Baja lógica mediante HTTP: usuario sigue en BD con `enabled=false`, roles
    y referencias intactos; desaparece de consultas activas, no puede login ni
    usar JWT previo, no libera identidad y respeta tenant/ADMIN/autobaja.
15. Fichas en escritorio/móvil: etiquetas/valores, botones píldora, acciones
    integradas, retorno al origen con página/filtros y fallback en URL directa;
    sin paneles vacíos ni desbordamientos. Probar cancelación, pending y error
    de deshabilitación; estas pruebas no se sustituyen por las de la fixture UI.
16. Niveles mediante HTTP y base de datos: el registro crea siempre al primer
    ADMIN sin selector; alta administrativa por defecto crea USER y puede crear
    ADMIN; permisos por tenant; autocambio y cambio de último ADMIN rechazados;
    deshabilitar al último ADMIN rechazado; cambios concurrentes no dejan una
    compañía sin ADMIN; expected-level obsoleto devuelve conflicto; cambio y
    auditoría son atómicos y los no-op no auditan. Verificar actualización de
    roles con un JWT previo y reconciliación de sesión tras 403, sin reintentar
    la operación. Probar diálogos: valor actual, confirmación y cancelación.
17. Facturación sin llamadas reales a Stripe: límite alcanzado y estado no
    permitido devuelven `409`; altas concurrentes no superan `max_users`; una
    baja libera plaza; por HTTP, `status` exige sesión, checkout/portal exigen
    ADMIN y el webhook rechaza firmas inválidas y placeholders sin requerir JWT;
    cambios de plan, cancelación, eventos duplicados/desordenados, fallback de
    deserialización y limpieza del checkout pendiente. En UI, botones por plan y
    rol, redirección, errores y avisos de retorno. La verificación contra Stripe
    en modo test es manual: declararla pendiente si no se ejecuta.

La CI conocida de Canopus ejecuta tests Maven y build Angular. Pruebas de navegador y verificación MySQL del scaffold son gates adicionales; no atribuirlos a CI si no se configuran.

## Parámetros del scaffolder y sustitución de nombres

Solicitar antes de generar: nombre de aplicación, package base Java, nombre de artefacto Maven, destino exacto y preferencias de versión/política de identidad. No pedir secretos.

No ejecutar un find-and-replace global arbitrario. Aplicar nombres mediante plantillas estructuradas y renombrado de directorios Java según el package base; validar imports, rutas, frontmatter, configuración y que no quedan tokens sin resolver. No sobrescribir archivos existentes sin permiso.

Usar el renderer con `--name`, `--artifact`, `--package`, `--target`; los overrides
de marca son opcionales. El renderer sólo acepta destino vacío o con `.git/`,
rechaza rutas fuente/symlinks y abre archivos con creación exclusiva. Los tokens
propios son `@@...@@`; las interpolaciones Angular `{{...}}` son intencionales,
no marcadores de generación. Los placeholders de secretos de `.env.example`
también se conservan deliberadamente y nunca se resuelven con credenciales reales.

Usar sólo las carpetas del workspace que el usuario haya abierto. Este repositorio de scaffolder debe permanecer intacto; escribir exclusivamente en el destino confirmado y dentro del workspace.