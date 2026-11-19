import test from 'node:test';
import assert from 'node:assert/strict';
import { assessFit } from '../src/lib/scoring.ts';

const base = {
  id: 'test-1',
  title: 'Senior Technical Business Analyst',
  company: 'Example employer',
  sourceUrl: '',
  location: 'South Africa - remote',
  description: 'Own API integrations, SQL data mapping, REST, JSON, technical specifications, UAT, stakeholder workshops and requirements.',
  workArrangement: 'remote',
  employmentType: 'permanent',
  seniority: 'Senior',
  industry: 'financial services',
  salaryMin: 85000,
  salaryMax: 85000,
  salaryCurrency: 'ZAR',
  salaryPeriod: 'month',
  status: 'saved',
  notes: '',
  createdAt: '2026-11-19T00:00:00.000Z',
  updatedAt: '2026-11-19T00:00:00.000Z',
};

test('Salesforce BA specialist is ranked below comparable Technical BA', () => {
  const technical = assessFit(base);
  const salesforce = assessFit({ ...base, title: 'Salesforce Business Analyst' });
  assert.ok(salesforce.total < technical.total, 'specialist BA should not outrank a technical BA for identical responsibilities');
  assert.ok(salesforce.dimensions.find(x => x.key === 'role').caveat?.includes('Salesforce-specific'));
  assert.ok(salesforce.flags.some(flag => flag.includes('Salesforce-specialist')));
});

test('Technical BA with Salesforce integration work is not treated as Salesforce specialist', () => {
  const technical = assessFit({ ...base, title: 'Senior Technical Business Analyst - Salesforce integrations' });
  assert.ok(!technical.flags.some(flag => flag.includes('Salesforce-specialist')));
});

test('reordered Business Analyst (Technical) title remains Technical BA', () => {
  const technical = assessFit({ ...base, title: 'Senior Business Analyst (Technical) — Salesforce integrations' });
  assert.ok(!technical.flags.some(flag => flag.includes('Salesforce-specialist')));
});

test('Salesforce mentioned in description alone does not imply a specialist BA role', () => {
  const technical = assessFit({ ...base, description: base.description + ' Salesforce CRM is one system among many.' });
  assert.ok(!technical.flags.some(flag => flag.includes('Salesforce-specialist')));
});

test('Salary and remote-market scoring weights remain unchanged', () => {
  const scored = assessFit(base);
  assert.equal(scored.dimensions.reduce((sum, d) => sum + d.weight, 0), 100);
  assert.equal(scored.dimensions.find(d => d.key === 'salary').weight, 20);
  assert.equal(scored.dimensions.find(d => d.key === 'market').weight, 15);
});
