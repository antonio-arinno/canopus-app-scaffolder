import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { checkBundle, listFiles, parameters, parseArguments, renderApplication, renderText, scaffoldRoot, templateRoot } from './scaffold.mjs';

const roots = [];
const validationRoot = join(scaffoldRoot, '.validation');
function target() {
  mkdirSync(validationRoot, { recursive: true });
  const root = mkdtempSync(join(validationRoot, 'renderer-test-'));
  roots.push(root);
  return root;
}
const options = { name: 'Atlas', artifact: 'atlas', package: 'com.example.atlas' };
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true }); });

test('bundle is self-contained, with checksummed fonts, licenses and local imports', () => {
  const result = checkBundle();
  assert.ok(result.files > 20);
  assert.equal(result.resources, 7);
});

test('render preserves Git and creates backend/frontend without external paths or unresolved tokens', () => {
  const root = target();
  mkdirSync(join(root, '.git'));
  writeFileSync(join(root, '.git', 'config'), 'existing metadata');
  renderApplication({ ...options, target: root });
  assert.equal(readFileSync(join(root, '.git', 'config'), 'utf8'), 'existing metadata');
  const pom = readFileSync(join(root, 'backend', 'pom.xml'), 'utf8');
  assert.match(pom, /<groupId>com\.example\.atlas<\/groupId>/);
  assert.match(pom, /<artifactId>atlas<\/artifactId>/);
  assert.equal(existsSync(join(root, 'pom.xml')), false);
  const ci = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(ci, /working-directory: backend/);
  assert.match(ci, /working-directory: frontend/);
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'layout', 'public', 'public-layout.component.ts')));
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'layout', 'private', 'private-layout.component.ts')));
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'features', 'auth', 'ui', 'auth-card', 'auth-card.component.ts')));
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'features', 'users', 'ui', 'users-card', 'users-card.component.ts')));
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'features', 'users', 'ui', 'access-level-dialog', 'access-level-dialog.component.ts')));
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'shared', 'ui', 'user-card', 'user-card.component.ts')));
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'shared', 'models', 'access-level.ts')));
  for (const service of ['form-state.service.ts', 'form-validation.service.ts', 'request-state.service.ts']) {
    assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'core', 'ui', service)));
  }
  for (const file of listFiles(root).filter((path) => /\.(html|scss|ts|xml)$/.test(path))) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /@@[A-Z_]+@@|\bcanopus\b/i);
  }
});

test('different brands and packages render independently; context escaping is safe', () => {
  const first = target();
  const second = target();
  renderApplication({ ...options, target: first });
  renderApplication({ name: 'Vega & "Equipo" <UI>', artifact: 'vega-ui', package: 'org.arinno.vega',
    mark: 'V', footer: 'Equipo "Vega"', primary: '#123456', secondary: '#654321', target: second });
  const brand = readFileSync(join(second, 'frontend', 'src', 'app', 'core', 'config', 'brand.ts'), 'utf8');
  assert.match(brand, /Vega & \\"Equipo\\" <UI>/);
  assert.match(brand, /#123456/);
  assert.doesNotMatch(brand, /Atlas/);
  assert.match(readFileSync(join(second, 'frontend', 'src', 'index.html'), 'utf8'), /Vega &amp; &quot;Equipo&quot; &lt;UI&gt;/);
  assert.match(readFileSync(join(second, 'backend', 'pom.xml'), 'utf8'), /org\.arinno\.vega/);
});

test('generated details retain discreet labels, highlighted values, rounded buttons and configurable return actions', () => {
  const root = target();
  renderApplication({ ...options, target: root });
  const app = join(root, 'frontend', 'src', 'app');
  const card = join(app, 'shared', 'ui', 'user-card');
  const html = readFileSync(join(card, 'user-card.component.html'), 'utf8');
  const component = readFileSync(join(card, 'user-card.component.ts'), 'utf8');
  const styles = readFileSync(join(root, 'frontend', 'src', 'styles.scss'), 'utf8');
  assert.match(html, /<dl class="detail-summary">/);
  assert.match(html, /\[routerLink\]="destination"/);
  assert.match(html, /returnLabel\(\)/);
  assert.match(html, /<ng-content select="\[card-actions\]" \/>/);
  assert.match(component, /returnUrl = input<string \| UrlTree \| null>\(null\)/);
  assert.match(styles, /\.detail-summary dt \{[^}]*var\(--app-muted\)[^}]*\.75rem/);
  assert.match(styles, /\.detail-summary dd \{[^}]*font-weight: 700[^}]*overflow-wrap: anywhere/);
  assert.match(styles, /@include mat.button-overrides/);
  for (const variant of ['filled', 'outlined', 'protected', 'text']) {
    assert.match(styles, new RegExp(`${variant}-container-shape: 999px`));
  }
  assert.match(styles, /\.detail-summary \{ grid-template-columns: minmax\(0, 1fr\); \}/);
  assert.ok(existsSync(join(card, 'user-card.component.scss')));
});

test('generation contract requires logical deactivation, previous JWT denial and safe return navigation', () => {
  const spec = readFileSync(join(scaffoldRoot, 'BASE_APLICACION_REUTILIZABLE.md'), 'utf8');
  const agent = readFileSync(join(scaffoldRoot, '.github', 'agents', 'app-scaffolder.agent.md'), 'utf8');
  assert.match(spec, /enabled BOOLEAN NOT NULL DEFAULT TRUE/);
  assert.match(spec, /La baja establece `enabled=false`/);
  assert.match(spec, /nunca ejecuta un borrado físico/);
  assert.match(spec, /JWT emitido antes de su baja/);
  assert.match(spec, /búsquedas de unicidad incluyen las deshabilitadas/);
  assert.match(spec, /impedir la autodeshabilitación/);
  assert.match(agent, /users.enabled=false/);
  assert.match(agent, /comprobación de enabled en login y en cada petición Bearer/);
  assert.match(agent, /conservar página y\s+filtros del origen/);
  assert.match(agent, /rechazar\s+destinos externos/);
});

test('generation contract requires two access levels, safe changes, audit and session synchronization', () => {
  const spec = readFileSync(join(scaffoldRoot, 'BASE_APLICACION_REUTILIZABLE.md'), 'utf8');
  const agent = readFileSync(join(scaffoldRoot, '.github', 'agents', 'app-scaffolder.agent.md'), 'utf8');
  const ui = readFileSync(join(scaffoldRoot, 'templates', 'README.md'), 'utf8');
  const model = readFileSync(join(templateRoot, 'frontend', 'src', 'app', 'shared', 'models', 'access-level.ts'), 'utf8');
  const form = readFileSync(join(templateRoot, 'frontend', 'src', 'app', 'shared', 'ui', 'identity-form', 'identity-form.component.ts'), 'utf8');
  assert.match(spec, /exactamente dos niveles de acceso: `USER` y `ADMIN`/);
  assert.match(spec, /`PUT \/api\/users\/\{id\}\/access-level`/);
  assert.match(spec, /`expectedAccessLevel`/);
  assert.match(spec, /bloqueo pesimista de la fila `companies`/);
  assert.match(spec, /nivel previo \(nullable al asignar al crear\)/);
  assert.match(spec, /repetir\s+automáticamente la/);
  assert.match(agent, /auditar cambios reales/);
  assert.match(agent, /último ADMIN \(incluidas carreras\)/);
  assert.match(agent, /sin borrar sesión ni repetir la/);
  assert.match(ui, /AccessLevelDialogComponent/);
  assert.match(model, /'USER' \| 'ADMIN'/);
  assert.match(form, /this\.allowAccessLevel\(\) \? \{ accessLevel \} : \{\}/);
});

test('generation contract requires billing in the reactor, core schema and safe Stripe defaults', () => {
  const spec = readFileSync(join(scaffoldRoot, 'BASE_APLICACION_REUTILIZABLE.md'), 'utf8');
  const agent = readFileSync(join(scaffoldRoot, '.github', 'agents', 'app-scaffolder.agent.md'), 'utf8');
  const pom = readFileSync(join(templateRoot, 'backend', 'pom.xml.tpl'), 'utf8');
  assert.match(pom, /<module>billing<\/module>/);
  assert.match(spec, /`max_users` \| `INT NOT NULL DEFAULT 3`/);
  assert.match(spec, /no verificar firmas con `whsec_placeholder`/);
  assert.match(agent, /incrementales `V2`\.\.`V6`/);
});

test('nonempty targets including hidden files are rejected before any write', () => {
  const root = target();
  writeFileSync(join(root, '.env'), 'existing placeholder');
  assert.throws(() => renderApplication({ ...options, target: root }), /not empty/);
  assert.equal(readFileSync(join(root, '.env'), 'utf8'), 'existing placeholder');
  assert.equal(existsSync(join(root, 'backend')), false);
});

test('a second render refuses to overwrite generated files', () => {
  const root = target();
  renderApplication({ ...options, target: root });
  assert.throws(() => renderApplication({ ...options, target: root }), /not empty/);
});

test('invalid parameters, tokens and arguments are explicit errors', () => {
  for (const packageName of ['../../escape', 'com.class.atlas', 'com.arinno-atlas', 'com.example.']) {
    assert.throws(() => parameters({ ...options, package: packageName }), /Java package/);
  }
  assert.throws(() => parameters({ ...options, primary: 'red;url(evil)' }), /Colors/);
  assert.throws(() => parameters({ ...options, artifact: '../atlas' }), /kebab-case/);
  assert.throws(() => renderText('@@UNKNOWN@@', parameters(options)), /Unknown/);
  assert.throws(() => parseArguments(['render', '--name']), /Invalid argument/);
  assert.throws(() => parseArguments(['render', '--name', 'Atlas', '--name', 'Vega']), /Invalid argument/);
});

test('scaffold source directories cannot be output targets', () => {
  assert.throws(() => renderApplication({ ...options, target: scaffoldRoot }), /scaffolder/);
  assert.throws(() => renderApplication({ ...options, target: join(scaffoldRoot, 'templates', 'output') }), /scaffold sources/);
});

test('target junctions or symlinks are rejected without changing their destination', () => {
  const root = target();
  const destination = join(root, 'existing');
  const link = join(root, 'linked');
  mkdirSync(destination);
  symlinkSync(destination, link, process.platform === 'win32' ? 'junction' : 'dir');
  assert.throws(() => renderApplication({ ...options, target: link }), /symlink/);
  assert.equal(existsSync(join(destination, 'backend')), false);
});

test('visual contracts and explicit TypeScript source roots remain bundled', () => {
  const publicStyle = readFileSync(join(templateRoot, 'frontend', 'src', 'app', 'layout', 'public', 'public-layout.component.scss'), 'utf8');
  const privateStyle = readFileSync(join(templateRoot, 'frontend', 'src', 'app', 'layout', 'private', 'private-layout.component.scss'), 'utf8');
  assert.match(publicStyle, /min-height: 64px/);
  assert.match(publicStyle, /width: 34px/);
  assert.match(publicStyle, /color-mix\(in srgb, var\(--app-primary\) 16%, white\)/);
  assert.match(publicStyle, /box-shadow: 0 8px 24px color-mix\(in srgb, var\(--app-secondary\) 18%, transparent\)/);
  assert.doesNotMatch(publicStyle, /::after/);
  assert.match(privateStyle, /width: 240px/);
  assert.match(privateStyle, /::after/);
  const header = readFileSync(join(templateRoot, 'frontend', 'src', 'app', 'layout', 'public', 'public-layout.component.html'), 'utf8');
  assert.match(header, /Bienvenido/);
  assert.match(header, /\[matMenuTriggerFor\]="publicMenu"/);
  assert.match(header, /Iniciar sesión/);
  const styles = readFileSync(join(templateRoot, 'frontend', 'src', 'styles.scss.tpl'), 'utf8');
  assert.match(styles, /--app-background: #f8fbff/);
  assert.match(styles, /Roboto-Regular\.ttf/);
  assert.match(styles, /MaterialIcons-Regular\.ttf/);
  assert.match(styles, /\.mat-mdc-snack-bar-container\.app-snackbar-error/);
  assert.match(styles, /container-shape: 12px/);
  assert.match(styles, /container-color: #fef2f2/);
  for (const type of ['app', 'spec']) {
    const config = JSON.parse(readFileSync(join(templateRoot, 'frontend', `tsconfig.${type}.json`), 'utf8'));
    assert.equal(config.compilerOptions.rootDir, './src');
  }
});

test('core and shared remain independent of feature components', () => {
  const app = join(templateRoot, 'frontend', 'src', 'app');
  for (const area of ['core', 'shared']) {
    for (const file of listFiles(join(app, area)).filter(path => /\.ts(?:\.tpl)?$/.test(path))) {
      assert.doesNotMatch(readFileSync(file, 'utf8'), /from\s+['"][^'"]*features\//);
    }
  }
  assert.ok(existsSync(join(app, 'core', 'notifications', 'notification.service.ts')));
  assert.ok(existsSync(join(app, 'core', 'ui', 'form-state.service.ts')));
  assert.ok(existsSync(join(app, 'core', 'ui', 'form-validation.service.ts')));
  assert.ok(existsSync(join(app, 'core', 'ui', 'request-state.service.ts')));
  assert.ok(existsSync(join(app, 'shared', 'models', 'identity.models.ts')));
  assert.ok(existsSync(join(app, 'shared', 'validators', 'password.validators.ts')));
  assert.ok(existsSync(join(app, 'core', 'ui')));
});

test('application aliases are configured and used by every bundled TypeScript component', () => {
  const frontend = join(templateRoot, 'frontend');
  const config = JSON.parse(readFileSync(join(frontend, 'tsconfig.json'), 'utf8'));
  assert.equal(config.compilerOptions.baseUrl, undefined);
  for (const area of ['app', 'core', 'shared', 'features', 'layout']) {
    assert.deepEqual(config.compilerOptions.paths[`@${area}/*`],
      [area === 'app' ? './src/app/*' : `./src/app/${area}/*`]);
  }
  for (const file of listFiles(join(frontend, 'src', 'app')).filter(path => /\.ts(?:\.tpl)?$/.test(path))) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /(?:from\s+|import\s*\(\s*|import\s*)['"]\./);
  }
});

test('a relocated copy can check and render using only its own scripts and templates', () => {
  const root = target();
  cpSync(join(scaffoldRoot, 'templates'), join(root, 'templates'), { recursive: true });
  mkdirSync(join(root, 'scripts'));
  cpSync(join(scaffoldRoot, 'scripts', 'scaffold.mjs'), join(root, 'scripts', 'scaffold.mjs'));
  const script = join(root, 'scripts', 'scaffold.mjs');
  assert.match(execFileSync(process.execPath, [script, 'check'], { cwd: root, encoding: 'utf8' }), /Bundle OK/);
  const output = join(root, 'output');
  execFileSync(process.execPath, [script, 'render', '--target', output, '--name', 'Vega',
    '--artifact', 'vega', '--package', 'com.example.vega'], { cwd: root });
  assert.match(readFileSync(join(output, 'frontend', 'src', 'app', 'core', 'config', 'brand.ts'), 'utf8'), /Vega/);
  const shell = join(root, 'templates', 'application', 'frontend', 'src', 'app', 'layout', 'private', 'private-layout.component.ts');
  writeFileSync(shell, `${readFileSync(shell, 'utf8')}\nimport '@core/missing-alias-target';\n`);
  assert.throws(() => execFileSync(process.execPath, [script, 'check'], { cwd: root, encoding: 'utf8', stdio: 'pipe' }),
    /Missing application import/);
});
