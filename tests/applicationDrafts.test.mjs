import test from 'node:test';
import assert from 'node:assert/strict';
import { createApplicationDrafts, suggestHighlights } from '../src/lib/applicationDrafts.ts';

test('suggests CV evidence for a technical product owner without adding advert-only claims', () => {
  const role = { title: 'Product Owner', company: 'Example', description: 'Own the roadmap and lead stakeholder reviews. Manage a £5m budget.' };
  const evidence = 'Led stakeholder reviews for the product roadmap.';
  const cv = 'Alex Smith\nExperience\nExample Studio, 2020–2024\n' + evidence;
  assert.deepEqual(suggestHighlights(cv, role), [evidence]);
  const drafts = createApplicationDrafts(cv, [evidence], role, 'Alex Smith');
  assert.ok(drafts.cv.includes(cv.slice(cv.indexOf('Experience'))));
  assert.ok(drafts.letter.includes('Product Owner position at Example'));
  assert.ok(drafts.letter.includes(evidence));
  assert.ok(!drafts.letter.includes('£5m'));
  assert.ok(drafts.letter.endsWith('Alex Smith'));
});

test('allows manual evidence when no terms match and preserves a CV with custom headings', () => {
  const role = { title: 'Consultant', company: '', description: '' };
  const cv = 'Custom heading\nDesigned customer account reconciliation processes.';
  assert.deepEqual(suggestHighlights(cv, role), []);
  assert.ok(createApplicationDrafts(cv, ['Designed customer account reconciliation processes.'], role, '').cv.startsWith(cv));
});
