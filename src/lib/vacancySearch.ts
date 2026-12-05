import type { ImportedVacancy } from './discovery';

type SearchableVacancy = Pick<ImportedVacancy, 'title' | 'employer_name' | 'location' | 'description'>;

export function vacancyMatchesSearch(vacancy: SearchableVacancy, query: string): boolean {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const text = [vacancy.title, vacancy.employer_name, vacancy.location, vacancy.description]
    .join(' ').toLowerCase();
  return terms.every(term => text.includes(term));
}
