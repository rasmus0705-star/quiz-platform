import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const testsRoot = path.join(appRoot, 'tests');
const playwrightCli = path.join(testsRoot, 'node_modules', '@playwright', 'test', 'cli.js');

const result = spawnSync(process.execPath, [
  playwrightCli,
  'test',
  'live.spec.js',
  '-g',
  'local e2e plays quiz and Timeline rounds with two phones and saves review captures',
], { cwd: testsRoot, stdio: 'inherit', env: process.env });

if (result.error) {
  console.error(`Could not start the Quizjagten end-to-end test: ${result.error.message}`);
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
