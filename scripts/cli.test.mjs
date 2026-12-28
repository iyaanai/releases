// node --test "scripts/*.test.mjs" (ADR-075)
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkRun, describeRequest } from './cli.mjs';

const run = {
  repository: { full_name: 'iyaanai/deploy' },
  path: '.github/workflows/release-windows.yml',
  event: 'push',
  head_branch: 'v1.1.0',
  status: 'completed',
  conclusion: 'success',
};

test('takes a build only from the release workflow’s run for this version’s tag', () => {
  assert.doesNotThrow(() => checkRun(run, '1.1.0'));
  assert.doesNotThrow(() => checkRun({ ...run, status: 'in_progress', conclusion: null }, '1.1.0'));
  for (const [change, reason] of [
    [{ repository: { full_name: 'someone/deploy' } }, /ran in someone\/deploy/],
    [{ path: '.github/workflows/integration.yml' }, /another workflow/],
    [{ event: 'workflow_dispatch', head_branch: 'main' }, /not the tag v1\.1\.0/],
    [{ head_branch: 'v1.0.0' }, /not the tag v1\.1\.0/],
    [{ conclusion: 'failure' }, /ended as failure/],
    [{ conclusion: 'cancelled' }, /ended as cancelled/],
  ]) {
    assert.throws(() => checkRun({ ...run, ...change }, '1.1.0'), reason);
  }
});

test('says what the owner is asked to approve, and refuses a request that isn’t shaped like one', () => {
  const asked = { version: '1.1.0-beta.1', runId: '123456', sha256: 'a'.repeat(64) };
  const text = describeRequest(asked).join('\n');
  assert.match(text, /1\.1\.0-beta\.1/);
  assert.match(text, /iyaanai\/deploy\/actions\/runs\/123456/);
  for (const change of [{ version: '1.1.0; rm -rf ~' }, { version: '1.1' }, { runId: '1/../2' }, { runId: '' }, { sha256: 'A'.repeat(64) }]) {
    assert.throws(() => describeRequest({ ...asked, ...change }));
  }
});
