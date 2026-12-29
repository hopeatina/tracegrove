import { availableParallelism } from 'node:os';
import { relative } from 'node:path';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';

/** Seconds the slowest files take on a GitHub runner; every other file counts as 5. Only a hint for sharing the files out:
 *  a file missing here, or a stale number, still runs, just on a less even share. */
const SECONDS: Record<string, number> = {
  'tests/growPageCards.test.ts': 115, 'tests/growPageWords.test.ts': 113, 'tests/try.test.ts': 112, 'tests/growPageLeaves.test.ts': 100,
  'tests/growPageBranches.test.ts': 98, 'tests/growEvidence.test.ts': 88, 'tests/uiKnotNames.test.ts': 86, 'tests/growDrawer.test.ts': 84,
  'tests/growPageModes.test.ts': 82, 'tests/regression-execution.test.ts': 45, 'tests/local-scenario-activation.test.ts': 42,
  'tests/reviewed-revision.test.ts': 34, 'tests/scenario-activation.test.ts': 23, 'tests/workflow-proof.test.ts': 21,
  'tests/typed-authoring.test.ts': 19, 'tests/cliErrors.test.ts': 18, 'tests/workflow-knowledge.test.ts': 17,
  'tests/ui-navigation.test.ts': 17, 'tests/card.test.ts': 16,
};

/** Runs the slowest files first, so none is left running alone at the end, and gives each `--shard` an even share of the time. */
class BySeconds extends BaseSequencer {
  private seconds(file: TestSpecification) { return SECONDS[this.path(file)] ?? 5; }
  private path(file: TestSpecification) { return relative(this.ctx.config.root, file.moduleId).replaceAll('\\', '/'); }
  override async sort(files: TestSpecification[]) {
    return [...files].sort((a, b) => this.seconds(b) - this.seconds(a) || (this.path(a) < this.path(b) ? -1 : 1));
  }
  override async shard(files: TestSpecification[]) {
    const { index, count } = this.ctx.config.shard!;
    const shares = Array.from({ length: count }, () => ({ seconds: 0, files: [] as TestSpecification[] }));
    for (const file of await this.sort(files)) {
      const least = shares.reduce((a, b) => (b.seconds < a.seconds ? b : a));
      least.seconds += this.seconds(file); least.files.push(file);
    }
    return shares[index - 1]!.files;
  }
}

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.mjs', 'conformance/**/*.test.ts'],
    exclude: ['conformance/django/**'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    pool: 'forks',
    sequence: { sequencer: BySeconds },
    // Vitest leaves one CPU free. These tests spend much of their time waiting on a browser or a child process, so CI uses
    // every CPU, and a two-CPU machine still runs two files at once.
    maxWorkers: Math.max(2, availableParallelism() - (process.env.CI ? 0 : 1)),
  },
});
