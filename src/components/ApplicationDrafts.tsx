import { useId, useRef, useState } from 'react';
import { createApplicationDrafts, suggestHighlights, type DraftRole } from '../lib/applicationDrafts';

function download(text: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ApplicationDrafts(role: DraftRole) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const [source, setSource] = useState('');
  const [name, setName] = useState('');
  const [evidence, setEvidence] = useState('');
  const [drafts, setDrafts] = useState<ReturnType<typeof createApplicationDrafts> | null>(null);
  const [notice, setNotice] = useState('');
  const filename = [role.company, role.title].join(' ').trim().replace(/[^\p{L}\p{N}-]+/gu, '-');

  function suggest() {
    const lines = suggestHighlights(source, role);
    setEvidence(lines.join('\n'));
    setNotice(lines.length ? 'Review the suggested examples before drafting.' : 'No matching examples found. Enter relevant achievements from your CV below.');
  }

  return <>
    <button type="button" className="text-button" onClick={() => dialog.current?.showModal()}>Tailor CV &amp; cover letter</button>
    <dialog ref={dialog} aria-labelledby={heading} className="application-drafts">
      <button type="button" className="button button-quiet draft-close" onClick={() => dialog.current?.close()}>Close</button>
      <h2 id={heading}>Application drafts</h2>
      <p><strong>{role.title}</strong>{role.company && ' · ' + role.company}</p>
      <details><summary>Job description</summary><p className="draft-description">{role.description || 'No description supplied.'}</p></details>
      <p>Drafts stay in this page. Download both before leaving.</p>
      {!drafts ? <>
        <label>Your name<input value={name} onChange={e => setName(e.target.value)} /></label>
        <label>Master CV<textarea rows={8} value={source} placeholder="Paste your CV, including employers, dates and achievements." onChange={e => { setSource(e.target.value); setEvidence(''); setNotice(''); }} /></label>
        <button className="button button-quiet" disabled={!source.trim() || Boolean(evidence.trim())} onClick={suggest}>Suggest examples from my CV</button>
        <p role="status">{notice}</p>
        <label>Relevant achievements, one per line<textarea rows={4} value={evidence} onChange={e => setEvidence(e.target.value)} /></label>
        <button className="button button-primary" disabled={!source.trim() || !evidence.trim()} onClick={() => setDrafts(createApplicationDrafts(source, evidence.split('\n'), role, name))}>Create drafts</button>
      </> : <>
        <label>Tailored CV<textarea rows={10} value={drafts.cv} onChange={e => setDrafts({ ...drafts, cv: e.target.value })} /></label>
        <button className="button button-quiet" disabled={!drafts.cv.trim()} onClick={() => download(drafts.cv, filename + '-CV.txt')}>Download CV (.txt)</button>
        <label>Cover letter<textarea rows={10} value={drafts.letter} onChange={e => setDrafts({ ...drafts, letter: e.target.value })} /></label>
        <button className="button button-quiet" disabled={!drafts.letter.trim()} onClick={() => download(drafts.letter, filename + '-cover-letter.txt')}>Download letter (.txt)</button>
      </>}
    </dialog>
  </>;
}
