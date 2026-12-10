import { useId, useRef, useState } from 'react';
import { createApplicationDrafts, suggestHighlights, type DraftRole } from '../lib/applicationDrafts';

import { loadDocuments, saveDocument, vacancyDraftKey } from '../lib/draftStorage';

const savedNotice = 'Both drafts saved. Reopen this vacancy and select “Tailor CV & cover letter” to find them.';

function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ApplicationDrafts(role: DraftRole & {
  userId: string; id: string; provider?: string | null; externalId?: string | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [source, setSource] = useState('');
  const [name, setName] = useState('');
  const [evidence, setEvidence] = useState('');
  const [drafts, setDrafts] = useState<ReturnType<typeof createApplicationDrafts> | null>(null);
  const [notice, setNotice] = useState('');
  const filename = [role.company, role.title].join(' ').trim().replace(/[^\p{L}\p{N}-]+/gu, '-');

  const key = vacancyDraftKey(role.id, role.provider, role.externalId);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const versions = useRef<Record<string, string>>({});
  const dirty = useRef(false);

  async function load() {
    setBusy(true);
    setLoaded(false);
    try {
      const rows = await loadDocuments(role.userId, key);
      versions.current = Object.fromEntries(rows.map(row => [row.document_key, row.revision]));
      const master = rows.find(row => row.document_key === 'master');
      const draft = rows.find(row => row.document_key === key);
      setEvidence('');
      setName(master?.applicant_name ?? '');
      setSource(master?.cv ?? '');
      setDrafts(draft ? { cv: draft.cv, letter: draft.letter } : null);
      setLoaded(true);
      setNotice('');
    } catch {
      setNotice('Could not load saved documents. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  async function save(master: boolean) {
    const documentKey = master ? 'master' : key;
    const value = master ? { cv: source, letter: '' } : drafts;
    if (!value) return;
    setBusy(true);
    try {
      versions.current[documentKey] = await saveDocument(role.userId, documentKey,
        versions.current[documentKey], { ...value, applicant_name: name });
      dirty.current = !master ? false : Boolean(evidence.trim());
      setNotice(master ? 'Master CV saved to your account.' : savedNotice);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Save failed. Your edits are still here.');
    } finally {
      setBusy(false);
    }
  }

  function suggest() {
    const lines = suggestHighlights(source, role);
    dirty.current = true;
    setEvidence(lines.join('\n'));
    setNotice(lines.length ? 'Review the suggested examples before drafting.' : 'No matching examples found. Enter relevant achievements from your CV below.');
  }

  return <>
    <button type="button" className="text-button" onClick={() => {
      dialog.current?.showModal();
      if (!busy && !dirty.current) void load();
    }}>Tailor CV &amp; cover letter</button>
    <dialog ref={dialog} aria-labelledby={heading} className="application-drafts">
      <button type="button" className="button button-quiet draft-close" onClick={() => dialog.current?.close()}>Close</button>
      <h2 id={heading}>Application drafts</h2>
      <p><strong>{role.title}</strong>{role.company && ' · ' + role.company}</p>
      <details><summary>Job description</summary><p className="draft-description">{role.description || 'No description supplied.'}</p></details>
      <p>Save to your account to reopen your work on another device.</p>
      {(!drafts || !loaded) && <p role="status">{busy ? 'Working…' : notice}</p>}
      {!loaded && !busy && <button className="button button-quiet" onClick={() => void load()}>Retry loading</button>}
      <fieldset disabled={busy || !loaded} onChange={() => { dirty.current = true; setNotice(''); }}>
      {!drafts ? <>
        <label>Your name<input value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Master CV<textarea rows={8} value={source} placeholder="Paste your CV, including employers, dates and achievements." onChange={e => { setSource(e.target.value); setEvidence(''); setNotice(''); }} /></label>
        <button className="button button-quiet" disabled={!source.trim()} onClick={() => void save(true)}>Save master CV</button>
        <button className="button button-quiet" disabled={!source.trim() || Boolean(evidence.trim())} onClick={suggest}>Suggest examples from my CV</button>

        <label>Relevant achievements, one per line<textarea rows={4} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
        <button className="button button-primary" disabled={!source.trim() || !evidence.trim()} onClick={() => { dirty.current = true; setNotice(''); setDrafts(createApplicationDrafts(source, evidence.split('\n'), role, name)); }}>Create drafts</button>
      </> : <>
        <label>Tailored CV<textarea rows={10} value={drafts.cv} onChange={e => setDrafts({ ...drafts, cv: e.target.value })} /></label>
        <button className="button button-quiet" disabled={!drafts.cv.trim()} onClick={() => download(drafts.cv, filename + '-CV.txt')}>Download CV (.txt)</button>
        <label>Cover letter<textarea rows={10} value={drafts.letter} onChange={e => setDrafts({ ...drafts, letter: e.target.value })} /></label>
        <button className="button button-quiet" disabled={!drafts.letter.trim()} onClick={() => download(drafts.letter, filename + '-cover-letter.txt')}>Download letter (.txt)</button>
        <button className="button button-primary" disabled={!drafts.cv.trim() || !drafts.letter.trim()} onClick={() => void save(false)}>
          {busy && loaded ? 'Saving…' : notice === savedNotice ? 'Both drafts saved ✓' : 'Save both drafts'}
        </button>
        {loaded && <p role="status">{busy ? 'Saving both drafts…' : notice}</p>}
      </>}
      </fieldset>
    </dialog>
  </>;
}
