import { supabase } from './supabase';

export interface PrivateProfile {
  display_name: string | null;
  target_salary_min: number | null;
  target_salary_max: number | null;
  salary_currency: string | null;
  preferred_markets: string[];
  preferred_seniority: string[];
  preferred_roles: string[];
  remote_policy: 'remote_only' | 'remote_or_short_onboarding_hybrid' | null;
  employment_types: string[];
}

const columns = 'display_name,target_salary_min,target_salary_max,salary_currency,preferred_markets,preferred_seniority,preferred_roles,remote_policy,employment_types';

export function emptyProfile(): PrivateProfile {
  return { display_name: null, target_salary_min: null, target_salary_max: null,
    salary_currency: null, preferred_markets: [], preferred_seniority: [],
    preferred_roles: [], remote_policy: null, employment_types: [] };
}

async function authenticatedClient(ownerId: string) {
  if (!supabase) throw new Error('Profile storage is unavailable.');
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== ownerId) throw new Error('Profile access requires the active account.');
  return supabase;
}

export async function loadPrivateProfile(ownerId: string): Promise<PrivateProfile> {
  const client = await authenticatedClient(ownerId);
  const { data, error } = await client.from('profiles').select(columns).eq('id', ownerId).maybeSingle();
  if (error) throw error;
  return data ? data as PrivateProfile : emptyProfile();
}

export async function savePrivateProfile(ownerId: string, profile: PrivateProfile): Promise<void> {
  const client = await authenticatedClient(ownerId);
  const { display_name, target_salary_min, target_salary_max, salary_currency,
    preferred_markets, preferred_seniority, preferred_roles, remote_policy, employment_types } = profile;
  for (const amount of [target_salary_min, target_salary_max]) {
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw new Error('Invalid salary amount.');
  }
  if (target_salary_min !== null && target_salary_max !== null && target_salary_min > target_salary_max) {
    throw new Error('Salary minimum cannot exceed maximum.');
  }
  const { error } = await client.from('profiles').upsert({ id: ownerId, display_name,
    target_salary_min, target_salary_max, salary_currency, preferred_markets,
    preferred_seniority, preferred_roles, remote_policy, employment_types }, { onConflict: 'id' });
  if (error) throw error;
}
