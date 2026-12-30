import { expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NativeObservationSnapshot, exportImportedObservations, readImportedObservations } from '../src/imports/index.ts';
import { NativeReportFormat } from '../src/protocol/index.ts';
import { localScope } from '../src/core/corpus.ts';
import { mochawesomeReport } from './fixtures/mochawesomeReport.ts';
import { runCli } from './fixtures/cli.ts';

const open = (value: unknown) => NativeObservationSnapshot.fromBytes(Buffer.from(JSON.stringify(value)), { format: 'mochawesome_json', scope: localScope() });
const outcomes = (value: unknown) => Object.fromEntries(open(value).report.observations.map(o => [o.title, o.outcome]));

it('maps states, nesting, files, durations and hook failures', () => {
  const report = open(mochawesomeReport()).report;
  expect(report.format).toBe('mochawesome_json');
  expect(outcomes(mochawesomeReport())).toEqual({ pays: 'passed', 'rejects card': 'failed', todo: 'skipped', mystery: 'unknown',
    '"before all" hook': 'error', 'never ran': 'skipped' });
  const nested = report.observations.find(o => o.title === 'never ran')!;
  expect(nested.suite).toEqual(['Checkout', 'Nested']);
  expect(nested.source).toEqual({ file: 'cypress/e2e/nested.cy.js', line: null, column: null });
  const failed = report.observations.find(o => o.title === 'rejects card')!;
  expect(failed.durationMs).toBe(12); expect(failed.source?.file).toBe('cypress/e2e/checkout.cy.js');
  expect(failed.errorRefs).toHaveLength(1); expect(failed.errorRefs[0]!.digest.hex).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(report)).not.toContain('expected 1 to equal 2');
  expect(report.warnings).not.toContain('reported_totals_mismatch');
});

it('treats prototype-like states as unknown and lists only failed hooks', () => {
  const report = { stats: {}, results: [{ title: 'S', tests: [{ title: 'a', state: 'constructor' }, { title: 'b', state: '__proto__' }],
    beforeHooks: [{ title: 'h' }, { title: 'p', state: 'pending' }], afterHooks: [{ title: 'bad', state: 'failed' }] }] };
  expect(outcomes(report)).toEqual({ a: 'unknown', b: 'unknown', bad: 'error' });
});

it('takes the producer version from the report and never guesses it', () => {
  expect(open(mochawesomeReport()).report.producer).toEqual({ name: 'mochawesome', version: '7.1.3', basis: 'reported' });
  const missing = open(mochawesomeReport({ version: null })).report;
  expect(missing.producer.version).toBeNull(); expect(missing.warnings).toContain('producer_version_unavailable');
});

it('warns when stats disagree with the tests', () => {
  expect(open(mochawesomeReport({ stats: { passes: 5 } })).report.warnings).toContain('reported_totals_mismatch');
  expect(open(mochawesomeReport({ stats: { failures: 1 } })).report.warnings).toContain('reported_totals_mismatch');
});

it('refuses files that are not Mochawesome reports', () => {
  for (const bad of [{}, { stats: {}, suites: [] }, { config: {}, suites: [], errors: [], stats: { expected: 0, unexpected: 0, flaky: 0, skipped: 0 } }, [], 'x'])
    expect(() => open(bad)).toThrow('Native report could not be captured');
  expect(() => NativeObservationSnapshot.fromBytes(Buffer.from('<testsuites/>'), { format: 'mochawesome_json', scope: localScope() })).toThrow('Native report could not be captured');
  expect(() => NativeObservationSnapshot.fromBytes(Buffer.from(JSON.stringify(mochawesomeReport())), { format: 'playwright_json', scope: localScope() })).toThrow('Native report could not be captured');
});

it('round-trips through the archive and the CLI, and the schema lists the format', () => {
  const dir = mkdtempSync(join(tmpdir(), 'mocha-import-')), file = join(dir, 'mochawesome.json');
  writeFileSync(file, JSON.stringify(mochawesomeReport()));
  const snapshot = NativeObservationSnapshot.open({ file, format: 'mochawesome_json', scope: localScope() });
  exportImportedObservations(snapshot, join(dir, 'archive'));
  expect(readImportedObservations(join(dir, 'archive')).report).toEqual(snapshot.report);
  const cli = runCli(['import-observations', '--format', 'mochawesome_json', '--input', file, '--output', join(dir, 'cli')]);
  expect(cli.status, cli.stderr).toBe(0);
  expect(NativeReportFormat.options).toEqual(['playwright_json', 'junit_xml', 'mochawesome_json']);
  const help = runCli(['help'], false);
  expect(help.stdout + help.stderr).toContain('mochawesome_json');
});
