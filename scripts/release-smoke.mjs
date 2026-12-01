import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const output = resolve(process.argv[2] ?? join(root, 'artifacts/qa/release'));
mkdirSync(output, { recursive: true });
const json = (command, args, cwd) => JSON.parse(execFileSync(command, args, {
  cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], timeout: 120_000,
}));

const [packed] = json('npm', ['pack', '--json', '--pack-destination', output], root);
const tarball = join(output, packed.filename);
const consumer = mkdtempSync(join(tmpdir(), 'tracegrove-npm-'));
try {
  writeFileSync(join(consumer, 'package.json'), JSON.stringify({ private: true }));
  execFileSync('npm', ['install', '--package-lock=true', '--no-audit', '--no-fund', tarball], {
    cwd: consumer, stdio: 'inherit',
  });
  const lock = JSON.parse(readFileSync(join(consumer, 'package-lock.json'), 'utf8'));
  assert.equal(lock.packages['node_modules/tracegrove'].integrity, packed.integrity);

  const cli = join(consumer, 'node_modules/.bin/tracegrove');
  const run = json(cli, ['try', 'voice-receptionist', '--bug', 'drop_booking', '--json'], consumer);
  assert.equal(run.proof?.caught, true, 'installed CLI must catch the dropped booking');
  const control = join(run.folder, '.tracegrove', 'runs', run.proof.control);
  for (const [directory, outcome] of [[control, 'passed'], [run.runDir, 'assertion_failed']]) {
    const bundle = join(directory, 'bundle');
    const verified = json(cli, ['verify-bundle', '--bundle', bundle, '--json'], consumer);
    assert.equal(verified.ok, true);
    assert.equal(verified.outcome, outcome);
  }
  console.log(JSON.stringify({ tarball, integrity: packed.integrity, caught: run.caught.step }, null, 2));
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
