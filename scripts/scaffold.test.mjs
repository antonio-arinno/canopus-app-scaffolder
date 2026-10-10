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
  assert.ok(existsSync(join(root, 'frontend', 'src', 'app', 'core', 'ui', 'app-shell.component.ts')));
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
  const brand = readFileSync(join(second, 'frontend', 'src', 'app', 'core', 'ui', 'brand.ts'), 'utf8');
  assert.match(brand, /Vega & \\"Equipo\\" <UI>/);
  assert.match(brand, /#123456/);
  assert.doesNotMatch(brand, /Atlas/);
  assert.match(readFileSync(join(second, 'frontend', 'src', 'index.html'), 'utf8'), /Vega &amp; &quot;Equipo&quot; &lt;UI&gt;/);
  assert.match(readFileSync(join(second, 'backend', 'pom.xml'), 'utf8'), /org\.arinno\.vega/);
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
  const shell = readFileSync(join(templateRoot, 'frontend', 'src', 'app', 'core', 'ui', 'app-shell.component.scss'), 'utf8');
  assert.match(shell, /min-height: 64px/);
  assert.match(shell, /width: 240px/);
  assert.match(shell, /width: 34px/);
  const styles = readFileSync(join(templateRoot, 'frontend', 'src', 'styles.scss.tpl'), 'utf8');
  assert.match(styles, /--app-background: #f8fbff/);
  assert.match(styles, /Roboto-Regular\.ttf/);
  assert.match(styles, /MaterialIcons-Regular\.ttf/);
  for (const type of ['app', 'spec']) {
    const config = JSON.parse(readFileSync(join(templateRoot, 'frontend', `tsconfig.${type}.json`), 'utf8'));
    assert.equal(config.compilerOptions.rootDir, './src');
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
  assert.match(readFileSync(join(output, 'frontend', 'src', 'app', 'core', 'ui', 'brand.ts'), 'utf8'), /Vega/);
});
