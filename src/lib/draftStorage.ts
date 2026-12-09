import { supabase } from './supabase';

export function vacancyDraftKey(id: string, provider?: string | null, externalId?: string | null) {
  return provider && externalId ? 'vacancy/' + provider + '/' + externalId : 'opportunity/' + id;
}

export interface SavedDocument {
  document_key: string;
  cv: string;
  letter: string;
  applicant_name: string;
  revision: string;
}

export async function loadDocuments(userId: string, key: string): Promise<SavedDocument[]> {
  if (!supabase) throw new Error('Your workspace is unavailable.');
  const { data, error } = await supabase.from('application_drafts')
    .select('document_key,cv,letter,applicant_name,revision').eq('user_id', userId)
    .in('document_key', ['master', key]);
  if (error) throw error;
  return data ?? [];
}

export async function saveDocument(userId: string, key: string, previous: string | undefined,
  value: Pick<SavedDocument, 'cv' | 'letter' | 'applicant_name'>): Promise<string> {
  if (!supabase) throw new Error('Your workspace is unavailable.');
  const revision = crypto.randomUUID();
  const table = supabase.from('application_drafts');
  const write = previous
    ? table.update({ ...value, revision }).eq('user_id', userId).eq('document_key', key).eq('revision', previous)
    : table.insert({ ...value, revision, user_id: userId, document_key: key });
  const { data, error } = await write.select('revision').maybeSingle();
  if (error?.code === '23505' || (!error && !data)) {
    throw new Error('Another device saved changes. Copy your edits, then reload to see the latest version.');
  }
  if (error) throw error;
  return revision;
}
