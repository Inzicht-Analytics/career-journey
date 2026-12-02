import test from 'node:test';
import assert from 'node:assert/strict';
import { followUpState, parseFollowUpInput, toLocalFollowUpInput } from '../src/lib/followUps.ts';

test('follow-ups use local calendar boundaries rather than UTC or elapsed hours', () => {
  const now = new Date(2026, 11, 2, 12);
  const evaluate = date => followUpState({ status: 'applied', followUpAt: date.toISOString() }, now);
  assert.equal(evaluate(new Date(2026, 11, 1, 23, 59)), 'overdue');
  assert.equal(evaluate(new Date(2026, 11, 2)), 'today');
  assert.equal(evaluate(new Date(2026, 11, 2, 23, 59)), 'today');
  assert.equal(evaluate(new Date(2026, 11, 3)), 'upcoming');
});

test('closed opportunities and missing or invalid dates do not count as follow-ups', () => {
  const now = new Date(2026, 11, 2, 12);
  for (const status of ['archived', 'withdrawn', 'rejected']) {
    assert.equal(followUpState({ status, followUpAt: now.toISOString() }, now), null);
  }
  for (const followUpAt of [null, 'invalid']) {
    assert.equal(followUpState({ status: 'applied', followUpAt }, now), null);
  }
});

test('local date inputs round-trip and clearing removes the follow-up', () => {
  const local = '2026-12-02T17:30';
  const timestamp = parseFollowUpInput(local, null);
  assert.equal(timestamp, new Date(2026, 11, 2, 17, 30).toISOString());
  assert.equal(toLocalFollowUpInput(timestamp), local);
  assert.equal(parseFollowUpInput('', timestamp), null);
  assert.equal(toLocalFollowUpInput(null), '');
  assert.equal(toLocalFollowUpInput('invalid'), '');
  assert.throws(() => parseFollowUpInput('invalid', null), /valid follow-up/);
  assert.throws(() => parseFollowUpInput('2026-02-31T17:30', null), /valid follow-up/);
});

test('saving unrelated edits preserves an existing timestamp with sub-minute precision', () => {
  const previous = new Date(2026, 11, 2, 17, 30, 52, 125).toISOString();
  assert.equal(parseFollowUpInput(toLocalFollowUpInput(previous), previous), previous);
});
