import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';

type Recovery = { action: string; command?: string };
const fallback = { action: 'Supply the missing assets or select the published HTML entry, then run tracegrove check.' };
const managers = [
  ['pnpm-lock.yaml', 'pnpm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun'],
] as const;

/** Suggest the build declared by the package containing this page. No project scripts run here. */
export function staticBuildRecovery(rootDir: string, entry: string): Recovery {
  const root = realpathSync(rootDir);
  let dir = dirname(resolve(root, entry));
  while (dir === root || dir.startsWith(root.endsWith(sep) ? root : root + sep)) {
    const manifest = join(dir, 'package.json');
    if (existsSync(manifest)) {
      try {
        if (realpathSync(manifest) !== manifest) return fallback;
        const pkg = JSON.parse(readFileSync(manifest, 'utf8'));
        const manager = /^(npm|pnpm|yarn|bun)@/.exec(pkg.packageManager ?? '')?.[1]
          ?? managers.find(([lock]) => existsSync(join(dir, lock)))?.[1] ?? 'npm';
        let build = `${manager} run build`;
        if (!(typeof pkg.scripts?.build === 'string' && pkg.scripts.build.trim())) {
          const gulpfile = join(dir, 'gulpfile.js');
          if (!(pkg.devDependencies?.gulp || pkg.dependencies?.gulp) || realpathSync(gulpfile) !== gulpfile
            || !/(?:gulp\.task\(\s*['"]default['"]|exports\.default\s*=)/.test(readFileSync(gulpfile, 'utf8'))) return fallback;
          build = './node_modules/.bin/gulp';
        }
        const npmLock = ['package-lock.json', 'npm-shrinkwrap.json'].some(file => existsSync(join(dir, file)));
        const install = manager === 'npm' && npmLock ? 'npm ci' : `${manager} install`;
        const folder = JSON.stringify(relative(root, dir) || '.');
        return { command: build, action: `In ${folder}, use the project's supported toolchain to run ${install}, then ${build}. If the build emits a separate site, select its published HTML entry. Run tracegrove check again.` };
      } catch { return fallback; }
    }
    if (dir === root) break;
    dir = dirname(dir);
  }
  return fallback;
}
