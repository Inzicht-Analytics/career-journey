export interface DraftRole {
  title: string;
  company: string;
  description: string;
}

const commonWords = new Set('about after also and are have into more our role that the their this with work working will you your team from years looking experience'.split(' '));

function terms(text: string) {
  return new Set((text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(word => word.length > 2 && !commonWords.has(word)));
}

export function suggestHighlights(cv: string, role: DraftRole): string[] {
  const advert = terms(role.title + ' ' + role.description);
  const lines = cv.split(/\r?\n/).map(line => line.trim().replace(/^[-•*]\s*/, ''));
  return [...new Set(lines)].filter(line => line.split(/\s+/).length >= 5 && !/@|https?:\/\//i.test(line))
    .map(line => ({ line, score: [...terms(line)].filter(word => advert.has(word)).length }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3).map(item => item.line);
}

export function createApplicationDrafts(cv: string, evidence: string[], role: DraftRole, name: string) {
  const highlights = evidence.map(line => line.trim()).filter(Boolean).map(line => '• ' + line).join('\n');
  const original = cv.trim();
  const history = original.search(/^(?:professional experience|work experience|career history|employment history|experience)\s*:?\s*$/im);
  const section = 'Selected experience for ' + role.title + '\n' + highlights;
  const tailored = history < 0 ? original + '\n\n' + section :
    [original.slice(0, history).trimEnd(), section, original.slice(history)].filter(Boolean).join('\n\n');
  const themes: [RegExp, string][] = [
    [/prioriti[sz]|roadmap|product vision/i, 'product direction and prioritisation'],
    [/stakeholder/i, 'working with stakeholders'],
    [/requirement|business rule|specification/i, 'turning requirements into clear specifications'],
    [/integrat|\bapi\b/i, 'systems integration'],
    [/testing|acceptance criteria/i, 'defining and validating acceptance criteria'],
  ];
  const shared = themes.filter(([pattern]) => pattern.test(role.description) && pattern.test(highlights))
    .slice(0, 2).map(([, label]) => label);
  const focus = shared.length ? 'Your focus on ' + shared.join(' and ') +
    ' connects closely with my experience.' : 'I would bring the following experience to the position.';
  const letter = [
    role.company.trim() ? 'Dear ' + role.company.trim() + ' hiring team,' : 'Dear hiring team,',
    'I am writing to apply for the ' + role.title + ' position' + (role.company.trim() ? ' at ' + role.company.trim() : '') + '. ' + focus,
    highlights,
    'I would welcome the opportunity to discuss how I could bring this experience to your team.',
    ['Kind regards,', name.trim()].filter(Boolean).join('\n'),
  ].join('\n\n');
  return { cv: tailored, letter };
}
