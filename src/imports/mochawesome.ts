import { z } from 'zod';
import { contentRef, emptyObservation, finishProjection, IMPORT_LIMITS, type NativeProjection } from './normalize.ts';
import { digestOfBytes, type ImportedObservation } from '../protocol/index.ts';

const Text = z.string().max(8192), Count = z.number().int().nonnegative().safe();
const Entry = z.object({ title: Text, uuid: Text.optional(), state: z.unknown().optional(), pending: z.unknown().optional(), skipped: z.unknown().optional(),
  duration: z.unknown().optional(), err: z.unknown().optional(), context: z.unknown().optional(), file: Text.nullish(), fullFile: Text.nullish() }).passthrough();
const Suite = z.object({ title: Text.optional(), file: Text.nullish(), fullFile: Text.nullish(),
  tests: z.array(Entry).max(20000).default([]), beforeHooks: z.array(Entry).max(20000).default([]), afterHooks: z.array(Entry).max(20000).default([]),
  suites: z.array(z.unknown()).max(20000).default([]) }).passthrough();
const Report = z.object({ stats: z.object({}).passthrough(), results: z.array(z.unknown()).max(20000),
  meta: z.object({ mochawesome: z.object({ version: z.unknown().optional() }).passthrough().optional() }).passthrough().optional() }).passthrough();
const STATES = new Map<string, ImportedObservation['outcome']>([['passed', 'passed'], ['failed', 'failed'], ['pending', 'skipped'], ['skipped', 'skipped']]);
const present = (value: unknown) => value !== undefined && value !== null && !(typeof value === 'object' && !Object.keys(value as object).length) && value !== '';

/** Mochawesome JSON (Mocha and Cypress). Hooks are not tests: only a failed hook is kept, as an error. */
export function normalizeMochawesome(bytes: Buffer): NativeProjection {
  const report = Report.parse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  const source = digestOfBytes(bytes), reportedVersion = report.meta?.mochawesome?.version;
  const version = typeof reportedVersion === 'string' && reportedVersion.trim() && reportedVersion.length <= 8192 ? reportedVersion : null;
  const result: NativeProjection = { observations: [], attachments: [], globalErrorRefs: [], reportedTotals: {}, warnings: ['retry_history_not_guaranteed'],
    producer: { name: 'mochawesome', version, basis: 'reported' } };
  for (const [key, value] of Object.entries(report.stats)) if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) result.reportedTotals[key] = value;
  const counts = { passed: 0, failed: 0, skipped: 0, tests: 0, hookFailures: 0 }, ids = new Set<string>(); let nodes = 0;
  const state = (entry: z.infer<typeof Entry>): ImportedObservation['outcome'] => {
    if (typeof entry.state === 'string') return STATES.get(entry.state) ?? 'unknown';
    if (entry.state === undefined || entry.state === null) return entry.pending === true || entry.skipped === true ? 'skipped' : 'unknown';
    return 'unknown';
  };
  const add = (entry: z.infer<typeof Entry>, pointer: string, ancestry: string[], file: string | null, hook: boolean) => {
    if (result.observations.length >= IMPORT_LIMITS.observations) throw new Error('native report attempts');
    let outcome = state(entry);
    if (hook) { if (outcome !== 'failed') return; outcome = 'error'; counts.hookFailures++; }
    else {
      counts.tests++; if (outcome === 'passed' || outcome === 'failed' || outcome === 'skipped') counts[outcome]++;
      if (entry.uuid) { if (ids.has(entry.uuid)) result.warnings.push('duplicate_reported_test_id'); ids.add(entry.uuid); }
    }
    const row = emptyObservation(pointer, entry.title, ancestry, source), own = entry.file ?? entry.fullFile ?? file;
    const duration = typeof entry.duration === 'number' && Number.isFinite(entry.duration) && entry.duration >= 0 ? entry.duration : null;
    Object.assign(row, { kind: 'testcase_summary', reportedTestId: entry.uuid ?? null, outcome, durationMs: duration,
      source: own ? { file: own, line: null, column: null } : null,
      errorRefs: present(entry.err) ? [contentRef(`${pointer}/err`, entry.err)] : [],
      detailRefs: present(entry.context) ? [contentRef(`${pointer}/context`, entry.context)] : [] });
    result.observations.push(row);
  };
  const walk = (raw: unknown, pointer: string, parents: string[], inheritedFile: string | null) => {
    if (parents.length >= IMPORT_LIMITS.depth || ++nodes > IMPORT_LIMITS.nodes) throw new Error('native report depth');
    const suite = Suite.parse(raw), ancestry = suite.title ? [...parents, suite.title] : parents, file = suite.file ?? suite.fullFile ?? inheritedFile;
    suite.beforeHooks.forEach((entry, i) => add(entry, `${pointer}/beforeHooks/${i}`, ancestry, file, true));
    suite.tests.forEach((entry, i) => add(entry, `${pointer}/tests/${i}`, ancestry, file, false));
    suite.suites.forEach((child, i) => walk(child, `${pointer}/suites/${i}`, ancestry, file));
    suite.afterHooks.forEach((entry, i) => add(entry, `${pointer}/afterHooks/${i}`, ancestry, file, true));
  };
  report.results.forEach((suite, i) => walk(suite, `/results/${i}`, [], null));
  const expected: Record<string, number> = { passes: counts.passed, failures: counts.failed + counts.hookFailures, pending: counts.skipped, testsRegistered: counts.tests };
  if (Object.entries(expected).some(([key, count]) => key in result.reportedTotals && result.reportedTotals[key] !== count)) result.warnings.push('reported_totals_mismatch');
  return finishProjection(result);
}
