import { describe, expect, it } from 'vitest';
import { Conflict } from '../src/core/errors.ts';
import { assertSnapshotPaths } from '../src/source/snapshotPaths.ts';

describe('assertSnapshotPaths', () => {
  it('accepts ordinary repository paths', () => {
    expect(() => assertSnapshotPaths(['README.md', 'src/core/index.ts', 'assets/logo.svg'])).not.toThrow();
  });

  it('rejects duplicate paths that differ only in letter case', () => {
    expect(() => assertSnapshotPaths(['src/Readme.md', 'src/README.md'])).toThrow(Conflict);
  });

  it('rejects duplicate paths that differ only in Unicode form', () => {
    expect(() => assertSnapshotPaths(['caf\u00e9.txt', 'cafe\u0301.txt'])).toThrow(Conflict);
  });

  it('rejects reserved Windows names', () => {
    expect(() => assertSnapshotPaths(['docs/CON.txt'])).toThrow(Conflict);
  });

  it('rejects a .git directory', () => {
    expect(() => assertSnapshotPaths(['.git/config'])).toThrow(Conflict);
  });

  it('rejects two spellings of the same directory name', () => {
    expect(() => assertSnapshotPaths(['src/Lib/one.ts', 'src/lib/two.ts'])).toThrow(Conflict);
  });
});
