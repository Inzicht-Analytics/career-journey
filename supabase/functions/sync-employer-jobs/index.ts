import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? 'null',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};

type Board = { id: string; employer_name: string; provider: 'greenhouse' | 'lever'; board_token: string; region: string | null };
type Job = { external_job_id: string; title: string; employer_name: string; location_text: string; canonical_url: string; description_text: string | null; published_at: string | null };

function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim().slice(0, 30000) : '';
}

async function greenhouse(board: Board): Promise<Job[]> {
  const token = encodeURIComponent(board.board_token);
  const response = await fetch(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`, {
    headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Greenhouse board ${board.employer_name}: HTTP ${response.status}`);
  const data = await response.json();
  return (Array.isArray(data.jobs) ? data.jobs : []).map((item: Record<string, unknown>) => ({
    external_job_id: String(item.id ?? ''),
    title: cleanText(item.title),
    employer_name: board.employer_name,
    location_text: cleanText((item.location as Record<string, unknown> | undefined)?.name),
    canonical_url: cleanText(item.absolute_url),
    description_text: cleanText(item.content),
    published_at: typeof item.updated_at === 'string' ? item.updated_at : null,
  })).filter((job: Job) => job.external_job_id && job.title && job.canonical_url);
}

async function lever(board: Board): Promise<Job[]> {
  const token = encodeURIComponent(board.board_token);
  const response = await fetch(`https://api.lever.co/v0/postings/${token}?mode=json`, {
    headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error(`Lever board ${board.employer_name}: HTTP ${response.status}`);
  const data = await response.json();
  return (Array.isArray(data) ? data : []).map((item: Record<string, unknown>) => {
    const categories = item.categories as Record<string, unknown> | undefined;
    const lists = Array.isArray(item.lists) ? item.lists as Array<Record<string, unknown>> : [];
    return {
      external_job_id: String(item.id ?? ''),
      title: cleanText(item.text),
      employer_name: board.employer_name,
      location_text: cleanText(categories?.location),
      canonical_url: cleanText(item.hostedUrl),
      description_text: cleanText([item.description, ...lists.map(list => list.content)].join(' ')),
      published_at: typeof item.createdAt === 'number' ? new Date(item.createdAt).toISOString() : null,
    };
  }).filter((job: Job) => job.external_job_id && job.title && job.canonical_url);
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405, headers: cors });

  const authorization = request.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return new Response(JSON.stringify({ error: 'Authentication required' }), { status: 401, headers: cors });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !anonKey) return new Response(JSON.stringify({ error: 'Function environment is incomplete' }), { status: 500, headers: cors });

  const supabase = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401, headers: cors });

  const { data: boards, error: boardError } = await supabase.from('employer_boards')
    .select('id,employer_name,provider,board_token,region')
    .eq('user_id', user.id).eq('enabled', true);
  if (boardError) return new Response(JSON.stringify({ error: 'Could not load configured boards' }), { status: 500, headers: cors });

  const outcomes: Array<{ employer: string; count: number; error?: string }> = [];
  let total = 0;
  for (const board of (boards ?? []) as Board[]) {
    try {
      const jobs = board.provider === 'greenhouse' ? await greenhouse(board) : await lever(board);
      if (jobs.length) {
        const rows = jobs.map(job => ({ ...job, user_id: user.id, employer_board_id: board.id, provider: board.provider, retrieved_at: new Date().toISOString() }));
        const { error } = await supabase.from('discovered_jobs').upsert(rows, { onConflict: 'user_id,provider,external_job_id', ignoreDuplicates: false });
        if (error) throw error;
      }
      await supabase.from('employer_boards').update({ last_synced_at: new Date().toISOString() }).eq('id', board.id).eq('user_id', user.id);
      total += jobs.length;
      outcomes.push({ employer: board.employer_name, count: jobs.length });
    } catch (error) {
      outcomes.push({ employer: board.employer_name, count: 0, error: error instanceof Error ? error.message : 'Provider request failed' });
    }
  }

  return new Response(JSON.stringify({ total, boards: outcomes, message: 'Results are employer-board vacancies, not a complete global job index.' }), { status: 200, headers: cors });
});
