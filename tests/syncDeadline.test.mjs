import test from 'node:test';
import assert from 'node:assert/strict';
import { withinDeadline } from '../supabase/functions/sync-employer-jobs/deadline.ts';

test('deadline wrapper preserves a quick successful operation', async () => {
  const controller = new AbortController();
  assert.equal(await withinDeadline(Promise.resolve(42), controller.signal), 42);
});

test('deadline wrapper fails promptly when already aborted', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(withinDeadline(Promise.resolve(42), controller.signal), /time budget reached/);
});

test('deadline wrapper returns on abort without waiting for a slow database operation', async () => {
  const controller = new AbortController();
  const neverCompletes = new Promise(() => {});
  const result = withinDeadline(neverCompletes, controller.signal);
  controller.abort();
  await assert.rejects(result, /time budget reached/);
});

test('ordinary operation errors are preserved when budget has not expired', async () => {
  const controller = new AbortController();
  await assert.rejects(withinDeadline(Promise.reject(new Error('provider unavailable')), controller.signal), /provider unavailable/);
});
