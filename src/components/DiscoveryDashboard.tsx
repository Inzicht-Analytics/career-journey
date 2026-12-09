import ApplicationDrafts from './ApplicationDrafts';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, Check, ExternalLink, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import type { User } from '@supabase/supabase-js';
import { assessFit } from '../lib/scoring';
import { vacancyMatchesSearch, vacancyMatchesTargetRole } from '../lib/vacancySearch';
import type { Opportunity } from '../types/opportunity';
import {
  addEmployerBoard, asOpportunity, loadEmployerBoards, loadImportedVacancies,
  removeEmployerBoard, saveImportedVacancy, setBoardEnabled,
  setVacancyReviewStatus, syncEmployerBoards, vacancyIsStale,
  type BoardInput, type EmployerBoard, type ImportedVacancy, type ReviewStatus, type LeverInstance,
} from '../lib/discovery';

const emptyBoard: BoardInput = { employer_name: '', provider: 'greenhouse', board_token: '', lever_instance: 'global', region: '' };
type Filter = 'new' | 'all' | 'saved' | 'dismissed';
const dateLabel = (date: string | null) =>
  date ? new Date(date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Not yet';

function safeHttps(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' ? parsed.href : null;
  } catch { return null; }
}

export default function DiscoveryDashboard({ user, onSaved }: { user: User; onSaved: (item: Opportunity) => void }) {
  const [boards, setBoards] = useState<EmployerBoard[]>([]);
  const [vacancies, setVacancies] = useState<ImportedVacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showBoardForm, setShowBoardForm] = useState(false);
  const [boardForm, setBoardForm] = useState<BoardInput>(emptyBoard);
  const [targetRolesOnly, setTargetRolesOnly] = useState(true);
  const [filter, setFilter] = useState<Filter>('new');
  const [search, setSearch] = useState('');
  const [threshold, setThreshold] = useState('0');
  const [arrangement, setArrangement] = useState('all');

  useEffect(() => {
    let alive = true;
    Promise.all([loadEmployerBoards(user.id), loadImportedVacancies(user.id)])
      .then(([boardRows, jobRows]) => {
        if (alive) {
          setBoards(boardRows);
          setVacancies(jobRows);
          setLoadFailed(false);
          setError('');
        }
      }).catch(err => {
        if (alive) {
          setLoadFailed(true);
          setError(err instanceof Error ? err.message : 'Could not load discovery data.');
        }
      }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [user.id, loadAttempt]);

  const assessed = useMemo(() => vacancies.map(job => {
    const opportunity = asOpportunity(job);
    return { job, fit: assessFit(opportunity), workArrangement: opportunity.workArrangement };
  }).sort((a, b) => b.fit.total - a.fit.total || b.job.retrieved_at.localeCompare(a.job.retrieved_at)), [vacancies]);

  const ranked = assessed.filter(({ job, fit, workArrangement }) =>
    (!targetRolesOnly || vacancyMatchesTargetRole(job.title))
    && (filter === 'all' || job.review_status === filter)
    && (arrangement === 'all' || workArrangement === arrangement)
    && fit.total >= Number(threshold)
    && vacancyMatchesSearch(job, search));

  const newCount = vacancies.filter(v => v.review_status === 'new').length;
  const enabledBoards = boards.filter(b => b.enabled).length;

  async function addBoard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice(''); setBusy('adding-board');
    try {
      if (boards.length >= 20) throw new Error('This first version supports up to 20 employer boards.');
      await addEmployerBoard(user.id, boardForm);
      setBoards(await loadEmployerBoards(user.id));
      setBoardForm(emptyBoard); setShowBoardForm(false);
      setNotice('Employer board added. Select “Refresh listings” to fetch its public vacancies.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not add the board.'); }
    finally { setBusy(''); }
  }

  async function toggleBoard(board: EmployerBoard) {
    setBusy('board-' + board.id); setError(''); setNotice('');
    try {
      await setBoardEnabled(user.id, board.id, !board.enabled);
      setBoards(await loadEmployerBoards(user.id));
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update the board.'); }
    finally { setBusy(''); }
  }

  async function deleteBoard(board: EmployerBoard) {
    if (!window.confirm('Remove ' + board.employer_name + ' from your monitored boards? Imported vacancies will remain in your review queue.')) return;
    setBusy('board-' + board.id); setError(''); setNotice('');
    try {
      await removeEmployerBoard(user.id, board.id);
      setBoards(await loadEmployerBoards(user.id));
      setNotice('Board removed. Previously imported vacancies remain available.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not remove the board.'); }
    finally { setBusy(''); }
  }

  async function refresh() {
    setBusy('refresh'); setError(''); setNotice('');
    try {
      const result = await syncEmployerBoards();
      const [boardRows, jobRows] = await Promise.all([loadEmployerBoards(user.id), loadImportedVacancies(user.id)]);
      setBoards(boardRows); setVacancies(jobRows);
      const failures = result.boards.filter(b => b.error && !b.skipped);
      const recent = result.boards.filter(b => b.reason === 'recent' || (b.skipped && !b.reason && !b.error)).length;
      const budgetSkipped = result.boards.filter(b => b.reason === 'budget').length;
      setNotice(result.total + ' listings retrieved across your configured employer boards.' +
        (recent ? ' ' + recent + ' board(s) recently checked; skipped.' : '') +
        (budgetSkipped ? ' ' + budgetSkipped + ' board(s) deferred by the refresh time limit; retry later.' : '') +
        (failures.length ? ' ' + failures.length + ' board(s) failed: ' + failures.map(b => b.employer).join(', ') + '. Check the board setup.' : '') +
        ' Results are not a complete job-market search.');
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Could not sync boards.';
      // A timed-out request can already have persisted earlier boards; reload those records.
      try {
        const [boardRows, jobRows] = await Promise.all([loadEmployerBoards(user.id), loadImportedVacancies(user.id)]);
        setBoards(boardRows); setVacancies(jobRows);
        setError(reason + ' Any completed imports have been reloaded. Retry the remaining boards later.');
      } catch {
        setError(reason + ' Existing listings could not be reloaded; try again.');
      }
    }
    finally { setBusy(''); }
  }

  async function review(job: ImportedVacancy, status: ReviewStatus) {
    setBusy('job-' + job.id); setError(''); setNotice('');
    try {
      await setVacancyReviewStatus(user.id, job.id, status);
      setVacancies(current => current.map(item => item.id === job.id ? { ...item, review_status: status } : item));
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update this vacancy.'); }
    finally { setBusy(''); }
  }

  async function saveJob(job: ImportedVacancy) {
    setBusy('job-' + job.id); setError(''); setNotice('');
    try {
      const saved = await saveImportedVacancy(user, job);
      onSaved(saved);
      setVacancies(current => current.map(item => item.id === job.id ? { ...item, review_status: 'saved' } : item));
      setNotice('Confirmed in My opportunities. Nothing has been submitted to the employer.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save this vacancy.'); }
    finally { setBusy(''); }
  }

  if (loading) return <section className="page"><p className="intro">Loading employer boards and vacancies…</p></section>;
  if (loadFailed) return <section className="page">
    <h1>Couldn't load job discovery</h1>
    <p className="form-error" role="alert">{error}</p>
    <p className="intro">Your imported vacancies and employer boards haven't been changed.</p>
    <button className="button button-primary" onClick={() => {
      setError('');
      setLoading(true);
      setLoadFailed(false);
      setLoadAttempt(current => current + 1);
    }}>Try loading again</button>
  </section>;

  return <section className="page discovery-page">
    <div className="eyebrow">DISCOVER · ASSESS · SHORTLIST</div>
    <h1>Discover your <em>next move.</em></h1>
    <p className="intro">Review public vacancies from employer career boards, ranked against your career preferences. Scores are indicative, not hiring predictions.</p>

    <div className="discovery-stats">
      <div className="stat-card"><span className="stat-label">New listings</span><strong>{newCount}</strong><small>Awaiting your review</small></div>
      <div className="stat-card"><span className="stat-label">Monitored boards</span><strong>{enabledBoards}</strong><small>Greenhouse and Lever</small></div>
      <div className="stat-card"><span className="stat-label">Listings displayed</span><strong>{vacancies.length}</strong><small>Most recent 500 imported listings</small></div>
    </div>

    {error && <p className="form-error" role="alert">{error}</p>}
    <div role="status">
      {notice && <p className="discovery-notice">{notice}</p>}
    </div>

    <div className="section-heading discovery-heading">
      <div><div className="eyebrow">YOUR SOURCES</div><h2>Employer boards</h2></div>
      <div className="discovery-actions">
        <button className="button button-quiet" aria-expanded={showBoardForm} onClick={() => { setShowBoardForm(v => !v); setError(''); }} disabled={Boolean(busy)}>{showBoardForm ? <X size={15}/> : <Plus size={15}/>} {showBoardForm ? 'Cancel' : 'Add employer board'}</button>
        <button className="button button-primary" onClick={() => void refresh()} disabled={Boolean(busy) || enabledBoards === 0}><RefreshCw size={15}/> {busy === 'refresh' ? 'Refreshing…' : 'Refresh listings'}</button>
      </div>
      {enabledBoards === 0 && <p className="board-hint" role="alert" style={{color: '#b45252', marginTop: '0.25em', fontSize: '0.9em'}}>Add or enable an employer board before refreshing listings.</p>}
    </div>
    {showBoardForm && <form className="board-form" onSubmit={addBoard}>
      <p>Use the board token or site slug from an employer's <strong>official</strong> Greenhouse or Lever careers page. Do not paste an entire URL.</p>
      <fieldset disabled={Boolean(busy)} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}><div className="board-form-grid">
        <label>Employer name<input required maxLength={120} value={boardForm.employer_name} onChange={e => setBoardForm(v => ({ ...v, employer_name: e.target.value }))} placeholder="e.g. Employer name"/></label>
        <label>Provider<select value={boardForm.provider} onChange={e => setBoardForm(v => ({ ...v, provider: e.target.value as BoardInput['provider'] }))}><option value="greenhouse">Greenhouse</option><option value="lever">Lever</option></select></label>
        <label>Board token / site slug<input required maxLength={100} autoComplete="off" value={boardForm.board_token} onChange={e => setBoardForm(v => ({ ...v, board_token: e.target.value }))} placeholder="From the official careers URL"/></label>
        {boardForm.provider === 'lever' && <label>Lever API instance<select value={boardForm.lever_instance} onChange={e => setBoardForm(v => ({ ...v, lever_instance: e.target.value as LeverInstance }))}><option value="global">Global (api.lever.co)</option><option value="eu">EU (api.eu.lever.co)</option></select></label>}
        <label>Region / hiring market (optional)<input maxLength={120} value={boardForm.region} onChange={e => setBoardForm(v => ({ ...v, region: e.target.value }))} placeholder="e.g. South Africa / global remote"/></label>
      </div></fieldset>
      <div className="discovery-actions"><button type="submit" className="button button-primary" disabled={Boolean(busy)}>Save board</button></div>
    </form>}
    {boards.length ? <div className="board-list">{boards.map(board => <article className="board-item" key={board.id}>
      <div className="board-description"><strong>{board.employer_name}</strong><span>{board.provider === 'greenhouse' ? 'Greenhouse' : board.lever_instance === 'eu' ? 'Lever EU' : 'Lever Global'} · {board.region || 'Region not specified'} · Last checked {dateLabel(board.last_synced_at)}</span>{board.last_sync_status?.startsWith('error:') && <small className="caveat">Last sync failed — verify the token and provider.</small>}</div>
      <div className="board-controls"><label className="board-toggle"><input type="checkbox" checked={board.enabled} disabled={Boolean(busy)} onChange={() => void toggleBoard(board)}/> Enabled</label><button className="delete-button" title="Remove board" aria-label={'Remove ' + board.employer_name} disabled={Boolean(busy)} onClick={() => void deleteBoard(board)}><Trash2 size={16}/></button></div>
    </article>)}</div> : <div className="discovery-empty"><strong>No employer boards configured</strong><p>Add a verified employer's Greenhouse or Lever board to begin importing real vacancies. This is a curated feed, not a global web search.</p></div>}

    <div className="section-heading discovery-heading listings-heading">
      <div><div className="eyebrow">EXPLAINABLE MATCHING</div><h2>Ranked vacancies</h2></div>
      <span className="subtle">Role 20% · Skills 20% · Industry 10% · Seniority 15% · Remote/market 15% · Salary 20%</span>
    </div>
    <div className="discovery-toolbar">
      <label className="search-field"><Search size={16}/><input aria-label="Search imported vacancies" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search imported job titles, employers, or keywords"/></label>
      <label className="discovery-select">Role<select value={targetRolesOnly ? 'target' : 'all'} onChange={e => setTargetRolesOnly(e.target.value === 'target')}><option value="target">Target job titles</option><option value="all">All roles</option></select></label>
      <label className="discovery-select">Review status<select value={filter} onChange={e => setFilter(e.target.value as Filter)}><option value="new">New</option><option value="all">All</option><option value="saved">Saved</option><option value="dismissed">Dismissed</option></select></label>
      <label className="discovery-select">Minimum fit<select value={threshold} onChange={e => setThreshold(e.target.value)}><option value="0">Any score</option><option value="60">60+</option><option value="75">75+</option><option value="85">85+</option></select></label>
      <label className="discovery-select">Work arrangement<select value={arrangement} onChange={e => setArrangement(e.target.value)}><option value="all">Any arrangement</option><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option><option value="unknown">Unspecified</option></select></label>
    </div>

    <nav className="discovery-job-searches" aria-label="Live job searches">
      <a className="text-button" href="https://www.pnet.co.za/jobs/business-analyst" target="_blank" rel="noopener noreferrer">Pnet · Business Analyst <ExternalLink size={14}/></a>
      <a className="text-button" href="https://www.pnet.co.za/jobs/product-owner/in-south-africa" target="_blank" rel="noopener noreferrer">Pnet · Product Owner <ExternalLink size={14}/></a>
      <a className="text-button" href="https://www.adzuna.co.za/business-analyst" target="_blank" rel="noopener noreferrer">Adzuna <ExternalLink size={14}/></a>
      <a className="text-button" href="https://www.careers24.com/jobs/lc-south-africa/kw-business-analyst/" target="_blank" rel="noopener noreferrer">Careers24 <ExternalLink size={14}/></a>
      <a className="text-button" href="https://www.careerjunction.co.za/" target="_blank" rel="noopener noreferrer">CareerJunction <ExternalLink size={14}/></a>
      <a className="text-button" href="https://za.indeed.com/jobs?q=business+analyst" target="_blank" rel="noopener noreferrer">Indeed <ExternalLink size={14}/></a>
    </nav>

    {ranked.length ? <div className="discovery-list">{ranked.map(({ job, fit, workArrangement }) => <article className="vacancy-card" key={job.id}>
      <div className="vacancy-titleline"><div><span className="opp-company">{job.employer_name}</span><h3>{job.title}</h3></div><div className="vacancy-score"><strong>{fit.total}<small>/100</small></strong><span>Indicative fit</span></div></div>
      <div className="opp-meta"><span>{job.location || 'Location not specified'}</span><span>{job.provider === 'greenhouse' ? 'Greenhouse' : 'Lever'}</span><span>Checked {dateLabel(job.retrieved_at)}</span><span>{workArrangement === 'unknown' ? 'Arrangement unspecified' : workArrangement}</span>{vacancyIsStale(job) && <span className="stale-label">Stale — verify posting</span>}</div>
      <p className="vacancy-summary">{job.description ? job.description.slice(0, 290) + (job.description.length > 290 ? '…' : '') : 'Description not supplied by the board. Read the full job advert for requirements.'}</p>
      <p className="vacancy-context">{fit.summary} Salary and South African hiring eligibility must be confirmed with the employer.</p>
      <div className="vacancy-actions">
        <ApplicationDrafts userId={user.id} id={job.id} provider={job.provider} externalId={job.external_id} title={job.title} company={job.employer_name} description={job.description ?? ''} />
        {safeHttps(job.canonical_url) && <a className="text-button" href={safeHttps(job.canonical_url)!} target="_blank" rel="noopener noreferrer">Original advert <ExternalLink size={14}/></a>}
        {job.review_status === 'saved' && <span className="vacancy-saved"><Check size={14}/> Previously saved</span>}
        <button className="button button-primary" disabled={Boolean(busy)} onClick={() => void saveJob(job)}><Plus size={14}/> {busy === 'job-' + job.id ? 'Saving…' : job.review_status === 'saved' ? 'Verify / save again' : 'Save to opportunities'}</button>
        {job.review_status !== 'saved' && (job.review_status !== 'dismissed'
          ? <button className="button button-quiet" disabled={Boolean(busy)} onClick={() => void review(job, 'dismissed')}>Dismiss</button>
          : <button className="button button-quiet" disabled={Boolean(busy)} onClick={() => void review(job, 'new')}>Restore</button>)}
      </div>
      <details className="assessment-details"><summary>Why this scored {fit.total}/100 <ArrowUpRight size={12}/></summary>
        <div className="assessment-body">{fit.dimensions.map(d => <div className="assessment-line" key={d.key}><div><strong>{d.label} ({d.weight}%)</strong><small>{d.evidence.join(' · ')}</small>{d.caveat && <small className="caveat">{d.caveat}</small>}</div><b>{d.score}<small>/100</small></b></div>)}
        {fit.flags.length > 0 && <div className="flag-list"><strong>Check before applying</strong>{fit.flags.map(flag => <span key={flag}>• {flag}</span>)}</div>}</div>
      </details>
    </article>)}</div> : <div className="discovery-empty"><strong>{vacancies.length ? 'No listings match these filters' : 'No imported vacancies yet'}</strong><p>{vacancies.length ? 'Try a live job search above or choose All roles to see more of your imported listings.' : 'Add an employer board above and select Refresh listings. Source data must be available from the employer’s public board API.'}</p></div>}
    <p className="discovery-footnote">Imported listings are public employer-board data, not job applications. Scores depend on the wording available and may miss important requirements. Always confirm the advert is current, the role can hire in South Africa, whether it is truly remote, and salary in comparable units before applying.</p>
  </section>;
}
