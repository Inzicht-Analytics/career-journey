import ApplicationDrafts from './components/ApplicationDrafts';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, FileText, LayoutDashboard, Plus, Search, Target, X, ExternalLink, Trash2, SlidersHorizontal, Github } from 'lucide-react';
import { followUpState, isActiveOpportunity, parseFollowUpInput, toLocalFollowUpInput } from './lib/followUps';
import { assessFit, scoreWeights } from './lib/scoring';
import { supabase, isSupabaseConfigured } from './lib/supabase';
import { loadCloudOpportunities, saveCloudOpportunity, deleteCloudOpportunity, updateCloudOpportunityStatus } from './lib/opportunities';
import type { Session, User } from '@supabase/supabase-js';
import { emptyOpportunity, statusLabels, type Opportunity, type OpportunityInput, type OpportunityStatus } from './types/opportunity';
import DiscoveryDashboard from './components/DiscoveryDashboard';

type Tab = 'overview' | 'opportunities' | 'discover' | 'profile';
const focusRoles = ['Lead Technical Business Analyst', 'Senior Technical Business Analyst', 'Business Systems Analyst', 'Technical Product Analyst'];
const statuses = Object.keys(statusLabels) as OpportunityStatus[];

function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [githubBusy, setGithubBusy] = useState(false);

  useEffect(() => {
    if (!supabase) { setAuthReady(true); return; }
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) setAuthError(error.message);
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function requestMagicLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAuthBusy(true); setAuthError(''); setAuthMessage('');
    const { error } = await supabase.auth.signInWithOtp({
      email: authEmail.trim(),
      options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
    });
    if (error) setAuthError(error.message);
    else setAuthMessage('Check your inbox for your secure sign-in link.');
    setAuthBusy(false);
  }

  async function signInWithGitHub() {
    if (!supabase) return;
    setGithubBusy(true);
    setAuthError('');
    setAuthMessage('');
    try {
      // Supabase handles the GitHub authorization and session callback.
      // No GitHub access token or OAuth client secret is stored in this app.
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: { redirectTo: window.location.origin },
      });
      if (error) {
        setAuthError(error.message);
        setGithubBusy(false);
      }
      // On success, the browser redirects to GitHub.
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not start GitHub sign-in.');
      setGithubBusy(false);
    }
  }

  if (!authReady) return <div className="auth-screen"><div className="auth-card">Loading your private workspace…</div></div>;
  if (!isSupabaseConfigured || !supabase) return <div className="auth-screen"><div className="auth-card"><div className="eyebrow">MY CAREER JOURNEY</div><h1>Private career workspace</h1><p>Connect the dedicated Career Journey Supabase project by setting VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.</p></div></div>;
  if (!session) return (
    <div className="auth-screen">
      <form className="auth-card" onSubmit={requestMagicLink}>
        <div className="eyebrow">MY CAREER JOURNEY</div>
        <h1>Your next chapter<br/><em>starts here.</em></h1>
        <p>Choose how to access your private career workspace.</p>
        <button
          type="button"
          className="button auth-github"
          onClick={() => void signInWithGitHub()}
          disabled={githubBusy || authBusy}
        >
          <Github size={18} aria-hidden="true" /> {githubBusy ? 'Connecting to GitHub…' : 'Continue with GitHub'}
        </button>
        <p className="auth-account-note">If your GitHub email differs from your existing Career Journey sign-in email, Supabase may create a separate account. Your saved opportunities will stay with your original account.</p>
        <div className="auth-method-separator"><span>or sign in with email</span></div>
        <label>Email address
          <input type="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="you@example.com" />
        </label>
        {authError && <p className="form-error" role="alert">{authError}</p>}
        {authMessage && <p role="status">{authMessage}</p>}
        <button className="button button-primary" disabled={authBusy || githubBusy}>
          {authBusy ? 'Sending…' : 'Email me a sign-in link'}
        </button>
      </form>
    </div>
  );

  return <CareerWorkspace key={session.user.id} user={session.user} onSignOut={async () => {
    const { error } = await supabase!.auth.signOut();
    if (error) throw error;
  }} />;
}

function CareerWorkspace({ user, onSignOut }: { user: User; onSignOut: () => Promise<void> }) {
  const [tab, setTab] = useState<Tab>('overview');
  const [items, setItems] = useState<Opportunity[]>([]);
  const [dataReady, setDataReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [syncError, setSyncError] = useState('');
  const [showCapture, setShowCapture] = useState(false);
  const [editing, setEditing] = useState<Opportunity | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('active');
  const [form, setForm] = useState<OpportunityInput>(emptyOpportunity);
  const [followUpInput, setFollowUpInput] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const [formError, setFormError] = useState('');
  const [formSaving, setFormSaving] = useState(false);
  const mutationVersion = useRef(0);
  const pendingStatusSaves = useRef(new Map<string, Promise<void>>());
  const deletingIds = useRef(new Set<string>());
  const [deletingUiIds, setDeletingUiIds] = useState<Set<string>>(new Set());
  const [statusBusyIds, setStatusBusyIds] = useState<Set<string>>(new Set());
  const pendingFormWrites = useRef(new Map<string, Promise<void>>());
  const draftId = useRef<string | null>(null);
  const captureDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = captureDialog.current;
    if (showCapture && dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [showCapture]);

  function closeCapture() {
    if (formSaving) return;
    captureDialog.current?.close();
    setShowCapture(false);
  }

  async function handleSignOut() {
    setSyncError('');
    try {
      await onSignOut();
    } catch (error) {
      setSyncError('Sign-out failed: ' + (error instanceof Error ? error.message : 'Please try again.'));
    }
  }

  useEffect(() => {
    let active = true;
    const versionAtStart = mutationVersion.current;
    loadCloudOpportunities(user.id).then(rows => {
      if (active) {
        // Do not overwrite a locally updated record with an older query snapshot.
        if (mutationVersion.current === versionAtStart) setItems(rows);
        setLoadFailed(false);
        setDataReady(true);
        setSyncError('');
      }
    }).catch(error => {
      if (active) {
        setSyncError(error instanceof Error ? error.message : 'Could not load your saved opportunities.');
        setLoadFailed(true);
        setDataReady(true);
      }
    });
    return () => { active = false; };
  }, [user.id, loadAttempt]);

  const activeItems = items.filter(isActiveOpportunity);
  const strongMatches = activeItems.filter(item => assessFit(item).total >= 80).length;
  const followUps = useMemo(() => new Map(items.map(item => [item.id, followUpState(item, now)] as const)), [items, now]);
  const dueToday = [...followUps.values()].filter(state => state === 'today').length;
  const overdue = [...followUps.values()].filter(state => state === 'overdue').length;

  const visibleItems = useMemo(() => items.filter(item => {
    const query = search.trim().toLowerCase();
    const matchesQuery = !query || [item.title, item.company, item.location, item.description].join(' ').toLowerCase().includes(query);
    const followUp = followUps.get(item.id);
    const matchesFilter = filter === 'follow-ups' ? followUp === 'today' || followUp === 'overdue'
      : filter === 'all' || (filter === 'active' ? isActiveOpportunity(item) : item.status === filter);
    return matchesQuery && matchesFilter;
  }).sort((a,b) => filter === 'follow-ups'
    ? Date.parse(a.followUpAt!) - Date.parse(b.followUpAt!)
    : b.updatedAt.localeCompare(a.updatedAt)), [items, search, filter, followUps]);

  function openNew() {
    draftId.current = crypto.randomUUID();
    setFollowUpInput('');
    setEditing(null); setForm(emptyOpportunity); setFormError(''); setShowCapture(true);
  }
  function openEdit(item: Opportunity) {
    if (deletingIds.current.has(item.id) || pendingStatusSaves.current.has(item.id)) return;
    draftId.current = null;
    setEditing(item);
    const { id, createdAt, updatedAt, ...input } = item;
    setForm(input);
    setFollowUpInput(toLocalFollowUpInput(item.followUpAt));
    setFormError('');
    setShowCapture(true);
  }
  function update<K extends keyof OpportunityInput>(key: K, value: OpportunityInput[K]) {
    setForm(current => ({ ...current, [key]: value }));
  }
  async function saveForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formSaving) return;
    if (editing && deletingIds.current.has(editing.id)) {
      setFormError('This opportunity is being deleted. Please close this form.'); return;
    }
    if (!form.title.trim()) { setFormError('Please add the job title.'); return; }
    if (!form.description.trim()) { setFormError('Please paste the job description so the fit assessment has evidence to work with.'); return; }
    if (form.sourceUrl.trim()) {
      try {
        const parsed = new URL(form.sourceUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error();
      } catch { setFormError('Please enter a valid http or https advert URL.'); return; }
    }

    let followUpAt: string | null;
    try {
      followUpAt = parseFollowUpInput(followUpInput, editing?.followUpAt ?? null);
    } catch (error) {
      setFormError((error as Error).message);
      return;
    }

    setFormSaving(true);
    setFormError('');
    const now = new Date().toISOString();
    const saved: Opportunity = {
      ...form,
      followUpAt,
      id: editing?.id ?? (draftId.current ?? (draftId.current = crypto.randomUUID())),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    const pending = saveCloudOpportunity(saved, user);
    if (editing) pendingFormWrites.current.set(editing.id, pending);
    try {
      await pending;
      mutationVersion.current += 1;
      setItems(current => editing
        ? current.map(item => item.id === editing.id ? saved : item)
        : [saved, ...current]);
      setSyncError('');
      captureDialog.current?.close();
      setShowCapture(false);
      setEditing(null);
      draftId.current = null;
    } catch (error) {
      // Keep the entered text and modal open so a failed write can be retried.
      const message = error instanceof Error ? error.message : 'Could not save the opportunity.';
      setFormError(message);
      setSyncError(message);
    } finally {
      if (editing && pendingFormWrites.current.get(editing.id) === pending) pendingFormWrites.current.delete(editing.id);
      setFormSaving(false);
    }
  }

  function updateStatus(id: string, status: OpportunityStatus) {
    if (deletingIds.current.has(id) || pendingStatusSaves.current.has(id)) return;
    const existing = items.find(item => item.id === id);
    if (!existing || existing.status === status) return;

    const updatedAt = new Date().toISOString();
    // A status change is committed before changing the UI. On failure the
    // previous confirmed value remains selected, so the user can retry.
    const write = updateCloudOpportunityStatus(id, status, user.id, updatedAt);
    pendingStatusSaves.current.set(id, write);
    setStatusBusyIds(current => new Set(current).add(id));
    void write.then(() => {
      mutationVersion.current += 1;
      setItems(current => current.map(item => item.id === id ? { ...item, status, updatedAt } : item));
      setSyncError('');
    }).catch(error => {
      setSyncError(error instanceof Error ? error.message : 'Could not update this status. Select it again to retry.');
    }).finally(() => {
      if (pendingStatusSaves.current.get(id) === write) pendingStatusSaves.current.delete(id);
      setStatusBusyIds(current => { const next = new Set(current); next.delete(id); return next; });
    });
  }

  async function removeItem(id: string) {
    if (deletingIds.current.has(id)) return;
    if (!window.confirm('Delete this saved opportunity from your account?')) return;
    deletingIds.current.add(id);
    setDeletingUiIds(current => new Set(current).add(id));
    try {
      const pendingStatus = pendingStatusSaves.current.get(id);
      if (pendingStatus) await pendingStatus.catch(() => {});
      const pendingForm = pendingFormWrites.current.get(id);
      if (pendingForm) await pendingForm.catch(() => {});
      await deleteCloudOpportunity(id);
      mutationVersion.current += 1;
      setItems(current => current.filter(item => item.id !== id));
      setSyncError('');
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Could not delete the opportunity.');
    } finally {
      deletingIds.current.delete(id);
      setDeletingUiIds(current => { const next = new Set(current); next.delete(id); return next; });
    }
  }

  if (!dataReady) return <div className="auth-screen"><div className="auth-card">Loading your saved opportunities…</div></div>;
  if (loadFailed) return <div className="auth-screen"><div className="auth-card">
    <h2>Couldn't load your saved opportunities</h2>
    <p role="alert">{syncError || 'Your saved records are still in your account. Please retry the connection.'}</p>
    <p>The dashboard is paused so it doesn't incorrectly show an empty shortlist.</p>
    <button className="button button-primary" onClick={() => {
      setLoadFailed(false);
      setDataReady(false);
      setLoadAttempt(current => current + 1);
    }}>Try again</button>
  </div></div>;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="My Career Journey home"><span className="brand-mark">mc</span><span><strong>my career</strong><small>JOURNEY</small></span></a>
        <div className="side-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={tab === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('overview')}><LayoutDashboard size={18} /> Overview</button>
          <button className={tab === 'opportunities' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('opportunities')}><BriefcaseBusiness size={18} /> My opportunities <span className="nav-count">{items.length}</span></button>
          <button className={tab === 'discover' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('discover')}><Search size={18} /> Discover jobs</button>
          <button className={tab === 'profile' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('profile')}><Target size={18} /> Career profile</button>
        </nav>
        <div className="sidebar-bottom"><div className="profile-mini"><div className="avatar">BK</div><div><strong>Career workspace</strong><small>Private account</small></div></div><p className="privacy-note">Your career plans, documents and applications belong in one private space.</p></div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div className="breadcrumb">MY CAREER JOURNEY <span>/</span> {tab.toUpperCase()}</div><div className="topbar-actions"><button className="button button-primary" onClick={openNew}><Plus size={17} /> Add opportunity</button><button className="button button-quiet" onClick={() => void handleSignOut()}>Sign out</button></div></header>{syncError && <div className="sync-notice" role="alert">Sync issue: {syncError}</div>}{!dataReady && <div className="sync-notice">Loading your saved opportunities…</div>}

        {tab === 'overview' && <section className="page">
          <div className="eyebrow">YOUR NEXT CHAPTER</div><h1>A thoughtful next step<br />starts <em>here.</em></h1>
          <p className="intro">A clear view of the opportunities, conversations and progress shaping your next career move.</p>
          <div className="stat-grid">
            <article className="stat-card"><span className="stat-icon"><BriefcaseBusiness size={18} /></span><span className="stat-label">Opportunities saved</span><strong>{items.length}</strong><small>In your personal shortlist</small></article>
            <article className="stat-card"><span className="stat-icon"><Target size={18} /></span><span className="stat-label">Strong matches</span><strong>{strongMatches}</strong><small>80%+ heuristic fit score</small></article>
            <article className="stat-card"><span className="stat-icon"><CalendarDays size={18} /></span><span className="stat-label">Follow-ups due</span><strong>{dataReady && !loadFailed ? dueToday + overdue : '—'}</strong><small>{dataReady && !loadFailed ? `${dueToday} today · ${overdue} overdue` : 'Follow-up counts unavailable'}</small>
              <button className="text-button" disabled={!dataReady || loadFailed} onClick={() => {
                setSearch('');
                setFilter('follow-ups');
                setTab('opportunities');
              }}>View follow-ups <ArrowUpRight size={15} /></button></article>
          </div>
          <div className="section-heading"><div><div className="eyebrow">YOUR PIPELINE</div><h2>Recently saved opportunities</h2></div><button className="text-button" onClick={() => setTab('opportunities')}>View all <ArrowUpRight size={15} /></button></div>
          {items.length === 0 ? <div className="welcome-card"><div className="welcome-copy"><span className="welcome-kicker">A LITTLE MORE CLARITY</span><h3>Bring the right opportunities into focus.</h3><p>Save a role, compare it against your experience, and keep the details you need close at hand.</p><button className="button button-dark" onClick={openNew}>Capture your first role <ArrowUpRight size={16} /></button></div><div className="welcome-art" aria-hidden="true"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-leaf">✳</div><div className="art-note"><Target size={22} /><span>Intentional<br />career moves</span></div></div></div> : <div className="opportunity-list">{items.slice(0,4).map(item => <OpportunityCard userId={user.id} key={item.id} item={item} followUp={followUps.get(item.id)} busy={statusBusyIds.has(item.id) || deletingUiIds.has(item.id)} onEdit={openEdit} onStatus={updateStatus} />)}</div>}
          <div className="section-heading"><div><div className="eyebrow">YOUR DIRECTION</div><h2>What you're looking for</h2></div><button className="text-button" onClick={() => setTab('profile')}>View career profile <ArrowUpRight size={15} /></button></div>
          <div className="role-tags">{focusRoles.map(role => <span key={role}>{role}</span>)}</div>
          <div className="discovery-cta"><div><div className="eyebrow">JOB DISCOVERY</div><h2>Find relevant roles from employer career boards.</h2><p>Review ranked vacancies, check the scoring evidence, and shortlist roles you want to pursue.</p></div><button className="button button-primary" onClick={() => setTab('discover')}>Discover jobs <ArrowUpRight size={15}/></button></div>
        </section>}

        {tab === 'opportunities' && <section className="page">
          <div className="eyebrow">YOUR PIPELINE</div><h1>My <em>opportunities.</em></h1><p className="intro">Capture roles, track your progress and see how each opportunity aligns with your next move.</p>
          <div className="list-toolbar"><div className="search-field"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search roles, companies or keywords" /></div><select value={filter} onChange={e => setFilter(e.target.value)} aria-label="Filter opportunities"><option value="active">Active opportunities</option><option value="all">All opportunities</option><option value="follow-ups">Due and overdue follow-ups</option>{statuses.map(status => <option value={status} key={status}>{statusLabels[status]}</option>)}</select></div>
          {visibleItems.length ? <div className="opportunity-list">{visibleItems.map(item => <OpportunityCard userId={user.id} key={item.id} item={item} followUp={followUps.get(item.id)} busy={statusBusyIds.has(item.id) || deletingUiIds.has(item.id)} onEdit={openEdit} onStatus={updateStatus} onDelete={removeItem} />)}</div> : <div className="empty-state"><Search size={26}/><h2>{items.length ? (filter === 'follow-ups' && !search.trim() ? 'No follow-ups due' : 'No matching opportunities') : 'Your shortlist starts here'}</h2><p>{items.length ? 'Try another search or filter.' : 'Add a job advert manually. Paste its description and source URL to keep a record and receive an explainable fit assessment.'}</p>{items.length === 0 && <button className="button button-primary" onClick={openNew}><Plus size={17}/> Add opportunity</button>}</div>}
        </section>}

        {tab === 'discover' && <DiscoveryDashboard user={user} onSaved={saved => { mutationVersion.current += 1; setItems(current => current.some(item => item.id === saved.id) ? current : [saved, ...current]); }} />}

        {tab === 'profile' && <section className="page">
          <div className="eyebrow">YOUR PROFESSIONAL NORTH STAR</div><h1>Career <em>profile.</em></h1><p className="intro">The criteria used to assess how closely an opportunity aligns with your experience and goals.</p>
          <div className="profile-grid"><article className="detail-card"><h2>Role focus</h2>{focusRoles.map(role => <div className="detail-row" key={role}>{role}</div>)}</article><article className="detail-card"><h2>Opportunity preferences</h2><div className="detail-row"><span>Salary preference</span><strong>R70k–R90k / month</strong></div><div className="detail-row"><span>Location</span><strong>South Africa · UK / Europe · International</strong></div><div className="detail-row"><span>Work arrangement</span><strong>Remote, or short hybrid onboarding</strong></div><div className="detail-row"><span>Employment</span><strong>Permanent or contract</strong></div><div className="detail-row"><span>Seniority</span><strong>Senior · Lead · Principal</strong></div></article></div>
          <div className="section-heading"><div><div className="eyebrow">FIT MODEL</div><h2>How roles will be assessed</h2></div></div><div className="score-list">{scoreWeights.map(item => <div className="score-row" key={item.key}><span>{item.label}</span><div className="score-track"><i style={{width:item.weight + '%'}} /></div><strong>{item.weight}%</strong></div>)}</div>
          <p className="profile-footnote">Scores are heuristic decision support, not a prediction of hiring outcomes. Remote eligibility and salary uncertainty are shown separately so they are not hidden by a high overall score.</p>
        </section>}
        <footer className="footer"><span>MY CAREER JOURNEY</span><span>Built around your next chapter.</span></footer>
      </main>

      {showCapture && <dialog className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) closeCapture(); }} onCancel={e => { e.preventDefault(); closeCapture(); }} ref={captureDialog} aria-modal="true" aria-labelledby="capture-dialog-title"><form className="modal capture-modal" onSubmit={saveForm} noValidate>
        <div className="modal-top"><div><div className="eyebrow">{editing ? 'UPDATE YOUR SHORTLIST' : 'GROW YOUR SHORTLIST'}</div><h2 id="capture-dialog-title">{editing ? 'Edit opportunity' : 'Capture an opportunity'}</h2></div><button type="button" className="icon-button" onClick={closeCapture} disabled={formSaving} aria-label="Close"><X size={17}/></button></div>
        <p>Paste the advert details below. The source link is saved for reference; this version does not scrape or fetch third-party pages.</p>
        <div className="form-grid"><label className="span-two">Job title *<input disabled={formSaving} autoFocus value={form.title} onChange={e => update('title',e.target.value)} placeholder="e.g. Lead Technical Business Analyst" /></label><label>Company<input disabled={formSaving} value={form.company} onChange={e => update('company',e.target.value)} placeholder="Company name" /></label><label>Advert URL<input disabled={formSaving} type="url" value={form.sourceUrl} onChange={e => update('sourceUrl',e.target.value)} placeholder="https://…" /></label><label>Location / market<input disabled={formSaving} value={form.location} onChange={e => update('location',e.target.value)} placeholder="e.g. Remote — UK / Europe" /></label><label>Work arrangement<select disabled={formSaving} value={form.workArrangement} onChange={e => update('workArrangement',e.target.value)}><option value="unknown">Not specified</option><option value="remote">Fully remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label><label>Employment type<select disabled={formSaving} value={form.employmentType} onChange={e => update('employmentType',e.target.value as OpportunityInput['employmentType'])}><option value="unknown">Not specified</option><option value="permanent">Permanent</option><option value="contract">Contract</option><option value="temporary">Temporary</option><option value="either">Either / flexible</option></select></label><label>Seniority<input disabled={formSaving} value={form.seniority} onChange={e => update('seniority',e.target.value)} placeholder="Senior, Lead, Principal…" /></label><label>Industry<input disabled={formSaving} value={form.industry} onChange={e => update('industry',e.target.value)} placeholder="Fintech, wealth, SaaS…" /></label><label>Salary minimum<input disabled={formSaving} type="number" min="0" value={form.salaryMin ?? ''} onChange={e => update('salaryMin',e.target.value === '' ? null : Number(e.target.value))} placeholder="Optional" /></label><label>Salary maximum<input disabled={formSaving} type="number" min="0" value={form.salaryMax ?? ''} onChange={e => update('salaryMax',e.target.value === '' ? null : Number(e.target.value))} placeholder="Optional" /></label><label>Currency<select disabled={formSaving} value={form.salaryCurrency} onChange={e => update('salaryCurrency',e.target.value)}><option>ZAR</option><option>GBP</option><option>EUR</option><option>USD</option></select></label><label>Salary period<select disabled={formSaving} value={form.salaryPeriod} onChange={e => update('salaryPeriod',e.target.value as OpportunityInput['salaryPeriod'])}><option value="unknown">Not specified</option><option value="hour">Per hour</option><option value="day">Per day</option><option value="month">Per month</option><option value="year">Per year</option></select></label><label className="span-two">Job description *<textarea disabled={formSaving} rows={7} value={form.description} onChange={e => update('description',e.target.value)} placeholder="Paste the responsibilities, requirements and other relevant advert text…" /></label><label className="span-two">Follow-up date and time (local)<input disabled={formSaving} type="datetime-local" value={followUpInput} onChange={e => setFollowUpInput(e.target.value)} /></label><label className="span-two">Your notes<textarea disabled={formSaving} rows={2} value={form.notes} onChange={e => update('notes',e.target.value)} placeholder="Why it interests you, questions to ask, contact details…" /></label></div>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="modal-actions"><button type="button" className="button button-quiet" disabled={formSaving} onClick={closeCapture}>Cancel</button><button type="submit" className="button button-primary" disabled={formSaving}>{formSaving ? 'Saving…' : editing ? 'Save changes' : 'Save & assess fit'}</button></div>
      </form></dialog>}
      <div className="mobile-search"><SlidersHorizontal size={16}/><span>Private career workspace · synced to your account</span><FileText size={16}/></div>
    </div>
  );
}

function OpportunityCard({userId,item,followUp,busy,onEdit,onStatus,onDelete}:{userId:string;item:Opportunity;followUp?: ReturnType<typeof followUpState>;busy:boolean;onEdit:(item:Opportunity)=>void;onStatus:(id:string,status:OpportunityStatus)=>void;onDelete?:(id:string)=>void}) {
  const assessment = assessFit(item);
  return <article className="opportunity-card">
    <div className="opp-main"><div className="opp-topline"><span className="opp-company">{item.company || 'Company not specified'}</span><span className="opp-date">{new Date(item.updatedAt).toLocaleDateString()}</span></div><button className="opp-title" disabled={busy} onClick={() => onEdit(item)}>{item.title}</button><div className="opp-meta"><span>{item.location || 'Location unknown'}</span><span>{item.employmentType === 'unknown' ? 'Employment type unknown' : item.employmentType}</span><span>{item.workArrangement}</span>{followUp && item.followUpAt && <span>{followUp === 'today' ? 'Follow-up today' : followUp === 'overdue' ? 'Follow-up overdue' : 'Follow-up scheduled'} · <time dateTime={item.followUpAt}>{new Date(item.followUpAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</time></span>}</div><div className="opp-actions"><button className="text-button" disabled={busy} onClick={() => onEdit(item)}>Edit details</button>
        <ApplicationDrafts userId={userId} id={item.id} provider={item.externalSource} externalId={item.externalId} title={item.title} company={item.company} description={item.description} />{item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={13}/> Original advert</a>}{onDelete && <button className="delete-button" disabled={busy} onClick={() => onDelete(item.id)} aria-label="Delete opportunity"><Trash2 size={14}/></button>}</div></div>
    <div className="opp-score"><div className="fit-number">{assessment.total}<small>/100</small></div><span>FIT INDICATOR</span><div className="fit-bar"><i style={{width:assessment.total + '%'}}/></div><p>{assessment.summary}</p><select value={item.status} disabled={busy} onChange={e => onStatus(item.id,e.target.value as OpportunityStatus)} aria-label="Application status">{statuses.map(status => <option value={status} key={status}>{statusLabels[status]}</option>)}</select></div>
    <details className="assessment-details"><summary>View fit breakdown & screening flags</summary><div className="assessment-body">{assessment.dimensions.map(d => <div className="assessment-line" key={d.key}><div><strong>{d.label}</strong><small>{d.evidence.join(' · ')}</small>{d.caveat && <small className="caveat">{d.caveat}</small>}</div><b>{d.score}<small>/100</small></b></div>)}{assessment.flags.length > 0 && <div className="flag-list"><strong>Check before applying</strong>{assessment.flags.map(flag => <span key={flag}>• {flag}</span>)}</div>}</div></details>
  </article>;
}

export default App;
