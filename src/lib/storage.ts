import type { Opportunity } from '../types/opportunity';

const STORAGE_KEY = 'career-journey:opportunities:v1';

export function loadOpportunities(): Opportunity[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as Opportunity[] : [];
  } catch {
    return [];
  }
}

export function saveOpportunities(items: Opportunity[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}
