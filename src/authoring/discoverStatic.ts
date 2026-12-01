import { readdirSync, type Dirent } from 'node:fs';
import { basename, join } from 'node:path';
import { Blocked } from '../core/errors.ts';
import { staticPage } from './staticPage.ts';

const MAX_DIRECTORIES = 64;
const MAX_PAGES = 48;
const sampleDirectory = /^(?:examples?|demos?)\d*$/i;
const sampleFile = /^(?:(?:example|demo)(?:[-_.\d].*)?|test-static[-_].+)\.html?$/i;
const compareNames = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

function directoryEntries(path: string): Dirent[] {
  try { return readdirSync(path, { withFileTypes: true }).sort((a, b) => compareNames(a.name, b.name)); }
  catch (error) {
    if (['EACCES', 'EPERM', 'ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) return [];
    throw error;
  }
}

function* candidateFiles(root: string) {
  const queue = [''];
  for (let index = 0; index < queue.length; index++) {
    const dir = queue[index]!;
    const entries = directoryEntries(join(root, dir));
    const subpath = (name: string) => dir ? dir + '/' + name : name;
    const files = entries.filter(e => e.isFile() && /\.html?$/i.test(e.name));
    for (const file of files.filter(e => /^index\.html?$/i.test(e.name))) yield subpath(file.name);
    for (const file of files.filter(e => !/^index\.html?$/i.test(e.name))) {
      if (sampleFile.test(file.name) || (dir && !['test', 'tests', 'dist', 'build'].includes(dir))) yield subpath(file.name);
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || ['node_modules', 'vendor', 'coverage', 'assets', 'fixtures'].includes(entry.name)) continue;
      if (!dir && !sampleDirectory.test(entry.name) && !['docs', 'dist', 'build', 'test', 'tests'].includes(entry.name)) continue;
      if ((dir === 'test' || dir === 'tests') && entry.name !== 'manual') continue;
      if (dir === 'dist' || dir === 'build' || dir.split('/').length >= 4) continue;
      if (queue.length < MAX_DIRECTORIES) queue.push(subpath(entry.name));
    }
  }
}

function scriptName(file: string): string {
  return basename(file).replace(/(?:\.(?:min|umd|esm|common|cjs|bundle))*\.[cm]?js$/i, '');
}

/** Prefer a shipped, launchable page. Retain the intended broken page when every demo needs a build. */
export function discoverStatic(root: string, main?: string): ReturnType<typeof staticPage> | undefined {
  let fallback: ReturnType<typeof staticPage> | undefined;
  let firstBlocked: Blocked | undefined;
  let count = 0;
  for (const file of candidateFiles(root)) {
    // Automated test runners and their HTML fragments are not demonstrations of the app.
    if (/^tests?\/index\.html?$/i.test(file)) continue;
    if (++count > MAX_PAGES) break;
    try {
      const page = staticPage(root, file);
      const implementation = page.assets.filter(asset => /\.[cm]?js$/i.test(asset) && !/(^|\/)(?:tests?|fixtures|vendor|external)\//i.test(asset));
      const loadsPackage = main && implementation.some(asset => scriptName(asset) === scriptName(main));
      if (/^(?:tests?\/manual\/|test-static[-_])/.test(file) && !loadsPackage) continue;
      fallback ??= page;
      // A build template or CDN-only loader can have a title even when its app cannot run.
      // Only replace a broken first choice with a demo that actually loads local implementation code.
      const built = /^(?:dist|build)\/index\.html?$/i.test(file);
      const runnableAlternative = main && !built ? loadsPackage : implementation.length > 0;
      if (!page.missingRequired.length && (page === fallback || runnableAlternative)) return page;
    } catch (error) {
      if (error instanceof Blocked) firstBlocked ??= error;
      else if (!['EACCES', 'EPERM', 'ENOENT'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
    }
  }
  if (!fallback && firstBlocked) throw firstBlocked;
  return fallback;
}
