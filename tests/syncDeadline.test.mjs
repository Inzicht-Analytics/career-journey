import test from 'node:test';
import assert from 'node:assert/strict';
import { withinDeadline, recordBoardFailure } from '../supabase/functions/sync-employer-jobs/deadline.ts';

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

test('provider failure is recorded before a status update that never resolves', async () => {
  const outcomes = [];
  const statusWrite = new Promise(() => {});
  const controller = new AbortController();
  // Match the handler's ordering: commit the failure outcome synchronously,
  // then await the best-effort database status update.
  recordBoardFailure(outcomes, 0, 'Example employer', 'Provider returned 503');
  const pendingWrite = withinDeadline(statusWrite, controller.signal);
  assert.deepEqual(outcomes[0], { employer: 'Example employer', count: 0, error: 'Provider returned 503' });
  controller.abort();
  await assert.rejects(pendingWrite, /time budget reached/);
  assert.equal(outcomes[0].error, 'Provider returned 503');
});

test('failure recording preserves other completed boards', () => {
  const outcomes = [{ employer: 'First employer', count: 12 }];
  recordBoardFailure(outcomes, 1, 'Second employer', 'Provider unavailable');
  assert.equal(outcomes[0].count, 12);
  assert.deepEqual(outcomes[1], { employer: 'Second employer', count: 0, error: 'Provider unavailable' });
});

test('already-aborted deadline observes an operation rejection', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    withinDeadline(Promise.reject(new Error('late provider failure')), controller.signal),
    /time budget reached/,
  );
  await new Promise(resolve => setImmediate(resolve));
});

test('deadline removes its listener immediately on cancellation', async () => {
  const controller = new AbortController();
  const { getEventListeners } = await import('node:events');
  const pending = withinDeadline(new Promise(() => {}), controller.signal);
  assert.equal(getEventListeners(controller.signal, 'abort').length, 1);
  controller.abort();
  await assert.rejects(pending, /time budget reached/);
  assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
});
