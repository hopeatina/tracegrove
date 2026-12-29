import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { readConfigurationJson } from '../src/cli/jsonFile.ts';
import { Conflict } from '../src/core/errors.ts';

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
function scratch() { const root = mkdtempSync(join(tmpdir(), 'tracegrove-json-file-')); roots.push(root); return root; }

it('reads parsed JSON from a file at the exact byte limit', () => {
  const root = scratch(); const path = join(root, 'config.json');
  const content = JSON.stringify({ greeting: 'héllo', enabled: true });
  writeFileSync(path, content);

  expect(readConfigurationJson(path, Buffer.byteLength(content))).toEqual({ greeting: 'héllo', enabled: true });
});

it('rejects a file larger than the configured byte limit', () => {
  const root = scratch(); const path = join(root, 'large.json');
  writeFileSync(path, '{"value":1}');

  expect(() => readConfigurationJson(path, 10)).toThrow(new Conflict('Configuration must be a file of at most 10 bytes'));
});

it('rejects a directory instead of parsing it as configuration', () => {
  const root = scratch(); const directory = join(root, 'config');
  mkdirSync(directory);

  expect(() => readConfigurationJson(directory, 1024)).toThrow(Conflict);
});

it('propagates filesystem errors for a missing configuration file', () => {
  const path = join(scratch(), 'missing.json');

  expect(() => readConfigurationJson(path, 1024)).toThrow(/ENOENT/);
});

it('propagates JSON parse errors for malformed file contents', () => {
  const path = join(scratch(), 'malformed.json');
  writeFileSync(path, '{');

  expect(() => readConfigurationJson(path, 1024)).toThrow(SyntaxError);
});
