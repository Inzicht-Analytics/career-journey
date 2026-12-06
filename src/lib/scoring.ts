import type { Opportunity } from '../types/opportunity';

export const scoreWeights = [
  { key: 'role', label: 'Responsibilities & role alignment', weight: 20 },
  { key: 'technical', label: 'Technical skills & experience', weight: 20 },
  { key: 'industry', label: 'Industry experience', weight: 10 },
  { key: 'seniority', label: 'Seniority', weight: 15 },
  { key: 'market', label: 'Market & remote suitability', weight: 15 },
  { key: 'salary', label: 'Salary alignment', weight: 20 },
] as const;

export interface ScoreDimension {
  key: string;
  label: string;
  weight: number;
  score: number;
  evidence: string[];
  caveat?: string;
}

export interface FitAssessment {
  total: number;
  dimensions: ScoreDimension[];
  flags: string[];
  summary: string;
}

const roleTerms = ['business analyst', 'technical analyst', 'business systems', 'systems analyst', 'technical product', 'requirements', 'functional specification', 'process analysis', 'stakeholder'];
const targetRoleTitle = /\b(?:technical business analyst|technical ba|business systems analyst|systems integration analyst|it business analyst|technical product analyst|business analyst\s*\(?technical\)?|business analyst\s*[-–—:]\s*technical)\b/i;
const salesforceRoleTitle = /\bsalesforce\b.*\b(?:business analyst|ba|functional consultant|functional analyst|administrator|consultant)\b/i;
const technicalTerms = ['api', 'rest', 'json', 'xml', 'sql', 'postgres', 'integration', 'postman', 'jira', 'agile', 'gherkin', 'uat', 'testing', 'technical specification', 'data mapping', 'crm'];
const industryTerms = ['fintech', 'wealth', 'financial services', 'banking', 'payments', 'saas', 'crm', 'investment', 'insurance'];
const southAfricaTerms = ['south africa', 'south african', 'za-based', 'africa', 'worldwide', 'global', 'anywhere', 'emea', 'europe', 'united kingdom', 'uk'];

function matches(text: string, terms: string[]) {
  const lower = text.toLowerCase();
  return terms.filter(term => {
    const escaped = term.replace(/[^a-z0-9 ]/gi, char => '\\' + char);
    return new RegExp('(?:^|[^a-z0-9])' + escaped + '(?=$|[^a-z0-9])', 'i').test(lower);
  });
}

function ratioScore(hits: number, total: number, floor = 25) {
  if (!total) return 50;
  return Math.min(100, Math.round(floor + (hits / total) * (100 - floor)));
}

function monthlyZar(value: number, currency: string, period: string): number | null {
  if (currency.toUpperCase() !== 'ZAR') return null;
  if (period === 'month') return value;
  if (period === 'year') return value / 12;
  return null;
}

function isSalesforceSpecialist(title: string, targetTitle: boolean): boolean {
  return salesforceRoleTitle.test(title)
    || (!targetTitle && /\b(?:business analyst|ba|functional consultant|functional analyst|administrator|consultant)\b.*\bsalesforce\b/i.test(title));
}

export function matchesTechnicalBusinessAnalysis(title: string, description: string | null): boolean {
  const targetTitle = targetRoleTitle.test(title);
  if (isSalesforceSpecialist(title, targetTitle)) return false;
  if (targetTitle) return true;

  const adjacentTitle = /\b(?:business analyst|systems analyst|technical analyst|functional analyst|integration analyst)\b/i;
  const analysisEvidence = /\b(?:requirements gathering|gather(?:ing|s)? requirements|elicit(?:ing|s)? requirements|business requirements|functional specifications?|process mapping|data mapping|user stories)\b/i;
  const technicalEvidence = /\b(?:apis?|rest|sql|integrations?|technical specifications?)\b/i;
  const text = description ?? '';
  return adjacentTitle.test(title) && analysisEvidence.test(text) && technicalEvidence.test(text);
}

export function assessFit(job: Opportunity): FitAssessment {
  const text = [job.title, job.description, job.industry, job.seniority].join(' ').toLowerCase();
  const roleHits = matches(text, roleTerms);
  const techHits = matches(text, technicalTerms);
  const industryHits = matches(text, industryTerms);
  const targetTitle = targetRoleTitle.test(job.title);
  const salesforceSpecialistTitle = isSalesforceSpecialist(job.title, targetTitle);
  const dimensions: ScoreDimension[] = [];

  const responsibilityScore = ratioScore(roleHits.length, 5, 30);
  const roleScore = targetTitle ? Math.max(responsibilityScore, 90) : Math.min(responsibilityScore, 85);
  const roleEvidence = roleHits.length ? roleHits : ['Limited role-specific language found; review the responsibilities manually.'];
  const technicalScore = ratioScore(techHits.length, 7, 25);
  dimensions.push({
    key: 'role', label: 'Responsibilities & role alignment', weight: 20,
    score: salesforceSpecialistTitle ? Math.min(roleScore, 40) : roleScore,
    evidence: targetTitle && !salesforceSpecialistTitle
      ? ['Title matches a target role family.', ...roleEvidence]
      : roleEvidence,
    caveat: salesforceSpecialistTitle
      ? 'Salesforce-specific Business Analyst role: platform-focused requirements are not equivalent to general Technical BA responsibilities.'
      : undefined,
  });
  dimensions.push({
    key: 'technical', label: 'Technical skills & experience', weight: 20,
    score: salesforceSpecialistTitle ? Math.min(technicalScore, 65) : technicalScore,
    evidence: techHits.length ? techHits : ['No strong technical keyword matches detected.'],
    caveat: salesforceSpecialistTitle
      ? 'Check for hands-on API, SQL, system integration and technical specification ownership; Salesforce platform expertise may be required.'
      : undefined,
  });
  dimensions.push({
    key: 'industry', label: 'Industry experience', weight: 10,
    score: ratioScore(industryHits.length, 3, 35),
    evidence: industryHits.length ? industryHits : ['Industry alignment is unclear from the advert text.'],
  });

  // Respect explicit role level before using descriptions that may mention a supervisor.
  const explicitSeniority = [job.title, job.seniority].join(' ').toLowerCase();
  const belowTarget = /\b(junior|graduate|entry.level|intern|trainee)\b/.test(explicitSeniority);
  const targetLevel = /\b(senior|lead|principal)\b/.test(explicitSeniority);
  const managerLevel = /\b(manager|head of)\b/.test(explicitSeniority);
  const descriptionLevel = /\b(senior|lead|principal)\b/.test(job.description.slice(0, 1200).toLowerCase());
  dimensions.push({
    key: 'seniority', label: 'Seniority', weight: 15,
    score: belowTarget ? 10 : targetLevel ? 90 : managerLevel ? 55 : descriptionLevel ? 65 : 45,
    evidence: belowTarget ? ['Role title or classification indicates a junior/entry-level position.']
      : targetLevel || managerLevel ? ['Explicit seniority level found in the title or classification.']
        : descriptionLevel ? ['Seniority appears only in the description; verify the role level.'] : ['No seniority level was detected.'],
    caveat: belowTarget ? 'This role is below your preferred Senior, Lead or Principal seniority.' : undefined,
  });

  const arrangement = job.workArrangement.toLowerCase();
  const locationText = [job.location, job.description.slice(0, 1600)].join(' ').toLowerCase();
  // Explicit ATS/work-arrangement classification outranks incidental description text.
  // In particular, "hybrid; not fully remote" must never be graded as remote.
  const knownRemote = arrangement === 'remote';
  const knownHybrid = arrangement === 'hybrid';
  const knownOnsite = arrangement === 'onsite';
  const remoteExcluded = /\b(?:not (?:an? )?(?:fully )?remote(?: position| role)?|no remote|does not offer remote|remote (?:work|working) (?:is )?not (?:available|allowed|offered))\b/.test(locationText);
  const hybridNegated = /\b(?:not|no|without)\s+(?:a\s+)?hybrid\b|\bhybrid\s+(?:work(?:ing)?\s+)?(?:is\s+)?not\s+(?:available|offered|allowed)\b/.test(locationText);
  const hybrid = knownHybrid || (!knownRemote && !knownOnsite && !hybridNegated && /\bhybrid\b/.test(locationText));
  const remote = knownRemote || (!knownHybrid && !knownOnsite && !hybrid && !remoteExcluded
    && /\b(?:fully remote|remote-first|remote work|remote role|work from anywhere)\b/.test(locationText));
  const eligibleRegion = matches(locationText, southAfricaTerms).length > 0;
  let marketScore = remote ? 95 : hybrid ? 35 : 20;
  if (eligibleRegion) marketScore = Math.min(100, marketScore + 5);
  dimensions.push({
    key: 'market', label: 'Market & remote suitability', weight: 15,
    score: marketScore,
    evidence: [
      remote ? 'Remote work indicated.' : hybrid ? 'Hybrid work indicated; confirm whether it becomes fully remote after onboarding.' : 'Remote eligibility is not established.',
      eligibleRegion ? 'Advert mentions a potentially relevant international / South African market.' : 'South Africa hiring eligibility is not confirmed.',
    ],
  });

  const salaryValues = [job.salaryMin, job.salaryMax].filter((n): n is number => n !== null && Number.isFinite(n));
  let salaryScore = 50;
  let salaryEvidence = 'Salary not provided; score is neutral until verified.';
  let salaryCaveat: string | undefined;
  if (salaryValues.length) {
    const converted = salaryValues.map(value => monthlyZar(value, job.salaryCurrency, job.salaryPeriod));
    if (converted.some(value => value === null)) {
      salaryCaveat = 'Non-ZAR salary conversion is not automated yet. Confirm currency, pay period, tax basis and hours.';
      salaryEvidence = 'Salary captured but not directly comparable to the ZAR monthly target.';
    } else {
      const low = Math.min(...converted as number[]);
      const high = Math.max(...converted as number[]);
      if (high >= 70000 && low <= 90000) {
        salaryScore = 100;
        salaryEvidence = 'Advertised range overlaps the R70,000–R90,000 monthly target.';
      } else if (high < 70000) {
        salaryScore = Math.max(10, Math.round((high / 70000) * 100));
        salaryEvidence = 'Advertised range is below the preferred monthly target; it remains eligible for consideration.';
      } else {
        salaryScore = 75;
        salaryEvidence = 'Advertised range is above the preferred band.';
      }
    }
  }
  dimensions.push({
    key: 'salary', label: 'Salary alignment', weight: 20,
    score: salaryScore, evidence: [salaryEvidence], caveat: salaryCaveat,
  });

  const total = Math.round(dimensions.reduce((sum, item) => sum + item.score * item.weight, 0) / 100);
  const flags: string[] = [];
  if (salesforceSpecialistTitle) flags.push('Salesforce-specialist Business Analyst title: lower priority than general Technical Business Analyst roles unless detailed responsibilities strongly match your experience.');
  if (!remote && hybrid) flags.push('Hybrid arrangement: verify that only short onboarding is required before fully remote work.');
  if (!remote && !hybrid) flags.push('Remote suitability is unconfirmed.');
  if (!eligibleRegion) flags.push('Employer eligibility to hire in South Africa needs confirmation.');
  if (job.employmentType === 'unknown') flags.push('Employment type is not specified.');
  if (job.salaryMin === null && job.salaryMax === null) flags.push('Salary is not disclosed.');
  if (job.salaryCurrency !== 'ZAR' && salaryValues.length) flags.push('International salary needs a dated exchange-rate conversion and gross/net check.');

  return {
    total,
    dimensions,
    flags,
    summary: total >= 80 ? 'Strong apparent alignment — worth a closer look.' : total >= 65 ? 'Promising alignment — check the gaps and practical constraints.' : total >= 50 ? 'Some alignment — investigate before investing significant time.' : 'Limited apparent alignment — consider only if other factors make it worthwhile.',
  };
}
