'use client';
import { useState } from 'react';
import { Globe, Copy, Check, ExternalLink, Lock } from 'lucide-react';
import Dialog from '@/components/ui/Dialog';
import { customLinksAvailable, setShareSlug, setShareToken, shareUrl, sharingAvailable, type Note, type ShareState } from '@/lib/notes';
import { normalizeSlug, slugError, SLUG_MAX } from '@/lib/slug';

export default function ShareDialog({ note, open, onClose, onShared }: {
  note: Note | null;
  open: boolean;
  onClose: () => void;
  /** Called after the link changed in Supabase. */
  onShared: (id: string, share: ShareState) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const token = note?.share_token ?? null;
  const slug = note?.share_slug ?? null;
  const url = token ? shareUrl({ share_token: token, share_slug: slug }) : '';

  async function change(next: string | null) {
    if (!note) return;
    setBusy(true);
    setError(null);
    const { error: err } = await setShareToken(note.id, next);
    setBusy(false);
    if (err) return setError(err.message);
    // The database drops the custom name when sharing stops.
    onShared(note.id, { share_token: next, share_slug: null });
  }

  function copy() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }, () => {});
  }

  return (
    <Dialog open={open} onClose={onClose} title="Share note" className="share-dialog">
      {!sharingAvailable ? (
        <div className="share-setup">
          <p>Sharing needs a one-time database update.</p>
          <p>Open your Supabase project → SQL Editor, run <code>supabase/sharing-and-images.sql</code>, then reload this page.</p>
        </div>
      ) : (
        <>
          <div className="share-state">
            <span className={`share-icon${token ? ' on' : ''}`}>{token ? <Globe size={18} /> : <Lock size={18} />}</span>
            <div>
              <strong>{token ? 'Anyone with the link can view' : 'Only you can see this note'}</strong>
              <p>{token
                ? 'Read-only. Viewers see the latest saved version, and don’t need an account.'
                : 'Create a read-only link you can send to anyone.'}</p>
            </div>
          </div>
          {token ? (
            <>
              <div className="share-link">
                <input readOnly value={url} aria-label="Share link" onFocus={(e) => e.currentTarget.select()} />
                <button className="btn btn-sm" onClick={copy}>
                  {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy link</>}
                </button>
              </div>
              {customLinksAvailable ? (
                <CustomLink key={`${note!.id}:${slug}`} id={note!.id} slug={slug}
                  onSaved={(next) => onShared(note!.id, { share_token: token, share_slug: next })} />
              ) : (
                <p className="share-hint">To choose your own link name, run <code>supabase/custom-links.sql</code> in Supabase → SQL Editor, then reload.</p>
              )}
              <div className="share-actions">
                <a className="btn btn-sm" href={url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={14} /> Open
                </a>
                <button className="btn btn-sm danger" onClick={() => change(null)} disabled={busy}>
                  Stop sharing
                </button>
              </div>
            </>
          ) : (
            <button className="btn btn-primary btn-block" disabled={busy || !note}
              onClick={() => change(crypto.randomUUID())}>
              <Globe size={15} /> {busy ? 'Creating link…' : 'Create public link'}
            </button>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
        </>
      )}
    </Dialog>
  );
}

/** Edits the custom name of a shared note's link: yoursite.com/<name>. */
function CustomLink({ id, slug, onSaved }: { id: string; slug: string | null; onSaved: (slug: string | null) => void }) {
  const [value, setValue] = useState(slug ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = normalizeSlug(value);

  async function save(name: string | null) {
    const invalid = name === null ? null : slugError(name);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError(null);
    const { error: err } = await setShareSlug(id, name);
    setBusy(false);
    // 23505 = unique violation: another note already uses this name.
    if (err) return setError(err.code === '23505' ? `“${name}” is already taken. Try another one.` : err.message);
    onSaved(name);
  }

  return (
    <form className="share-custom" onSubmit={(e) => { e.preventDefault(); if (next !== (slug ?? '')) save(next || null); }}>
      <label htmlFor="share-slug">Custom link</label>
      <div className="share-link">
        <div className="share-slug">
          <span>{window.location.host}/</span>
          <input id="share-slug" value={value} placeholder="abcd-1" maxLength={SLUG_MAX} autoComplete="off"
            autoCapitalize="none" spellCheck={false} aria-invalid={!!error} aria-describedby="share-slug-hint"
            onChange={(e) => { setValue(e.target.value); setError(null); }} />
        </div>
        <button className="btn btn-sm" disabled={busy || next === (slug ?? '')}>{busy ? 'Saving…' : 'Save'}</button>
        {slug && <button type="button" className="btn btn-sm" disabled={busy} onClick={() => save(null)}>Remove</button>}
      </div>
      <p id="share-slug-hint" className="share-hint">
        {slug ? 'Changing or removing this name breaks the old custom link.' : 'Easy to remember, but also easier to guess than the random link.'}
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
