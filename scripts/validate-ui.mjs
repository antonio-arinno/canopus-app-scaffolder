import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { renderApplication, scaffoldRoot } from './scaffold.mjs';

const serve = process.argv.slice(2).includes('--serve');
if (process.argv.slice(2).some((arg) => arg !== '--serve')) throw new Error('Only --serve is supported');
const root = join(scaffoldRoot, '.validation', 'ui');
if (existsSync(root)) throw new Error(`Fixture already exists; refusing to overwrite: ${root}`);
let created = false;
let succeeded = false;
function run(args) {
  const executable = process.platform === 'win32' ? process.env.ComSpec ?? 'cmd.exe' : 'npm';
  const commandArgs = process.platform === 'win32' ? ['/d', '/s', '/c', 'npm', ...args] : args;
  const result = spawnSync(executable, commandArgs, { cwd: join(root, 'frontend'), stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`npm ${args.join(' ')} failed (exit ${result.status}, signal ${result.signal})`);
}

try {
  mkdirSync(root, { recursive: true });
  created = true;
  renderApplication({ target: root, name: 'Atlas', artifact: 'atlas', package: 'com.example.atlas' });
  cpSync(join(scaffoldRoot, 'scripts', 'ui-fixture'), join(root, 'frontend', 'src'), { recursive: true, errorOnExist: true, force: false });
  run(['install', '--no-audit', '--no-fund']);
  run(['ci', '--no-audit', '--no-fund']);
  run(['test']);
  run(['run', 'build']);
  succeeded = true;
  console.log('UI fixture tests and build passed; no external application was used.');
  if (serve) run(['start', '--', '--host', '127.0.0.1', '--port', '4307']);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  if (created && !serve) rmSync(root, { recursive: true });
  if (created && serve) console.log(`Fixture retained for inspection: ${root} (validation ${succeeded ? 'passed' : 'failed'}).`);
}
