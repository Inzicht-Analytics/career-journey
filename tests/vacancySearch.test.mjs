import test from 'node:test';
import assert from 'node:assert/strict';
import { vacancyMatchesSearch } from '../src/lib/vacancySearch.ts';

test('vacancy search finds terms across fields regardless of case and order', () => {
  const vacancy = { title: 'Lead Technical BA', employer_name: 'Example employer', location: 'London', description: 'SQL and APIs' };
  assert.equal(vacancyMatchesSearch(vacancy, '  sql   LONDON technical '), true);
  assert.equal(vacancyMatchesSearch(vacancy, 'technical Salesforce'), false);
});

test('vacancy search handles blank queries and missing advert details', () => {
  const vacancy = { title: 'Principal Analyst', employer_name: 'Example employer', location: null, description: null };
  assert.equal(vacancyMatchesSearch(vacancy, '  '), true);
  assert.equal(vacancyMatchesSearch(vacancy, 'null'), false);
});
