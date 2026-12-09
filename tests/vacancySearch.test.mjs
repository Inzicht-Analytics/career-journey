import test from 'node:test';
import assert from 'node:assert/strict';
import { vacancyMatchesSearch, vacancyMatchesTargetRole } from '../src/lib/vacancySearch.ts';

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

test('target role filtering matches only the requested title families', () => {
  for (const title of ['Business Analyst', 'Technical Business Analyst', 'IT Analyst',
    'Systems Analyst', 'Product Owner', 'Technical Product Owner', 'Sr. Business Analyst',
    'Lead Technical BA', 'IT Analyst II', 'Senior Technical Product Owner',
    'Technical Business Analyst (Product Owner)', 'Senior IT Analyst / Systems Analyst']) {
    assert.equal(vacancyMatchesTargetRole(title), true, title);
  }
  for (const title of ['Backend Engineer', 'Technical Analyst', 'Product Manager',
    'Integration Analyst', 'Salesforce Business Analyst', 'Assistant to the Product Owner',
    'Business Analyst Recruiter', 'On-site Analyst', 'Business Analyst (Recruiter)',
    'Product Owner / Backend Engineer', 'Salesforce Business Analyst (Product Owner)', '']) {
    assert.equal(vacancyMatchesTargetRole(title), false, title);
  }
});
