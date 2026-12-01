import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { parse } from 'yaml';
import { initProject } from '../src/authoring/init.ts';
import { runTests } from '../src/authoring/run.ts';

let root: string;
beforeEach(() => { root = mkdtempSync(join(tmpdir(), 'tg-title-')); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

it('retains the shipped page identity across a scripted title change and rejects an HTTP-200 substitution', async () => {
  const page = join(root, 'index.html');
  writeFileSync(page, '<title>Shop &amp; cart</title><h1>Shop</h1><script src="app.js"></script>');
  writeFileSync(join(root, 'app.js'), "document['title'] = 'Items (3)'");
  const { files } = initProject(root);
  expect(parse(readFileSync(files[1]!, 'utf8')).steps[1]).toMatchObject({
    browser: { target: { by: 'document', name: 'responseTitle' } }, expect: { text: 'Shop & cart' },
  });
  const run = async () => (await runTests({ configPath: files[0]! })).report;
  expect(await run()).toMatchObject({ outcome: 'passed', bundleVerified: true });
  writeFileSync(page, '<title>Maintenance</title>');
  expect(await run()).toMatchObject({ outcome: 'assertion_failed', bundleVerified: true });
}, 60_000);

it.each([
  { script: 'console.log(document.title === "Cart")', expected: 'title' },
  { script: 'document.title += " (2)"', expected: 'responseTitle' },
  { script: 'document.title = "Items (3)"', override: 'Items (3)', expected: 'title' },
])('chooses $expected for $script with override $override', ({ script, override, expected }) => {
  writeFileSync(join(root, 'index.html'), '<title>Cart</title><script>' + script + '</script>');
  const { files } = initProject(root, override ? { expectedTitle: override } : {});
  expect(parse(readFileSync(files[1]!, 'utf8')).steps[1]).toMatchObject({
    browser: { target: { name: expected } }, expect: { text: override ?? 'Cart' },
  });
});
