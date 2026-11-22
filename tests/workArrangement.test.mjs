import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveWorkArrangement } from '../src/lib/workArrangement.ts';

test('remote colleagues do not turn an office-only vacancy into a remote job', () => {
  assert.equal(deriveWorkArrangement('Office-based role. You will collaborate with remote teams across Europe.'), 'onsite');
  assert.equal(deriveWorkArrangement('Collaborate with remote teams across Europe.'), 'unknown');
});

test('remote working exclusions outrank positive remote phrases', () => {
  assert.equal(deriveWorkArrangement('Remote working is not available for this vacancy.'), 'onsite');
  assert.equal(deriveWorkArrangement('This role does not offer remote work.'), 'onsite');
  assert.equal(deriveWorkArrangement('This role is not fully remote.'), 'onsite');
});

test('genuinely remote and hybrid roles stay classified correctly', () => {
  assert.equal(deriveWorkArrangement('This position offers fully remote working in South Africa.'), 'remote');
  assert.equal(deriveWorkArrangement('Work from anywhere with our distributed team.'), 'remote');
  assert.equal(deriveWorkArrangement('Hybrid. Not fully remote, on-site onboarding required.'), 'hybrid');
});

test('negated hybrid and incidental distributed-team references do not imply hybrid or remote work', () => {
  assert.equal(deriveWorkArrangement('This is not a hybrid role. This position offers fully remote working in South Africa.'), 'remote');
  assert.equal(deriveWorkArrangement('You will collaborate with a distributed team across Europe.'), 'unknown');
  assert.equal(deriveWorkArrangement('This is not a hybrid role.'), 'unknown');
});

test('negated remote position is not classified as remote', () => {
  assert.equal(deriveWorkArrangement('This is not a remote position. Office attendance is required every day.'), 'onsite');
  assert.equal(deriveWorkArrangement('This is not a remote role.'), 'onsite');
  assert.equal(deriveWorkArrangement('This is a remote position.'), 'remote');
});
