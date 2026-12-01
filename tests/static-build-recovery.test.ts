import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { cliErrorReport } from '../src/cli/errors.ts';
import { Blocked } from '../src/core/errors.ts';
import { compileProject } from '../src/authoring/compile.ts';
import { initProject } from '../src/authoring/init.ts';
import { checkProject } from '../src/authoring/workspace.ts';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'tg-static-build-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

it('suggests the nearest package build from init and check without running it', () => {
  const example = join(root, 'example');
  mkdirSync(example);
  writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: { build: 'exit 1' } }));
  writeFileSync(join(example, 'package.json'), JSON.stringify({ scripts: { build: 'touch ran' } }));
  writeFileSync(join(example, 'package-lock.json'), '{}');
  writeFileSync(join(example, 'index.html'), '<script src="generated.js"></script>');
  const init = initProject(root, { staticEntry: 'example/index.html' });
  expect(init.buildRecovery).toContain('In "example"');
  expect(init.buildRecovery).toContain('npm ci, then npm run build');
  expect(checkProject(root).issues[0]).toMatchObject({ code: 'static_assets_missing', action: init.buildRecovery });
  let report;
  try { compileProject(join(root, 'tracegrove.config.yaml')); }
  catch (error) { report = cliErrorReport(error, 'test'); }
  expect(report?.reasons[0]?.recovery).toContain('then run npm run build there');
  expect(existsSync(join(example, 'ran'))).toBe(false);

  writeFileSync(join(example, 'generated.js'), '');
  expect(checkProject(root).ok).toBe(true);
});

it('suggests an installed default gulp task and treats optional assets separately', () => {
  writeFileSync(join(root, 'package.json'), JSON.stringify({ devDependencies: { gulp: '^4' } }));
  writeFileSync(join(root, 'gulpfile.js'), 'exports.default = compile;');
  writeFileSync(join(root, 'index.html'), '<script src="dist.js"></script><img src="optional.png">');
  const init = initProject(root, { staticEntry: 'index.html' });
  expect(init.buildRecovery).toContain('./node_modules/.bin/gulp');
  writeFileSync(join(root, 'dist.js'), '');
  const repaired = initProject(root, { force: true, staticEntry: 'index.html' });
  expect(repaired.missingAssets).toEqual(['optional.png']);
  expect(repaired.buildRecovery).toBeUndefined();
});

it('does not follow symlinked build manifests', () => {
  writeFileSync(join(root, 'other.json'), JSON.stringify({ scripts: { build: 'touch ran' } }));
  symlinkSync('other.json', join(root, 'package.json'));
  writeFileSync(join(root, 'index.html'), '<script src="generated.js"></script>');
  expect(initProject(root, { staticEntry: 'index.html' }).buildRecovery).toMatch(/^Supply the missing assets/);
});

it('requires built assets for entries referring to source modules or private dependencies', () => {
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'src/app.tsx'), 'export default 1;');
  writeFileSync(join(root, 'index.html'), '<script type="module" src="/src/app.tsx"></script><link rel="stylesheet" href="node_modules/a/style.css">');
  expect(initProject(root, { staticEntry: 'index.html' }).missingAssets).toEqual(['node_modules/a/style.css', 'src/app.tsx']);
  expect(checkProject(root).issues[0]?.code).toBe('static_assets_missing');
});

it('does not echo arbitrary build text in the public test error', () => {
  const report = cliErrorReport(new Blocked([{ code: 'static_assets_missing', detail: 'private file', fix: 'npm publish private' }]), 'test');
  expect(report.reasons[0]?.fix).toBe('tracegrove check --json');
  expect(JSON.stringify(report)).not.toContain('private');
});
