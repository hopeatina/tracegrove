/** Hand-written report in Mochawesome's documented shape (Mocha and Cypress). */
export function mochawesomeReport(overrides: { version?: string | null; stats?: Record<string, number> } = {}) {
  const test = (title: string, state: string | undefined, extra: Record<string, unknown> = {}) =>
    ({ title, fullTitle: `Checkout ${title}`, timedOut: false, duration: 12, state, speed: 'fast', pass: state === 'passed', fail: state === 'failed',
      pending: state === 'pending', context: null, code: '', err: {}, uuid: `u-${title}`, parentUUID: 'p', isHook: false, skipped: false, ...extra });
  const hook = (title: string, state: string, extra: Record<string, unknown> = {}) => test(title, state, { isHook: true, uuid: `h-${title}`, ...extra });
  const report: Record<string, unknown> = {
    stats: { suites: 3, tests: 3, passes: 1, pending: 2, failures: 2, testsRegistered: 5, start: '2026-01-01T00:00:00.000Z', duration: 90, ...overrides.stats },
    results: [{ uuid: 'r', title: '', fullFile: '', file: '', beforeHooks: [], afterHooks: [], tests: [], root: true, suites: [
      { uuid: 's1', title: 'Checkout', file: 'cypress/e2e/checkout.cy.js', fullFile: '/abs/cypress/e2e/checkout.cy.js',
        beforeHooks: [hook('"before each" hook', 'passed')], afterHooks: [],
        tests: [test('pays', 'passed'), test('rejects card', 'failed', { err: { message: 'expected 1 to equal 2', estack: 'AssertionError' } }),
          test('todo', 'pending', { pending: true }), test('mystery', 'quarantined')],
        suites: [{ uuid: 's2', title: 'Nested', file: 'cypress/e2e/nested.cy.js', beforeHooks: [hook('"before all" hook', 'failed', { err: { message: 'boom' } })],
          afterHooks: [], tests: [test('never ran', undefined, { skipped: true })], suites: [] }] }] }],
    meta: { mocha: { version: '10.2.0' }, mochawesome: { options: {}, version: overrides.version === undefined ? '7.1.3' : overrides.version } } };
  if (overrides.version === null) delete (report.meta as Record<string, unknown>).mochawesome;
  return report;
}
