import test from 'node:test';
import assert from 'node:assert/strict';
import { assessFit, matchesTechnicalBusinessAnalysis } from '../src/lib/scoring.ts';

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

test('Junior BA mentioning senior colleagues scores as junior, not senior', () => {
  const role = assessFit({
    ...base,
    title: 'Junior Business Analyst',
    seniority: 'Junior',
    description: 'Assist senior business analysts with requirements, UAT and documentation.',
  });
  const seniority = role.dimensions.find(d => d.key === 'seniority');
  assert.ok(seniority);
  assert.ok(seniority.score <= 25, 'Junior role must not score like a Senior role');
  assert.ok(seniority.caveat?.includes('below your preferred'));
});

test('Explicit Senior Technical BA role retains expected seniority score', () => {
  const role = assessFit(base);
  assert.equal(role.dimensions.find(d => d.key === 'seniority').score, 90);
});

test('hybrid posting saying not fully remote is not rated as remote', () => {
  const result = assessFit({
    ...base,
    workArrangement: 'hybrid',
    description: 'This hybrid position is not fully remote.',
  });
  const market = result.dimensions.find(d => d.key === 'market');
  assert.ok(market);
  assert.ok(market.score < 60, 'Hybrid should not get the remote preference score');
  assert.match(market.evidence[0], /Hybrid/);
  assert.ok(result.flags.some(flag => /Hybrid arrangement/.test(flag)));
});

test('remote posting remains remote when arrangement explicitly confirms it', () => {
  const result = assessFit({
    ...base,
    workArrangement: 'remote',
    description: 'Distributed team with API and SQL requirements.',
  });
  const market = result.dimensions.find(d => d.key === 'market');
  assert.ok(market.score >= 95);
  assert.match(market.evidence[0], /Remote/);
});

test('Salary and remote-market scoring weights remain unchanged', () => {
  const scored = assessFit(base);
  assert.equal(scored.dimensions.reduce((sum, d) => sum + d.weight, 0), 100);
  assert.equal(scored.dimensions.find(d => d.key === 'salary').weight, 20);
  assert.equal(scored.dimensions.find(d => d.key === 'market').weight, 15);
});

test('technical skills must match whole terms rather than substrings', () => {
  const result = assessFit({ ...base, description: 'Interested in capital markets.', industry: '', title: 'Analyst' });
  const technical = result.dimensions.find(d => d.key === 'technical');
  assert.ok(technical);
  assert.ok(!technical.evidence.includes('api'));
  assert.ok(!technical.evidence.includes('rest'));
  assert.equal(technical.score, 25);
});

test('structured Lever ZAR annual salary maps into the preferred monthly band', () => {
  const result = assessFit({ ...base, salaryMin: 840000, salaryMax: 1080000, salaryCurrency: 'ZAR', salaryPeriod: 'year' });
  const salary = result.dimensions.find(d => d.key === 'salary');
  assert.equal(salary.score, 100);
  assert.match(salary.evidence[0], /overlaps/);
});

test('unsupported or absent salary information remains neutral', () => {
  const missing = assessFit({ ...base, salaryMin: null, salaryMax: null, salaryPeriod: 'unknown' });
  const unsupported = assessFit({ ...base, salaryMin: 100000, salaryMax: 120000, salaryCurrency: 'GBP', salaryPeriod: 'year' });
  assert.equal(missing.dimensions.find(d => d.key === 'salary').score, 50);
  assert.equal(unsupported.dimensions.find(d => d.key === 'salary').score, 50);
});

test('negated hybrid description does not regain hybrid score', () => {
  const result = assessFit({ ...base, workArrangement: 'unknown', location: 'Johannesburg', description: 'This is not a hybrid role. Office attendance required.' });
  const market = result.dimensions.find(d => d.key === 'market');
  assert.ok(market);
  assert.match(market.evidence[0], /not established/);
  assert.ok(!result.flags.some(flag => /Hybrid arrangement/.test(flag)));
});

test('explicit hybrid arrangement remains authoritative despite wording', () => {
  const result = assessFit({ ...base, workArrangement: 'hybrid', description: 'Not a hybrid role.' });
  assert.match(result.dimensions.find(d => d.key === 'market').evidence[0], /Hybrid/);
});

test('negated remote role is not scored as remote when arrangement is unknown', () => {
  const role = assessFit({
    ...base,
    workArrangement: 'unknown',
    location: 'Johannesburg',
    description: 'This is not a hybrid role. This is not a remote role. Office attendance is required.',
  });
  const market = role.dimensions.find(d => d.key === 'market');
  assert.equal(market.score, 20);
  assert.match(market.evidence[0], /not established/);
});

test('explicit remote and hybrid classifications stay authoritative', () => {
  for (const arrangement of ['remote', 'hybrid']) {
    const role = assessFit({ ...base, workArrangement: arrangement, description: 'This is not a remote role.' });
    const market = role.dimensions.find(d => d.key === 'market');
    assert.match(market.evidence[0], arrangement === 'remote' ? /Remote work indicated/ : /Hybrid work indicated/);
  }
});

test('target role titles outrank generic analyst titles with identical duties', () => {
  const generic = assessFit({ ...base, title: 'Senior Business Analyst' });
  const genericRole = generic.dimensions.find(d => d.key === 'role');
  for (const title of [
    'Senior Technical Business Analyst',
    'Senior Technical BA',
    'Senior Business Analyst (Technical)',
    'Senior Business Systems Analyst',
    'Senior IT Business Analyst',
    'Senior Technical Product Analyst',
  ]) {
    const result = assessFit({ ...base, title });
    const role = result.dimensions.find(d => d.key === 'role');
    assert.ok(role.score > genericRole.score, title);
    assert.match(role.evidence[0], /target role family/);
  }
});

test('explicit Salesforce platform roles retain the specialist penalty with target-like titles', () => {
  const specialist = assessFit({ ...base, title: 'Senior Salesforce Technical Business Analyst' });
  const role = specialist.dimensions.find(d => d.key === 'role');
  assert.ok(role.score <= 40);
  assert.match(role.caveat, /Salesforce-specific/);
});

test('contract and permanent roles with the same vacancy details score equally', () => {
  assert.deepEqual(assessFit({ ...base, employmentType: 'contract' }), assessFit(base));
});

test('short target titles carry role evidence when the advert has no duties', () => {
  const target = assessFit({ ...base, title: 'Principal Technical BA', description: '' });
  const generic = assessFit({ ...base, title: 'Principal Analyst', description: '' });
  assert.equal(target.dimensions[0].score, 90);
  assert.equal(generic.dimensions[0].score, 30);
  assert.match(target.dimensions[0].evidence[1], /Limited role-specific language/);
});

test('Business Analyst - Salesforce is treated as a platform specialist', () => {
  const result = assessFit({ ...base, title: 'Lead Business Analyst - Salesforce' });
  assert.ok(result.flags.some(flag => flag.includes('Salesforce-specialist')));
});

test('salary outside the preferred band reduces salary alignment without excluding the role', () => {
  for (const [salaryMin, expected] of [[35000, 50], [100000, 75]]) {
    const result = assessFit({ ...base, salaryMin, salaryMax: null });
    assert.equal(result.dimensions.find(d => d.key === 'salary').score, expected);
    assert.ok(result.total > 0);
  }
});

test('unknown details and unsupported ZAR salary periods are reported for review', () => {
  const result = assessFit({
    ...base,
    title: 'Analyst',
    location: '',
    description: '',
    industry: '',
    seniority: '',
    employmentType: 'unknown',
    workArrangement: 'unknown',
    salaryPeriod: 'hour',
  });
  assert.equal(result.dimensions.find(d => d.key === 'salary').score, 50);
  assert.ok(result.flags.some(flag => flag.includes('Employment type is not specified')));
});

test('Technical BA discovery requires a target title or adjacent title with relevant evidence', () => {
  const evidence = 'Gather requirements, write user stories, and map data for API integrations.';
  assert.equal(matchesTechnicalBusinessAnalysis('Senior Technical Business Analyst', null), true);
  assert.equal(matchesTechnicalBusinessAnalysis('Business Systems Analyst', null), true);
  assert.equal(matchesTechnicalBusinessAnalysis('Senior Business Analyst', evidence), true);
  assert.equal(matchesTechnicalBusinessAnalysis('Business Analyst', 'Gather business requirements for operations.'), false);
  assert.equal(matchesTechnicalBusinessAnalysis('Technical Analyst', 'Maintain REST APIs and troubleshoot SQL.'), false);
  assert.equal(matchesTechnicalBusinessAnalysis('Backend Engineer', evidence), false);
  assert.equal(matchesTechnicalBusinessAnalysis('Salesforce Business Analyst', evidence), false);
});
