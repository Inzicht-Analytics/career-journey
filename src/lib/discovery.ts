import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { assessFit } from './scoring';
import { loadCloudOpportunity, saveCloudOpportunity } from './opportunities';
import { emptyOpportunity, type Opportunity } from '../types/opportunity';
import { deriveWorkArrangement } from './workArrangement';

export type AtsProvider = 'greenhouse' | 'lever';
export type LeverInstance = 'global' | 'eu';
export type ReviewStatus = 'new' | 'reviewed' | 'saved' | 'dismissed';

export interface EmployerBoard {
  id: string;
  employer_name: string;
  provider: AtsProvider;
  board_token: string;
  lever_instance: LeverInstance;
  region: string | null;
  enabled: boolean;
  last_synced_at: string | null;
  last_sync_status: string | null;
}

export interface ImportedVacancy {
  id: string;
  employer_name: string;
  employer_board_id: string | null;
  title: string;
  location: string | null;
  description: string | null;
  canonical_url: string;
  provider: AtsProvider;
  external_id: string;
  published_at: string | null;
  source_updated_at: string | null;
  retrieved_at: string;
  stale_at: string | null;
  review_status: ReviewStatus;
  workplace_type: 'remote' | 'hybrid' | 'onsite' | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: 'month' | 'year' | null;
}

export interface BoardInput {
  employer_name: string;
  provider: AtsProvider;
  board_token: string;
  lever_instance: LeverInstance;
  region: string;
}

export interface SyncOutcome {
  employer: string;
  count: number;
  skipped?: boolean;
  reason?: 'recent' | 'budget';
  error?: string;
}
export interface SyncResult {
  total: number;
  boards: SyncOutcome[];
  budgetReached?: boolean;
  message: string;
}

function client() {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
}

export async function loadEmployerBoards(userId: string): Promise<EmployerBoard[]> {
  const { data, error } = await client().from('employer_boards')
    .select('id,employer_name,provider,board_token,lever_instance,region,enabled,last_synced_at,last_sync_status')
    .eq('user_id', userId).order('employer_name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as EmployerBoard[];
}

export async function addEmployerBoard(userId: string, board: BoardInput): Promise<void> {
  const employer_name = board.employer_name.trim();
  const board_token = board.board_token.trim();
  if (!employer_name || employer_name.length > 120) throw new Error('Enter an employer name (up to 120 characters).');
  if (!/^[A-Za-z0-9_-]{2,100}$/.test(board_token))
    throw new Error('Enter only the employer board token or site slug from the official careers page, not a URL.');
  if (board.region.length > 120) throw new Error('Region must be under 120 characters.');
  const { error } = await client().from('employer_boards').insert({
    user_id: userId, employer_name, provider: board.provider,
    board_token, lever_instance: board.provider === 'lever' ? board.lever_instance : 'global',
    region: board.region.trim() || null, enabled: true,
  });
  if (error) throw error;
}

export async function setBoardEnabled(userId: string, id: string, enabled: boolean): Promise<void> {
  const { error } = await client().from('employer_boards').update({ enabled })
    .eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function removeEmployerBoard(userId: string, id: string): Promise<void> {
  const { error } = await client().from('employer_boards').delete()
    .eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

export async function loadImportedVacancies(userId: string): Promise<ImportedVacancy[]> {
  const { data, error } = await client().from('imported_vacancies')
    .select('id,employer_name,employer_board_id,title,location,description,canonical_url,provider,external_id,published_at,source_updated_at,retrieved_at,stale_at,review_status,workplace_type,salary_min,salary_max,salary_currency,salary_period')
    .eq('user_id', userId).order('retrieved_at', { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []) as ImportedVacancy[];
}

export async function setVacancyReviewStatus(userId: string, id: string, status: ReviewStatus): Promise<void> {
  const { error } = await client().from('imported_vacancies').update({ review_status: status })
    .eq('id', id).eq('user_id', userId);
  if (error) throw error;
}

function deriveEmploymentType(text: string): Opportunity['employmentType'] {
  const permanent = /\b(permanent|full.?time employee)\b/i.test(text);
  const contract = /\b(contract|contractor|freelance)\b/i.test(text);
  const temporary = /\btemporary\b/i.test(text);
  return permanent && contract ? 'either' : permanent ? 'permanent' : contract ? 'contract' : temporary ? 'temporary' : 'unknown';
}

export function asOpportunity(vacancy: ImportedVacancy): Opportunity {
  const now = vacancy.retrieved_at;
  const description = vacancy.description ?? '';
  const text = [vacancy.title, vacancy.location ?? '', description].join(' ');
  return {
    ...emptyOpportunity,
    id: vacancy.id,
    title: vacancy.title,
    company: vacancy.employer_name,
    location: vacancy.location ?? '',
    sourceUrl: vacancy.canonical_url,
    description,
    workArrangement: vacancy.workplace_type ?? deriveWorkArrangement(text),
    salaryMin: vacancy.salary_min,
    salaryMax: vacancy.salary_max,
    salaryCurrency: vacancy.salary_currency ?? 'ZAR',
    salaryPeriod: vacancy.salary_period ?? 'unknown',
    employmentType: deriveEmploymentType(text),
    seniority: /\b(junior|graduate|intern)\b/i.test(vacancy.title) ? 'Junior' : /\b(principal)\b/i.test(vacancy.title) ? 'Principal' : /\blead\b/i.test(vacancy.title) ? 'Lead' : /\bsenior\b/i.test(vacancy.title) ? 'Senior' : 'unknown',
    createdAt: now,
    updatedAt: now,
    sourceType: 'employer_feed',
    externalSource: vacancy.provider,
    externalId: vacancy.external_id,
  };
}

export function assessVacancy(vacancy: ImportedVacancy) {
  return assessFit(asOpportunity(vacancy));
}

export function vacancyIsStale(vacancy: ImportedVacancy): boolean {
  const staleAt = vacancy.stale_at
    ? new Date(vacancy.stale_at).getTime()
    : new Date(vacancy.retrieved_at).getTime() + 14 * 24 * 60 * 60 * 1000;
  return !Number.isFinite(staleAt) || staleAt < Date.now();
}

/** Saves a listing only on explicit user action; never submits an application. */
export async function saveImportedVacancy(user: User, vacancy: ImportedVacancy): Promise<Opportunity> {
  const { data: existing, error: lookupError } = await client().from('opportunities')
    .select('id').eq('user_id', user.id)
    .eq('external_source', vacancy.provider).eq('external_id', vacancy.external_id)
    .maybeSingle();
  if (lookupError) throw lookupError;
  let saved: Opportunity;
  if (!existing) {
    saved = {
      ...asOpportunity(vacancy),
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      notes: 'Imported from ' + vacancy.provider + '. Verify the original advert, hiring eligibility and salary before applying.',
    };
    try {
      await saveCloudOpportunity(saved, user);
    } catch (error) {
      // Another tab may have saved the same ATS posting after our initial lookup.
      // Its unique provider/external ID constraint rejects an upsert on our new UUID.
      if (!error || typeof error !== 'object' || !('code' in error) || error.code !== '23505') throw error;
      const { data: winner, error: winnerError } = await client().from('opportunities')
        .select('id').eq('user_id', user.id)
        .eq('external_source', vacancy.provider).eq('external_id', vacancy.external_id)
        .maybeSingle();
      if (winnerError || !winner) throw error;
      const persisted = await loadCloudOpportunity(user.id, winner.id);
      if (!persisted) throw error;
      saved = persisted;
    }
  } else {
    // A previous attempt may have saved this record before review_status failed.
    // Re-fetch the account-owned persisted record so retrying restores workspace state.
    const persisted = await loadCloudOpportunity(user.id, existing.id);
    if (!persisted) throw new Error('Saved opportunity was not found. Refresh and try again.');
    saved = persisted;
  }
  await setVacancyReviewStatus(user.id, vacancy.id, 'saved');
  return saved;
}

export async function syncEmployerBoards(): Promise<SyncResult> {
  const { data, error } = await client().functions.invoke('sync-employer-jobs', { body: {} });
  if (error) throw new Error(error.message || 'Could not sync employer boards. Confirm the Edge Function is deployed.');
  if (!data || !Array.isArray(data.boards)) throw new Error('Unexpected sync response.');
  return data as SyncResult;
}
