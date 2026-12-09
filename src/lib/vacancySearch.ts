import type { ImportedVacancy } from './discovery';

type SearchableVacancy = Pick<ImportedVacancy, 'title' | 'employer_name' | 'location' | 'description'>;

export function vacancyMatchesSearch(vacancy: SearchableVacancy, query: string): boolean {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const text = [vacancy.title, vacancy.employer_name, vacancy.location, vacancy.description]
    .join(' ').toLowerCase();
  return terms.every(term => text.includes(term));
}

// Match only role titles. Generic mentions in a description do not qualify a vacancy.
const targetRoleTitle = /^(?:(?:senior|sr|junior|jr|lead|principal|associate|mid level) )*(?:business analyst|technical business analyst|technical ba|it analyst|systems analyst|product owner|technical product owner)(?: (?:i|ii|iii|iv|[1-4]))?$/i;

export function vacancyMatchesTargetRole(title: string): boolean {
  const normalized = title.replace(/[.]/g, '').replace(/[-–—]/g, ' ').trim().replace(/\s+/g, ' ');
  if (targetRoleTitle.test(normalized)) return true;

  const compound = /^(.+?)\s*\(([^()]+)\)$|^(.+?)\s*\/\s*([^/]+)$/.exec(normalized);
  if (!compound) return false;
  const [, primary, parenthetical, left, right] = compound;
  return targetRoleTitle.test((primary ?? left).trim())
    && targetRoleTitle.test((parenthetical ?? right).trim());
}
