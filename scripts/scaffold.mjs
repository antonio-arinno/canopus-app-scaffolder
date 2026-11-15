import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const scaffoldRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const templateRoot = join(scaffoldRoot, 'templates', 'application');
const tokens = new Set(['APP_NAME_JSON', 'APP_NAME_HTML', 'BRAND_MARK_JSON', 'BRAND_MARK_HTML',
  'FOOTER_JSON', 'PRIMARY', 'SECONDARY', 'JAVA_PACKAGE', 'ARTIFACT']);
const textExtensions = new Set(['.tpl', '.ts', '.html', '.scss', '.md', '.txt', '.json', '.xml', '.yml', '.svg']);
const javaKeywords = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null _').split(' '));

export function listFiles(root) {
  const files = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new Error(`Symlink not allowed: ${path}`);
    if (stat.isDirectory()) files.push(...listFiles(path));
    else if (stat.isFile()) files.push(path);
    else throw new Error(`Unsupported file: ${path}`);
  }
  return files.sort();
}

function requirePlain(value, label, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() ||
      value.length > max || /[\u0000-\u001f\u007f]/u.test(value) || value.includes('@@')) {
    throw new Error(`Invalid ${label}`);
  }
  return value;
}

export function parameters(options) {
  const name = requirePlain(options.name, 'name');
  const artifact = requirePlain(options.artifact, 'artifact', 80);
  const javaPackage = requirePlain(options.package, 'package');
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(artifact)) throw new Error('Artifact must be lowercase kebab-case');
  if (!/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/.test(javaPackage) ||
      javaPackage.split('.').some((part) => javaKeywords.has(part))) throw new Error('Invalid Java package');
  const mark = requirePlain(options.mark ?? [...name][0].toLocaleUpperCase('es'), 'mark', 8);
  if ([...mark].length > 3) throw new Error('Mark must contain at most three characters');
  const footer = requirePlain(options.footer ?? name, 'footer');
  const primary = options.primary ?? '#1d4ed8';
  const secondary = options.secondary ?? '#2563eb';
  for (const color of [primary, secondary]) {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Colors must use #RRGGBB');
  }
  const html = (text) => text.replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  return {
    APP_NAME_JSON: JSON.stringify(name), APP_NAME_HTML: html(name),
    BRAND_MARK_JSON: JSON.stringify(mark), BRAND_MARK_HTML: html(mark),
    FOOTER_JSON: JSON.stringify(footer), PRIMARY: primary, SECONDARY: secondary,
    JAVA_PACKAGE: javaPackage, ARTIFACT: artifact,
  };
}

export function renderText(text, values) {
  return text.replace(/@@([A-Z_]+)@@/g, (_match, token) => {
    if (!tokens.has(token) || !Object.hasOwn(values, token)) throw new Error(`Unknown template token: ${token}`);
    return values[token];
  });
}

function assertInside(root, path) {
  const rel = relative(root, path);
  if (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`)) throw new Error(`Path escapes bundle: ${path}`);
}

export function checkBundle() {
  const values = parameters({ name: 'Atlas', artifact: 'atlas', package: 'com.example.atlas' });
  const files = listFiles(templateRoot);
  const frontend = join(templateRoot, 'frontend');
  const paths = JSON.parse(readFileSync(join(frontend, 'tsconfig.json'), 'utf8')).compilerOptions.paths;
  for (const area of ['app', 'core', 'shared', 'features', 'layout']) {
    const expected = area === 'app' ? './src/app/*' : `./src/app/${area}/*`;
    if (paths?.[`@${area}/*`]?.length !== 1 || paths[`@${area}/*`][0] !== expected) {
      throw new Error(`Missing or invalid TypeScript alias: @${area}/*`);
    }
  }
  if (!files.some((path) => path === join(templateRoot, 'backend', 'pom.xml.tpl'))) throw new Error('Missing backend reactor template');
  const requiredServices = ['form-state.service', 'form-validation.service', 'request-state.service'];
  for (const name of requiredServices) {
    if (!existsSync(join(templateRoot, 'frontend', 'src', 'app', 'core', 'ui', `${name}.ts`))) {
      throw new Error(`Missing state service template: ${name}`);
    }
  }
  const required = [
    ['layout/public', 'public-layout'],
    ['layout/private', 'private-layout'],
    ['features/auth/ui/auth-card', 'auth-card'],
    ['features/users/ui/users-card', 'users-card'],
    ['features/users/ui/access-level-dialog', 'access-level-dialog'],
    ['shared/ui/user-card', 'user-card'],
    ['shared/ui/identity-form', 'identity-form'],
    ['shared/ui/password-form', 'password-form']
  ];
  for (const [directory, name] of required) {
    for (const extension of ['ts', 'html']) {
      if (!existsSync(join(templateRoot, 'frontend', 'src', 'app', directory, `${name}.component.${extension}`))) {
        throw new Error(`Missing UI template: ${name}.${extension}`);
      }
      if (!existsSync(join(templateRoot, 'frontend', 'src', 'app', 'shared', 'models', 'access-level.ts'))) {
        throw new Error('Missing access level model template');
      }
      if (!existsSync(join(templateRoot, 'frontend', 'src', 'app', 'core', 'auth', 'layout-session.ts'))) {
        throw new Error('Missing private layout session contract');
      }
    }
  }
  const destinations = new Set();
  for (const file of files) {
    const destination = relative(templateRoot, file).replace(/\.tpl$/, '');
    if (!/^(backend|frontend)[\\/]|^\.github[\\/]workflows[\\/]/.test(destination)) throw new Error(`Invalid application layout: ${destination}`);
    if (destinations.has(destination)) throw new Error(`Duplicate destination: ${destination}`);
    destinations.add(destination);
    if (!textExtensions.has(extname(file))) continue;
    const raw = readFileSync(file, 'utf8');
    if (/\bcanopus\b|canopus-(backend|frontend)|[a-z]:\\work\\|fonts\.googleapis|fonts\.gstatic/i.test(raw)) {
      throw new Error(`External application reference in template: ${destination}`);
    }
    const output = renderText(raw, values);
    if (/@@[^@\r\n]+@@/.test(output)) throw new Error(`Unresolved placeholder: ${destination}`);
    if (destination.endsWith('.json')) JSON.parse(output);
    for (const match of raw.matchAll(/(?:from\s+|import\s*\(\s*|import\s*)['"]([^'"]+)['"]/g)) {
      const specifier = match[1];
      const alias = Object.keys(paths).find(pattern => specifier.startsWith(pattern.slice(0, -1)));
      if (!specifier.startsWith('.') && !alias) continue;
      const imported = alias
        ? resolve(frontend, paths[alias][0].replace('*', specifier.slice(alias.length - 1)))
        : resolve(dirname(file), specifier);
      assertInside(templateRoot, imported);
      if (![imported, `${imported}.ts`, `${imported}.ts.tpl`].some(existsSync)) {
        throw new Error(`Missing application import: ${destination}: ${specifier}`);
      }
    }
    for (const match of raw.matchAll(/(?:templateUrl|styleUrl)\s*:\s*['"]([^'"]+)['"]/g)) {
      const resource = resolve(dirname(file), match[1]);
      assertInside(templateRoot, resource);
      if (!files.includes(resource)) throw new Error(`Missing component resource: ${match[1]}`);
    }
  }
  const manifest = JSON.parse(readFileSync(join(scaffoldRoot, 'templates', 'resources.json'), 'utf8'));
  const resources = new Set();
  for (const resource of manifest.resources) {
    const path = resolve(templateRoot, resource.path);
    assertInside(templateRoot, path);
    if (!files.includes(path)) throw new Error(`Missing resource: ${resource.path}`);
    if (resources.has(path)) throw new Error(`Duplicate resource: ${resource.path}`);
    resources.add(path);
    const buffer = readFileSync(path);
    if (createHash('sha256').update(buffer).digest('hex') !== resource.sha256) throw new Error(`Resource checksum mismatch: ${resource.path}`);
    if (extname(path) === '.ttf' && buffer.readUInt32BE(0) !== 0x00010000) throw new Error(`Invalid TTF: ${resource.path}`);
    if (extname(path) === '.txt' && !buffer.toString('utf8').includes('Apache License')) throw new Error(`Missing Apache license: ${resource.path}`);
  }
  for (const file of files.filter((path) => extname(path) === '.ttf')) {
    if (!resources.has(file)) throw new Error(`Untracked resource: ${file}`);
  }
  for (const file of files.filter((path) => path.includes('.scss'))) {
    for (const match of readFileSync(file, 'utf8').matchAll(/url\(['"]?([^'")]+)['"]?\)/g)) {
      if (/^(https?:|\/\/|\/)/i.test(match[1])) throw new Error(`Non-local CSS resource: ${file}`);
      const asset = resolve(dirname(file), match[1]);
      assertInside(templateRoot, asset);
      if (!files.includes(asset)) throw new Error(`Missing CSS resource: ${match[1]}`);
    }
  }
  return { files: files.length, resources: resources.size };
}

function checkAncestors(path) {
  let current = path;
  while (true) {
    if (existsSync(current) && lstatSync(current).isSymbolicLink()) throw new Error(`Target traverses symlink: ${current}`);
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

export function renderApplication(options) {
  checkBundle();
  const values = parameters(options);
  if (typeof options.target !== 'string' || !options.target.trim()) throw new Error('Target is required');
  const target = resolve(options.target);
  if (target === scaffoldRoot || target === dirname(scaffoldRoot)) throw new Error('Target cannot be the scaffolder or its parent');
  for (const protectedPath of [join(scaffoldRoot, 'templates'), join(scaffoldRoot, 'scripts')]) {
    const rel = relative(protectedPath, target);
    if (rel === '' || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith(`..${sep}`))) {
      throw new Error('Target cannot be inside scaffold sources');
    }
  }
  checkAncestors(target);
  if (existsSync(target)) {
    if (!lstatSync(target).isDirectory()) throw new Error('Target must be a directory');
    for (const entry of readdirSync(target)) {
      if (entry !== '.git') throw new Error(`Target is not empty: ${entry}`);
      const git = lstatSync(join(target, entry));
      if (!git.isDirectory() || git.isSymbolicLink()) throw new Error('Only an existing .git directory may be preserved');
    }
  }
  const outputs = listFiles(templateRoot).map((file) => {
    const destination = join(target, relative(templateRoot, file).replace(/\.tpl$/, ''));
    assertInside(target, destination);
    const raw = readFileSync(file);
    const content = file.endsWith('.tpl') ? renderText(raw.toString('utf8'), values) : raw;
    if (existsSync(destination)) throw new Error(`Refusing to overwrite: ${destination}`);
    return { destination, content };
  });
  mkdirSync(target, { recursive: true });
  for (const { destination, content } of outputs) {
    checkAncestors(dirname(destination));
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content, { flag: 'wx' });
  }
  return outputs.length;
}

export function parseArguments(args) {
  const [command, ...rest] = args;
  if (!['check', 'render'].includes(command)) throw new Error('Usage: node scripts/scaffold.mjs check | render --target ... --name ... --artifact ... --package ...');
  if (command === 'check' && rest.length) throw new Error('check accepts no options');
  const options = {};
  for (let index = 0; index < rest.length; index += 2) {
    const flag = rest[index];
    const key = flag?.slice(2);
    if (!flag?.startsWith('--') || !['target', 'name', 'artifact', 'package', 'mark', 'footer', 'primary', 'secondary'].includes(key) ||
        Object.hasOwn(options, key) || rest[index + 1] === undefined || rest[index + 1].startsWith('--')) throw new Error(`Invalid argument: ${flag}`);
    options[key] = rest[index + 1];
  }
  return { command, options };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { command, options } = parseArguments(process.argv.slice(2));
    if (command === 'check') console.log('Bundle OK:', checkBundle());
    else console.log(`Rendered ${renderApplication(options)} files. Complete backend and frontend integration with app-scaffolder.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
