# Base de aplicación reutilizable

Fecha de revisión: 2026-10-10. Estado: especificación y bundle local del scaffolder; no es una aplicación generada.

## Propósito y alcance

Generar aplicaciones independientes con compañía, usuarios, roles y autenticación. Es un starter de aplicación, no un framework propio ni una copia completa de Canopus.

"Sin lógica de negocio" excluye catálogo, proyectos e imputaciones. La base sí tiene reglas de identidad: pertenencia a compañía, permisos, unicidad, registro y cambio de contraseña.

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
    shared/, organization/, security/, web-adapters/, main/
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
- `security`: Spring Security, JWT, filtros, PasswordEncoder e identidad actuales.
- `web-adapters`: registro, controladores HTTP y mappers puros.
- `shared`: errores y contratos técnicos reutilizados; no alberga entidades ni lógica de negocio.
- `main`: aplicación ejecutable, perfiles, configuración, Flyway y composición.

Grafo permitido: `security -> organization`; `web-adapters -> organization + security + shared`; `main` ensambla. Mantenerlo acíclico. No crear módulos vacíos ni módulos de producto/proyecto/imputación sin una necesidad real.

## Esquema inicial limpio

Cada aplicación nueva empieza con exactamente una migración `V1__init_core.sql`. Esa V1 puede crear **sólo** estas tablas:

1. `companies`: clave primaria y datos básicos de la compañía.
2. `users`: clave primaria, credenciales hasheadas, identidad y clave foránea obligatoria a `companies`.
3. `roles`: clave primaria y nombre de rol con unicidad.
4. `users_roles`: relación usuario-rol con claves foráneas, clave primaria/única compuesta y restricciones adecuadas.

Incluir índices y constraints de unicidad que correspondan a la política de identidad elegida. Los roles iniciales pueden insertarse en V1; los inserts no deben crear más tablas. No incluir otras tablas, importar migraciones V1-V4 de Canopus ni crear y luego borrar tablas de negocio. Tras desplegar V1, no reescribirla: añadir V2, V3, etc.

Usar Flyway como dueño del esquema y `spring.jpa.hibernate.ddl-auto=validate`. No habilitar `baseline-on-migrate` por defecto para una base nueva.

## Identidad y seguridad

### Requisitos

- Registro público y transaccional de compañía y primer administrador.
- Login JWT y autorización stateless con Spring Security.
- Roles iniciales `ROLE_USER` y `ROLE_ADMIN`; la creación y eliminación administrativa de usuarios requiere rol admin.
- Perfil propio y cambio de contraseña que verifica la contraseña actual; BCrypt mediante PasswordEncoder.
- Resolver usuario/compañía desde la autenticación del servidor; nunca confiar en `companyId` enviado por el cliente.
- Filtrar queries y resolver cada referencia por ID dentro del tenant autenticado.
- Responder `401` si falta autenticación válida y `403` si un principal autenticado carece del rol requerido.
- Guardar el secreto JWT fuera del código, estable entre instancias/reinicios y con entropía suficiente. No registrar passwords, tokens ni claves.
- Probar aislamiento usando dos compañías y peticiones HTTP reales, no sólo mocks de controladores.

### Decisiones que el usuario debe confirmar o que el agente debe explicitar

- Unicidad global o por compañía para username/email; el login debe ser consistente con las restricciones de BD.
- Canopus asigna username como password inicial: **no copiar ese comportamiento**. Elegir contraseña segura o flujo de invitación/activación sin entregar secretos por chat.
- Caducidad y almacenamiento del token, logout y política de sesión. No afirmar que hay refresh token, recuperación, MFA o revocación si no se construyen.
- Parametrizar CORS y URL del API; no heredar IPs/orígenes de Canopus.
- Desactivar CSRF sólo con una estrategia explícita Bearer; reevaluar si se autentica mediante cookies.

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
- Parametrizar marca, monograma, pie, título, favicon, artefacto Maven y package
  Java. No conservar `Canopus`, inicial `C`, nombres personales ni copy corporativo.
- Integrar `AppShellComponent`, `AuthCardComponent`, `UsersCardComponent`,
  `UserCardComponent`, `IdentityFormComponent` y `PasswordFormComponent` en las
  pantallas reales. Sus inputs/outputs no dependen de DTOs ni servicios externos;
  los controladores generados conectan la API, permisos y estados mediante mappers.
- Mantener navegación de identidad exclusivamente. No recuperar métricas,
  menús, modelos o dependencias de negocio por reproducir el aspecto visual.
- Validar `rootDir: "./src"` en tsconfig app/spec y comprobar navegación real:
  un redirect nunca lleva `canActivate`; proteger la ruta destino.
- Servir también los textos de paginación en español mediante `MatPaginatorIntl`.
  Mantener contraste/foco, etiquetas accesibles, teclado y reduced motion.

- Capas `core` (auth/API/UI), `shared` y `features` (`auth`, `user`).
- Formularios reactivos con validación, mensajes por campo y prevención de envíos repetidos.
- Signals privados/read-only para loading/submitting/error/result; RxJS para HTTP; inyección funcional y `track` estable.
- Material Snackbars para avisos, con un único responsable por mensaje para no duplicarlos entre interceptor y componente.
- Interceptores funcionales para token y errores, registrados en una única cadena y en orden intencional.
- 401 puede cerrar sesión y redirigir; 403 muestra falta de permisos y no debe cerrar una sesión válida.
- Excluir login/registro del manejo global que interrumpiría sus errores locales.
- Estados loading/error/empty, navegación por features, guards como UX y diseño adaptable; autorización backend sigue siendo obligatoria.
- Evitar un indicador global de carga que se apague incorrectamente con peticiones concurrentes; cancelar o descartar respuestas obsoletas.
- Pantallas: login, registro, lista paginada de usuarios, alta/detalle, perfil y cambio de contraseña.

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
4. Aislamiento entre dos compañías, unicidad, rollback del registro y cambio de contraseña.
5. DTOs, errores, paginación y límites; sin métricas de producto/proyecto.
6. Arranque y migraciones en DB desechable, preferiblemente MySQL además de H2.
7. Búsqueda final de tokens `{{...}}`, paquetes/nombres provisionales, `canopus`, productos, tecnologías, proyectos e imputaciones; explicar coincidencias intencionales.
8. Informar checks ejecutados y resultados reales; marcar lo que no se pudo validar.
9. `backend/` y `frontend/` existen; no hay reactor o módulos Java en la raíz.
10. Validar bootstrap y navegación en navegador, no sólo build: login/registro
    público, sesión/perfil privado, permisos del menú, tabla y formulario de alta.
    Comprobar anchos de escritorio y móvil, lateral, campos, estados y recursos
    locales de fuentes/iconos sin peticiones a Google Fonts ni Canopus.
11. Antes de generar, ejecutar `node scripts/scaffold.mjs check`; para cambios
    del bundle ejecutar sus pruebas de renderer y su fixture Angular documentadas
    en README. Estas pruebas del kit no sustituyen pruebas de API/tenant ni MySQL.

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