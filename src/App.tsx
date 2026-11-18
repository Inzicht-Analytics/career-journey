import { useState } from 'react';
import { ArrowUpRight, BriefcaseBusiness, CalendarDays, FileText, LayoutDashboard, Plus, Search, SlidersHorizontal, Target } from 'lucide-react';

type Tab = 'overview' | 'opportunities' | 'profile';

const focusRoles = ['Lead Technical Business Analyst', 'Senior Technical Business Analyst', 'Business Systems Analyst', 'Technical Product Analyst'];

function App() {
  const [tab, setTab] = useState<Tab>('overview');
  const [showCapture, setShowCapture] = useState(false);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="My Career Journey home">
          <span className="brand-mark">mc</span>
          <span><strong>my career</strong><small>JOURNEY</small></span>
        </a>
        <div className="side-label">WORKSPACE</div>
        <nav className="nav-list" aria-label="Main navigation">
          <button className={tab === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('overview')}><LayoutDashboard size={18} /> Overview</button>
          <button className={tab === 'opportunities' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('opportunities')}><BriefcaseBusiness size={18} /> My opportunities</button>
          <button className={tab === 'profile' ? 'nav-item active' : 'nav-item'} onClick={() => setTab('profile')}><Target size={18} /> Career profile</button>
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-mini"><div className="avatar">BK</div><div><strong>Career workspace</strong><small>Private account</small></div></div>
          <p className="privacy-note">Your career plans, documents and applications belong in one private space.</p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">MY CAREER JOURNEY <span>/</span> {tab.toUpperCase()}</div>
          <button className="button button-primary" onClick={() => setShowCapture(true)}><Plus size={17} /> Add opportunity</button>
        </header>

        {tab === 'overview' && <section className="page">
          <div className="eyebrow">YOUR NEXT CHAPTER</div>
          <h1>A thoughtful next step<br />starts <em>here.</em></h1>
          <p className="intro">A clear view of the opportunities, conversations and progress shaping your next career move.</p>
          <div className="stat-grid">
            <article className="stat-card"><span className="stat-icon"><BriefcaseBusiness size={18} /></span><span className="stat-label">Opportunities saved</span><strong>—</strong><small>Ready when you are</small></article>
            <article className="stat-card"><span className="stat-icon"><Target size={18} /></span><span className="stat-label">Strong matches</span><strong>—</strong><small>Based on your career profile</small></article>
            <article className="stat-card"><span className="stat-icon"><CalendarDays size={18} /></span><span className="stat-label">Follow-ups due</span><strong>—</strong><small>Keep every conversation moving</small></article>
          </div>
          <div className="section-heading"><div><div className="eyebrow">GETTING STARTED</div><h2>Your career workspace</h2></div><span className="subtle">A foundation for your next move</span></div>
          <div className="welcome-card">
            <div className="welcome-copy"><span className="welcome-kicker">A LITTLE MORE CLARITY</span><h3>Bring the right opportunities into focus.</h3><p>Save a role, compare it against your experience, and keep the details you need close at hand.</p><button className="button button-dark" onClick={() => setShowCapture(true)}>Capture your first role <ArrowUpRight size={16} /></button></div>
            <div className="welcome-art" aria-hidden="true"><div className="art-ring ring-one" /><div className="art-ring ring-two" /><div className="art-leaf">✳</div><div className="art-note"><Target size={22} /><span>Intentional<br />career moves</span></div></div>
          </div>
          <div className="section-heading"><div><div className="eyebrow">YOUR DIRECTION</div><h2>What you're looking for</h2></div><button className="text-button" onClick={() => setTab('profile')}>View career profile <ArrowUpRight size={15} /></button></div>
          <div className="role-tags">{focusRoles.map(role => <span key={role}>{role}</span>)}</div>
        </section>}

        {tab === 'opportunities' && <section className="page">
          <div className="eyebrow">YOUR PIPELINE</div><h1>My <em>opportunities.</em></h1>
          <p className="intro">A considered shortlist of roles worth exploring. Your saved opportunities will appear here.</p>
          <div className="empty-state"><Search size={26} /><h2>Your shortlist starts here</h2><p>Capture a job advert by pasting its details. Link-based import will be added in a later step.</p><button className="button button-primary" onClick={() => setShowCapture(true)}><Plus size={17} /> Add opportunity</button></div>
        </section>}

        {tab === 'profile' && <section className="page">
          <div className="eyebrow">YOUR PROFESSIONAL NORTH STAR</div><h1>Career <em>profile.</em></h1>
          <p className="intro">The criteria used to assess how closely an opportunity aligns with your experience and goals.</p>
          <div className="profile-grid"><article className="detail-card"><h2>Role focus</h2>{focusRoles.map(role => <div className="detail-row" key={role}>{role}</div>)}</article><article className="detail-card"><h2>Opportunity preferences</h2><div className="detail-row"><span>Salary preference</span><strong>R70k–R90k / month</strong></div><div className="detail-row"><span>Location</span><strong>South Africa · UK / Europe · International</strong></div><div className="detail-row"><span>Work arrangement</span><strong>Remote, or short hybrid onboarding</strong></div><div className="detail-row"><span>Employment</span><strong>Permanent or contract</strong></div><div className="detail-row"><span>Seniority</span><strong>Senior · Lead · Principal</strong></div></article></div>
          <div className="section-heading"><div><div className="eyebrow">FIT MODEL</div><h2>How roles will be assessed</h2></div></div>
          <div className="score-list">{[['Responsibilities & role alignment',20],['Technical skills & experience',20],['Industry experience',10],['Seniority',15],['Market & remote suitability',15],['Salary alignment',20]].map(([label,weight]) => <div className="score-row" key={label as string}><span>{label}</span><div className="score-track"><i style={{width: weight + '%'}} /></div><strong>{weight}%</strong></div>)}</div>
        </section>}
        <footer className="footer"><span>MY CAREER JOURNEY</span><span>Built around your next chapter.</span></footer>
      </main>

      {showCapture && <div className="modal-backdrop" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setShowCapture(false); }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="capture-title"><div className="modal-top"><div><div className="eyebrow">GROW YOUR SHORTLIST</div><h2 id="capture-title">Capture an opportunity</h2></div><button className="icon-button" onClick={() => setShowCapture(false)} aria-label="Close">×</button></div><p>This first version establishes the capture flow. Saving and link importing will be connected when the dedicated database is configured.</p><label>Job advert URL<input placeholder="https://…" disabled /></label><label>Job title<input placeholder="e.g. Lead Technical Business Analyst" disabled /></label><label>Company<input placeholder="Company name" disabled /></label><label>Job description<textarea placeholder="Paste the job description here…" rows={4} disabled /></label><div className="modal-actions"><button className="button button-quiet" onClick={() => setShowCapture(false)}>Close</button><span className="subtle">Capture form is a UI placeholder</span></div></section></div>}
      <div className="mobile-search"><SlidersHorizontal size={16} /><span>Private career workspace</span><FileText size={16} /></div>
    </div>
  );
}

export default App;
