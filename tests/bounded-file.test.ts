import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { readBoundedFile } from '../src/core/boundedFile.ts';

let temporaryDirectory: string | undefined;

afterEach(() => {
  if (temporaryDirectory) rmSync(temporaryDirectory, { recursive: true, force: true });
  temporaryDirectory = undefined;
});

function createTemporaryDirectory(): string {
  temporaryDirectory = mkdtempSync(join(tmpdir(), 'tracegrove-bounded-file-'));
  return temporaryDirectory;
}

describe('readBoundedFile', () => {
  it('returns the exact bytes of a regular file', () => {
    const path = join(createTemporaryDirectory(), 'bytes.bin');
    const expected = Buffer.from([0x00, 0x7f, 0x80, 0xff]);
    writeFileSync(path, expected);

    expect(readBoundedFile(path, expected.length)).toEqual(expected);
  });

  it('refuses a file larger than the byte limit', () => {
    const path = join(createTemporaryDirectory(), 'large.bin');
    writeFileSync(path, Buffer.from('1234'));

    expect(() => readBoundedFile(path, 3)).toThrow();
  });

  it('refuses a directory', () => {
    const path = join(createTemporaryDirectory(), 'directory');
    mkdirSync(path);

    expect(() => readBoundedFile(path, 10)).toThrow();
  });

  it('refuses a symbolic link', () => {
    const directory = createTemporaryDirectory();
    const target = join(directory, 'target.bin');
    const link = join(directory, 'link.bin');
    writeFileSync(target, Buffer.from('data'));
    symlinkSync(target, link);

    expect(() => readBoundedFile(link, 10)).toThrow();
  });

  it('refuses a file whose size differs from the expected size', () => {
    const path = join(createTemporaryDirectory(), 'changed.bin');
    writeFileSync(path, Buffer.from('three'));

    expect(() => readBoundedFile(path, 10, 4)).toThrow(/byte count changed/);
  });
});
