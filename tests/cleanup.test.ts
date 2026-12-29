import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { cleanupExpectationDigest, signCleanupFollowup } from '../src/core/cleanupAttestation.ts';
import { checkCleanupFiles } from '../src/cli/cleanup.ts';

const roots: string[] = [];
afterEach(() => { for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true }); });
function scratch() { const root = mkdtempSync(join(tmpdir(), 'tracegrove-cleanup-direct-')); roots.push(root); return root; }

function fixture() {
  const root = scratch(); const keys = generateKeyPairSync('ed25519'); const now = Date.now();
  const expectation = { schemaVersion: 'workflow.cleanup-expectation/v1', scopeId: 'test', attemptId: 'attempt:1',
    workerId: 'worker:1', generation: 1, coordinationVersion: 1, effectIds: [], unresolvedEffectIds: [], resources: [],
    ownershipLedgerHeadDigest: 'sha256:' + 'c'.repeat(64) };
  const proof = signCleanupFollowup({ schemaVersion: 'workflow.cleanup-followup/v1', scopeId: expectation.scopeId,
    attemptId: expectation.attemptId, workerId: expectation.workerId, generation: expectation.generation,
    coordinationVersion: expectation.coordinationVersion, observerId: 'janitor',
    expectationDigest: cleanupExpectationDigest(expectation), observedAt: now, expiresAt: now + 30_000, evidence: [] }, 'key', keys.privateKey);
  const trust = { schemaVersion: 'workflow.cleanup-observers/v1', observers: [{ keyId: 'key', scopeId: expectation.scopeId,
    observerId: 'janitor', publicKeyPem: keys.publicKey.export({ type: 'spki', format: 'pem' }) }] };
  const paths = { proof: join(root, 'proof.json'), expectation: join(root, 'expectation.json'), trust: join(root, 'trust.json') };
  const write = (path: string, value: unknown) => writeFileSync(path, JSON.stringify(value));
  write(paths.proof, proof); write(paths.expectation, expectation); write(paths.trust, trust);
  return { paths, write, trust };
}

it('checks proof and expectation files directly and reports local-only integrity scope', () => {
  const { paths } = fixture();

  expect(checkCleanupFiles(paths.proof, paths.expectation, paths.trust)).toMatchObject({
    ok: true, validationScope: 'signature_and_expectation', hostedReleaseAdmitted: false,
    proofDigest: expect.stringMatching(/^sha256:[a-f0-9]{64}$/), resourceCount: 0, problems: [],
  });
});

it('returns a structured problem when an input file is missing', () => {
  const { paths } = fixture();
  rmSync(paths.proof);

  expect(checkCleanupFiles(paths.proof, paths.expectation, paths.trust)).toMatchObject({
    ok: false, proofDigest: null, resourceCount: null, problems: [expect.stringContaining('ENOENT')],
  });
});

it('returns a structured problem when an input file exceeds 4 MiB', () => {
  const { paths } = fixture();
  writeFileSync(paths.trust, Buffer.alloc(4 * 1024 * 1024 + 1));

  expect(checkCleanupFiles(paths.proof, paths.expectation, paths.trust)).toMatchObject({
    ok: false, proofDigest: null, resourceCount: null, problems: ['cleanup input exceeds 4 MiB'],
  });
});

it('returns a structured problem for malformed JSON', () => {
  const { paths } = fixture();
  writeFileSync(paths.proof, '{');

  const result = checkCleanupFiles(paths.proof, paths.expectation, paths.trust);
  expect(result).toMatchObject({ ok: false, proofDigest: null, resourceCount: null });
  expect(result.problems).toHaveLength(1);
  expect(result.problems[0]).toEqual(expect.any(String));
});

it('returns validation issues for an invalid trust document', () => {
  const { paths, write } = fixture();
  write(paths.trust, { schemaVersion: 'wrong', observers: [] });

  const result = checkCleanupFiles(paths.proof, paths.expectation, paths.trust);
  expect(result).toMatchObject({ ok: false, proofDigest: null, resourceCount: null });
  expect(result.problems.some(problem => problem.includes('schemaVersion'))).toBe(true);
});

it('rejects duplicate observer key IDs', () => {
  const { paths, write, trust } = fixture();
  write(paths.trust, { ...trust, observers: [trust.observers[0], trust.observers[0]] });

  expect(checkCleanupFiles(paths.proof, paths.expectation, paths.trust)).toMatchObject({
    ok: false, problems: ['cleanup observer key IDs must be unique'],
  });
});

it('returns a structured problem when a trusted observer key cannot be parsed', () => {
  const { paths, write } = fixture();
  write(paths.trust, { schemaVersion: 'workflow.cleanup-observers/v1', observers: [{
    keyId: 'key', scopeId: 'test', observerId: 'janitor', publicKeyPem: '-----BEGIN PUBLIC KEY-----invalid',
  }] });

  const result = checkCleanupFiles(paths.proof, paths.expectation, paths.trust);
  expect(result).toMatchObject({ ok: false, proofDigest: null, resourceCount: null });
  expect(result.problems).toHaveLength(1);
  expect(result.problems[0]).toEqual(expect.any(String));
});

it('returns a structured problem when proof verification rejects a signature', () => {
  const { paths, write } = fixture();
  const proof = JSON.parse(readFileSync(paths.proof, 'utf8')) as { signature: string };
  proof.signature = `${proof.signature.slice(0, -1)}${proof.signature.endsWith('A') ? 'B' : 'A'}`;
  write(paths.proof, proof);

  expect(checkCleanupFiles(paths.proof, paths.expectation, paths.trust)).toMatchObject({
    ok: false, proofDigest: null, resourceCount: null, problems: [expect.stringMatching(/signature|proof|cleanup/i)],
  });
});
