import type { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { assessFit } from './scoring';
import type { Opportunity, OpportunityStatus } from '../types/opportunity';

type OpportunityRow = {
  id: string; title: string; company: string; location: string | null;
  source_url: string | null; description: string | null;
  employment_type: string | null; work_arrangement: string | null;
  seniority: string | null; industry: string | null;
  salary_min: number | string | null; salary_max: number | string | null;
  salary_currency: string | null; salary_period: string | null;
  status: string; notes: string | null; follow_up_at: string | null; created_at: string; updated_at: string;
  source_type: string | null; external_source: string | null; external_id: string | null;
};

const opportunityColumns = 'id,title,company,location,source_url,description,employment_type,work_arrangement,seniority,industry,salary_min,salary_max,salary_currency,salary_period,status,notes,follow_up_at,created_at,updated_at,source_type,external_source,external_id';

const fromRow = (row: OpportunityRow): Opportunity => ({
  id: row.id, title: row.title, company: row.company ?? '',
  sourceUrl: row.source_url ?? '', location: row.location ?? '',
  workArrangement: row.work_arrangement ?? 'unknown',
  employmentType: ['permanent','contract','temporary','either'].includes(row.employment_type ?? '')
    ? row.employment_type as Opportunity['employmentType'] : 'unknown',
  seniority: row.seniority ?? 'unknown', industry: row.industry ?? '', description: row.description ?? '',
  salaryMin: row.salary_min == null ? null : Number(row.salary_min),
  salaryMax: row.salary_max == null ? null : Number(row.salary_max),
  salaryCurrency: row.salary_currency ?? 'ZAR',
  salaryPeriod: ['hour','day','month','year'].includes(row.salary_period ?? '')
    ? row.salary_period as Opportunity['salaryPeriod'] : 'unknown',
  status: row.status === 'ready_to_apply' ? 'preparing' : row.status as OpportunityStatus,
  notes: row.notes ?? '', followUpAt: row.follow_up_at ?? null, createdAt: row.created_at, updatedAt: row.updated_at,
  sourceType: row.source_type === 'employer_feed' ? 'employer_feed' : row.source_type === 'url_import' ? 'url_import' : 'manual',
  externalSource: row.external_source, externalId: row.external_id,
});

const toRow = (item: Opportunity, userId: string) => {
  const fit = assessFit(item);
  return {
    id: item.id, user_id: userId, title: item.title.trim(),
    company: item.company.trim(), location: item.location || null,
    source_type: item.sourceType ?? 'manual', source_url: item.sourceUrl || null,
    external_source: item.externalSource ?? null, external_id: item.externalId ?? null,
    description: item.description || null,
    employment_type: item.employmentType,
    work_arrangement: ['remote','hybrid','onsite'].includes(item.workArrangement) ? item.workArrangement : 'unknown',
    seniority: item.seniority || null, industry: item.industry || null,
    salary_min: item.salaryMin, salary_max: item.salaryMax,
    salary_currency: item.salaryCurrency || null,
    salary_period: item.salaryPeriod || 'unknown',
    status: item.status === 'preparing' ? 'ready_to_apply' : item.status,
    fit_score: fit.total, fit_breakdown: fit.dimensions, screening_flags: fit.flags,
    notes: item.notes || null, follow_up_at: item.followUpAt, updated_at: item.updatedAt,
  };
};

export async function loadCloudOpportunities(userId: string): Promise<Opportunity[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  // Cursor pagination on immutable UUIDs prevents a concurrent updated_at
  // change from shifting later pages (which happens with positional offsets).
  const pageSize = 500;
  const result: Opportunity[] = [];
  let afterId: string | null = null;
  while (true) {
    let query = supabase.from('opportunities')
      .select(opportunityColumns)
      .eq('user_id', userId)
      .order('id', { ascending: true })
      .limit(pageSize);
    if (afterId !== null) query = query.gt('id', afterId);
    const { data, error } = await query;
    if (error) throw error;
    const page = data ?? [];
    result.push(...page.map(row => fromRow(row as OpportunityRow)));
    if (page.length < pageSize) break;
    afterId = page[page.length - 1].id;
  }
  // Keep the workspace display order separate from the pagination cursor.
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
}

/** Retrieve one account-owned opportunity without relying on list paging limits. */
export async function loadCloudOpportunity(userId: string, id: string): Promise<Opportunity | null> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.from('opportunities')
    .select(opportunityColumns)
    .eq('user_id', userId)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data ? fromRow(data as OpportunityRow) : null;
}

/** Update only the application status to avoid overwriting simultaneous edits. */
export async function updateCloudOpportunityStatus(
  id: string, status: OpportunityStatus, userId: string, updatedAt: string,
): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.from('opportunities')
    .update({
      status: status === 'preparing' ? 'ready_to_apply' : status,
      updated_at: updatedAt,
    })
    .eq('user_id', userId)
    .eq('id', id)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Opportunity was not found in your account.');
}

export async function saveCloudOpportunity(item: Opportunity, user: User): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('opportunities').upsert(
    toRow(item, user.id), { onConflict: 'id' },
  );
  if (error) throw error;
}

export async function deleteCloudOpportunity(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('opportunities').delete().eq('id', id);
  if (error) throw error;
}
