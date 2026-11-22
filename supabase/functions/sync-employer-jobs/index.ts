import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-api-version',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
};

type Provider = 'greenhouse' | 'lever';
type Board = {
  id: string;
  employer_name: string;
  provider: Provider;
  board_token: string;
  lever_instance: 'global' | 'eu';
  last_synced_at: string | null;
};
type Job = {
  external_id: string;
  title: string;
  employer_name: string;
  location: string | null;
  workplace_type: 'remote' | 'hybrid' | 'onsite' | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: 'month' | 'year' | null;
  canonical_url: string;
  description: string | null;
  published_at: string | null;
  source_updated_at: string | null;
};

const MAX_BOARDS = 20;
const MAX_JOBS_PER_BOARD = 300;
const MAX_RESPONSE_BYTES = 5_000_000;
const FIVE_MINUTES = 5 * 60 * 1000;
const MAX_PARALLEL_BOARDS = 4;
const REFRESH_BUDGET_MS = 105_000;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: cors });
}

function decodeHtmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp|#39);/gi, (match, entity: string) => {
    const named: Record<string, string> = {
      amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'",
    };
    const key = entity.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(named, key)) return named[key];
    const code = key.startsWith('#x') ? Number.parseInt(key.slice(2), 16) : Number.parseInt(key.slice(1), 10);
    return Number.isInteger(code) && code >= 32 && code <= 0x10ffff
      && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : ' ';
  });
}

function cleanText(value: unknown, length = 30000): string {
  if (typeof value !== 'string') return '';
  // Greenhouse may return entity-encoded HTML; decode *before* stripping tags.
  let text = value;
  for (let round = 0; round < 4; round++) {
    const decoded = decodeHtmlEntities(text);
    if (decoded === text) break;
    text = decoded;
  }
  return text.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, length);
}

function safeDate(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

function safeUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 4000) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : '';
  } catch { return ''; }
}

async function limitedJson(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error('Provider returned HTTP ' + response.status);
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Provider returned an empty response');
  const parts: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('Provider response exceeded the size limit');
    }
    parts.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) { combined.set(part, offset); offset += part.byteLength; }
  return JSON.parse(new TextDecoder().decode(combined));
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

async function fetchBoard(board: Board, deadline: AbortSignal): Promise<Job[]> {
  if (!/^[a-zA-Z0-9_-]{2,100}$/.test(board.board_token)) throw new Error('Invalid board token');
  if (board.provider !== 'greenhouse' && board.provider !== 'lever') throw new Error('Unsupported board provider');
  const token = encodeURIComponent(board.board_token);
  // Only fixed, allowlisted ATS hosts; do not fetch arbitrary user-provided URLs.
  const leverHost = board.lever_instance === 'eu' ? 'api.eu.lever.co' : 'api.lever.co';
  const url = board.provider === 'greenhouse'
    ? 'https://boards-api.greenhouse.io/v1/boards/' + token + '/jobs?content=true'
    : 'https://' + leverHost + '/v0/postings/' + token + '?mode=json';
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.any([AbortSignal.timeout(12000), deadline]),
  });
  const payload = await limitedJson(response);
  const jobs = board.provider === 'greenhouse'
    ? toRecord(payload).jobs
    : payload;
  if (!Array.isArray(jobs)) throw new Error('Unexpected provider response format');

  return jobs.slice(0, MAX_JOBS_PER_BOARD).map((value: unknown): Job => {
    const item = toRecord(value);
    if (board.provider === 'greenhouse') {
      return {
        external_id: String(item.id ?? ''), title: cleanText(item.title, 350),
        employer_name: board.employer_name,
        location: cleanText(toRecord(item.location).name, 350) || null,
        workplace_type: null,
        salary_min: null, salary_max: null, salary_currency: null, salary_period: null,
        canonical_url: safeUrl(item.absolute_url),
        description: cleanText(item.content) || null,
        published_at: null,
        source_updated_at: safeDate(item.updated_at),
      };
    }
    const lists = Array.isArray(item.lists) ? item.lists.map(toRecord) : [];
    const workplace = typeof item.workplaceType === 'string' ? item.workplaceType.toLowerCase() : '';
    const workplaceType = workplace === 'remote' ? 'remote'
      : workplace === 'hybrid' ? 'hybrid'
      : workplace === 'on-site' || workplace === 'onsite' ? 'onsite' : null;
    const salaryRange = toRecord(item.salaryRange);
    const currency = typeof salaryRange.currency === 'string' && /^[A-Z]{3}$/i.test(salaryRange.currency)
      ? salaryRange.currency.toUpperCase() : null;
    const interval = typeof salaryRange.interval === 'string' ? salaryRange.interval.toLowerCase() : '';
    const period: 'year' | 'month' | null = interval === 'year' || interval === 'yearly' || interval === 'annual' || interval === 'per-year-salary'
      ? 'year' : interval === 'month' || interval === 'monthly' ? 'month' : null;
    const min = typeof salaryRange.min === 'number' && Number.isFinite(salaryRange.min) && salaryRange.min >= 0
      ? salaryRange.min : null;
    const max = typeof salaryRange.max === 'number' && Number.isFinite(salaryRange.max) && salaryRange.max >= 0
      ? salaryRange.max : null;
    const validSalary = Boolean(currency && period && (min !== null || max !== null)
      && (min === null || max === null || min <= max));
    const salaryEvidence = [item.salaryDescriptionPlain ?? item.salaryDescription,
      typeof salaryRange.min === 'number' && typeof salaryRange.max === 'number'
        ? 'Advertised salary range: ' + salaryRange.min + '–' + salaryRange.max +
          (typeof salaryRange.currency === 'string' ? ' ' + salaryRange.currency : '') +
          (typeof salaryRange.interval === 'string' ? ' per ' + salaryRange.interval : '')
        : null];
    const description = [item.descriptionPlain ?? item.description, ...lists.map(list => list.content), item.additionalPlain ?? item.additional,
      ...salaryEvidence];
    return {
      external_id: String(item.id ?? ''), title: cleanText(item.text, 350),
      employer_name: board.employer_name,
      location: cleanText(toRecord(item.categories).location, 350) || null,
      workplace_type: workplaceType,
      salary_min: validSalary ? min : null,
      salary_max: validSalary ? max : null,
      salary_currency: validSalary ? currency : null,
      salary_period: validSalary ? period : null,
      canonical_url: safeUrl(item.hostedUrl),
      description: cleanText(description.filter(part => typeof part === 'string').join(' ')) || null,
      published_at: safeDate(item.createdAt),
      source_updated_at: null,
    };
  }).filter(job => job.external_id && job.title && job.canonical_url);
}

// Abort database HTTP requests as well as provider fetches when the overall budget expires.
async function withinDeadline<T>(operation: PromiseLike<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) throw new Error('Refresh time budget reached');
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new Error('Refresh time budget reached'));
    signal.addEventListener('abort', onAbort, { once: true });
    Promise.resolve(operation).then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authorization = request.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return json({ error: 'Authentication required' }, 401);
  const projectUrl = Deno.env.get('SUPABASE_URL');
  const apiKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!projectUrl || !apiKey) return json({ error: 'Function configuration is incomplete' }, 500);

  // Start the deadline before authentication and DB lookups; not just before board fetching.
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), REFRESH_BUDGET_MS);
  try {
    // User-scoped client: reads and writes respect each table's RLS policies.
    const database = createClient(projectUrl, apiKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await withinDeadline(
      database.auth.getUser(authorization.slice(7)), deadline.signal);
    if (authError || !user) return json({ error: 'Invalid session' }, 401);

    const { data, error: boardsError } = await withinDeadline(database.from('employer_boards')
      .select('id,employer_name,provider,board_token,lever_instance,last_synced_at')
      .eq('user_id', user.id).eq('enabled', true).limit(MAX_BOARDS)
      .abortSignal(deadline.signal), deadline.signal);
    if (boardsError) return json({ error: 'Could not load employer boards' }, 500);

    const boards = (data ?? []) as Board[];
    const outcomes: Array<{ employer: string; count: number; skipped?: boolean; reason?: 'recent' | 'budget'; error?: string }> = [];
    let total = 0;
    let next = 0;
    const startedAt = Date.now();

    async function worker(): Promise<void> {
      while (!deadline.signal.aborted && next < boards.length) {
        const index = next++;
        const board = boards[index];
        if (Date.now() - startedAt > REFRESH_BUDGET_MS - 15_000) {
          outcomes[index] = { employer: board.employer_name, count: 0, skipped: true, reason: 'budget' };
          continue;
        }
        if (board.last_synced_at && Date.now() - Date.parse(board.last_synced_at) < FIVE_MINUTES) {
          outcomes[index] = { employer: board.employer_name, count: 0, skipped: true, reason: 'recent' };
          continue;
        }
        try {
          const jobs = await fetchBoard(board, deadline.signal);
          if (deadline.signal.aborted) return;
          const now = new Date();
          if (jobs.length) {
            const rows = jobs.map(job => ({
              ...job,
              user_id: user.id,
              employer_board_id: board.id,
              provider: board.provider,
              retrieved_at: now.toISOString(),
              stale_at: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
            }));
            // Preserve review_status (saved/dismissed); retry is idempotent by unique key.
            const { error } = await withinDeadline(database.from('imported_vacancies').upsert(rows, {
              onConflict: 'user_id,provider,external_id',
            }).abortSignal(deadline.signal), deadline.signal);
            if (error) throw error;
          }
          if (deadline.signal.aborted) return;
          const { error: boardUpdateError } = await withinDeadline(database.from('employer_boards')
            .update({ last_synced_at: now.toISOString(), last_sync_status: 'ok' })
            .eq('id', board.id).eq('user_id', user.id)
            .abortSignal(deadline.signal), deadline.signal);
          if (boardUpdateError) throw boardUpdateError;
          total += jobs.length;
          outcomes[index] = { employer: board.employer_name, count: jobs.length };
        } catch (error) {
          if (deadline.signal.aborted) {
            outcomes[index] = { employer: board.employer_name, count: 0, skipped: true, reason: 'budget' };
            return;
          }
          const message = error instanceof Error ? error.message : 'Provider request failed';
          try {
            await withinDeadline(database.from('employer_boards')
              .update({ last_sync_status: 'error: ' + message.slice(0, 180) })
              .eq('id', board.id).eq('user_id', user.id)
              .abortSignal(deadline.signal), deadline.signal);
          } catch {
            // The original provider/database failure is still reported in the response.
          }
          outcomes[index] = { employer: board.employer_name, count: 0, error: message };
        }
      }
    }

    const workers = Promise.all(
      Array.from({ length: Math.min(MAX_PARALLEL_BOARDS, boards.length) }, () => worker()),
    );
    try {
      // Do not wait indefinitely for an in-flight database operation.
      await withinDeadline(workers, deadline.signal);
    } catch (error) {
      if (!deadline.signal.aborted) throw error;
    }

    return json({
      total,
      // In-flight/untouched boards can be retried without misreporting them as provider failures.
      boards: boards.map((board, index) => outcomes[index] ?? {
        employer: board.employer_name, count: 0, skipped: true, reason: 'budget',
      }),
      budgetReached: deadline.signal.aborted || outcomes.some(outcome => outcome?.reason === 'budget'),
      message: 'Employer-specific public ATS feeds only. Listings, salaries and South Africa hiring eligibility need independent verification.',
    });
  } catch (error) {
    return json({ error: deadline.signal.aborted
      ? 'Refresh time budget reached before loading employer boards; retry shortly.'
      : error instanceof Error ? error.message : 'Could not refresh employer boards.' },
    deadline.signal.aborted ? 504 : 500);
  } finally {
    clearTimeout(timer);
  }
});
