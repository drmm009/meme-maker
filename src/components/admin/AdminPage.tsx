// The admin page (memelime.com/#admin, or Account > Add templates): adds a picture or meme clip to
// the catalog from a phone, and hides, shows or deletes templates already there (Delete asks first). Only an admin's account
// gets past the door (public.is_admin(); supabase/migrations/20261210150000_admins.sql); everyone
// else sees why not. A new template's files go to our storage through the Worker, then its row is
// added, published; the app shows it the next time it's opened.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ChevronLeft, Clapperboard, Eye, EyeOff, ImagePlus, Lock, RefreshCw, Search, Trash2, UploadCloud } from 'lucide-react';
import { mediaUrl } from '../../services/backend/config';
import { useLocalProfile } from '../../utils/localProfile';
import { ADMIN_CATEGORIES, PLACEMENTS, categoryLabel, fileKind, nameFromFile, newTemplateId, placementOf, templateRow } from './adminPlan';
import { addTemplate, adminAccess, changeTemplate, deleteTemplate, listTemplates, uploadFile } from './adminApi';
import type { AdminAccess, AdminTemplate } from './adminApi';
import { prepareMedia } from './prepareMedia';
import type { PreparedMedia } from './prepareMedia';
import './admin.css';

interface AdminPageProps {
  onBack: () => void;
  onSignIn: () => void;
}

type Step = { phase: 'idle' } | { phase: 'preparing' } | { phase: 'ready' } | { phase: 'uploading'; done: number } | { phase: 'saving' };

const STATUS_LABEL: Record<AdminTemplate['status'], string> = {
  published: 'Live',
  retired: 'Hidden',
  draft: 'Draft',
  'taken-down': 'Taken down',
};

function Door({ access, onSignIn }: { access: AdminAccess | null; onSignIn: () => void }) {
  if (access === null) return <p className="adm-door" role="status">Checking your account…</p>;
  if (access === 'signed-out') {
    return (
      <div className="adm-door">
        <Lock size={28} aria-hidden="true" />
        <p>Sign in with your admin account to add templates.</p>
        <button type="button" className="adm-btn adm-btn--primary" onClick={onSignIn}>Sign in</button>
      </div>
    );
  }
  return (
    <div className="adm-door">
      <Lock size={28} aria-hidden="true" />
      <p>{access === 'no-backend' ? "This copy of the app isn't connected to MemeLime's servers." : "This page is for MemeLime's admins. Your account isn't one."}</p>
    </div>
  );
}

function AddTemplate({ onAdded }: { onAdded: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<PreparedMedia | null>(null);
  const [preview, setPreview] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('desi');
  const [placement, setPlacement] = useState('normal');
  const [own, setOwn] = useState(false);
  const [step, setStep] = useState<Step>({ phase: 'idle' });
  const [error, setError] = useState('');
  const [added, setAdded] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const kind = prepared?.kind || (file ? fileKind(file)?.kind : undefined) || 'image';
  const categories = ADMIN_CATEGORIES.filter((c) => c.kinds.includes(kind));
  const busy = step.phase === 'preparing' || step.phase === 'uploading' || step.phase === 'saving';

  const reset = () => {
    setFile(null);
    setPrepared(null);
    setPreview('');
    setName('');
    setStep({ phase: 'idle' });
    if (input.current) input.current.value = '';
  };

  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError('');
    setAdded('');
    setFile(picked);
    setPrepared(null);
    setPreview(URL.createObjectURL(picked));
    setName(nameFromFile(picked.name));
    setStep({ phase: 'preparing' });
    try {
      const ready = await prepareMedia(picked);
      setPrepared(ready);
      if (!ADMIN_CATEGORIES.find((c) => c.id === category)?.kinds.includes(ready.kind)) setCategory('desi');
      setStep({ phase: 'ready' });
    } catch (err) {
      setError((err as Error).message);
      setStep({ phase: 'idle' });
    }
  };

  const publish = async (e: FormEvent) => {
    e.preventDefault();
    if (!prepared || busy) return;
    const title = name.trim();
    if (!title) {
      setError('Give it a name.');
      return;
    }
    setError('');
    const id = newTemplateId(prepared.kind, title);
    const row = templateRow({ id, kind: prepared.kind, name: title, category, placement, own, mediaExt: prepared.mediaExt, thumbExt: prepared.thumbExt, width: prepared.width, height: prepared.height, durationMs: prepared.durationMs });
    try {
      setStep({ phase: 'uploading', done: 0 });
      await uploadFile(String(row.thumb_path), prepared.thumb);
      await uploadFile(String(row.media_path), prepared.media, (done) => setStep({ phase: 'uploading', done }));
      setStep({ phase: 'saving' });
      await addTemplate(row);
      setAdded(title);
      reset();
      onAdded();
    } catch (err) {
      setError((err as Error).message || 'That didn’t work. Try again.');
      setStep({ phase: 'ready' });
    }
  };

  const action =
    step.phase === 'uploading' ? `Uploading… ${Math.round(step.done * 100)}%`
      : step.phase === 'saving' ? 'Adding to the catalog…'
        : step.phase === 'preparing' ? 'Getting it ready…'
          : 'Publish';

  return (
    <form className="adm-card" onSubmit={publish} aria-label="Add a template">
      <h2 className="adm-h2">Add a template</h2>
      <input ref={input} id="adm-file" className="adm-file-input" type="file" accept="image/*,video/mp4,video/webm,video/quicktime,.mov" onChange={pick} disabled={busy} />
      {!file ? (
        <label htmlFor="adm-file" className="adm-drop">
          <ImagePlus size={30} aria-hidden="true" />
          <span className="adm-drop-title">Pick a picture or video</span>
          <span className="adm-drop-note">From your gallery. Videos up to 95 MB; MP4 plays everywhere.</span>
        </label>
      ) : (
        <div className="adm-preview">
          {kind === 'video'
            ? <video src={preview} muted loop autoPlay playsInline aria-label="The picked video" />
            : <img src={preview} alt="The picked picture" />}
          {prepared && (
            <span className="adm-preview-meta">
              {prepared.width} × {prepared.height}
              {prepared.durationMs ? ` · ${(prepared.durationMs / 1000).toFixed(1)}s` : ''}
            </span>
          )}
          {!busy && (
            <label htmlFor="adm-file" className="adm-btn adm-btn--quiet adm-change">Change</label>
          )}
        </div>
      )}

      <label className="adm-field">
        <span>Name</span>
        <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Apun Hi Bhagwan Hai" disabled={busy} />
      </label>

      <label className="adm-field">
        <span>Category</span>
        <select value={category} onChange={(e) => setCategory(e.target.value)} disabled={busy}>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>

      <label className="adm-field">
        <span>Where it shows</span>
        <select value={placement} onChange={(e) => setPlacement(e.target.value)} disabled={busy}>
          {PLACEMENTS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </label>

      <label className="adm-check">
        <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} disabled={busy} />
        <span>We made this ourselves (otherwise it's marked as someone else's, taken down on request)</span>
      </label>

      {error && <p className="adm-error" role="alert">{error}</p>}
      {added && <p className="adm-ok" role="status">Added “{added}”. It shows in the app the next time it's opened.</p>}

      <button type="submit" className="adm-btn adm-btn--primary adm-publish" disabled={!prepared || busy}>
        <UploadCloud size={18} aria-hidden="true" />
        {action}
      </button>
      {step.phase === 'uploading' && (
        <span className="adm-progress" aria-hidden="true"><span style={{ width: `${Math.round(step.done * 100)}%` }} /></span>
      )}
    </form>
  );
}

function TemplateList({ refresh }: { refresh: number }) {
  const [query, setQuery] = useState('');
  const [list, setList] = useState<AdminTemplate[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  // The template whose Delete was tapped, waiting for "Delete for good" or Cancel.
  const [confirmId, setConfirmId] = useState('');

  const load = useCallback(async (q: string) => {
    try {
      setError('');
      setList(await listTemplates(q));
    } catch (err) {
      setError((err as Error).message);
      setList([]);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { void load(query); }, query ? 300 : 0);
    return () => clearTimeout(t);
  }, [query, refresh, load]);

  const toggle = async (t: AdminTemplate) => {
    const status = t.status === 'published' ? 'retired' : 'published';
    setBusyId(t.id);
    try {
      await changeTemplate(t.id, { status });
      setList((cur) => cur && cur.map((x) => (x.id === t.id ? { ...x, status } : x)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId('');
    }
  };

  const remove = async (t: AdminTemplate) => {
    setBusyId(t.id);
    try {
      await deleteTemplate(t.id);
      setList((cur) => cur && cur.filter((x) => x.id !== t.id));
      setConfirmId('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId('');
    }
  };

  const title = useMemo(() => (query.trim() ? 'Results' : 'Newest templates'), [query]);

  return (
    <section className="adm-card" aria-label="Templates">
      <div className="adm-list-head">
        <h2 className="adm-h2">{title}</h2>
        <button type="button" className="adm-icon-btn" onClick={() => load(query)} aria-label="Refresh"><RefreshCw size={16} /></button>
      </div>
      <label className="adm-search">
        <Search size={16} aria-hidden="true" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a template by name" aria-label="Find a template by name" />
      </label>
      {error && <p className="adm-error" role="alert">{error}</p>}
      {list === null ? (
        <p className="adm-note" role="status">Loading…</p>
      ) : !list.length ? (
        <p className="adm-note">No templates found.</p>
      ) : (
        <ul className="adm-list">
          {list.map((t) => (
            <li key={t.id} className={`adm-row ${t.status !== 'published' ? 'is-off' : ''} ${confirmId === t.id ? 'is-confirming' : ''}`}>
              <span className="adm-thumb">
                <img src={mediaUrl(t.thumb_path)} alt="" loading="lazy" />
                {t.kind === 'video' && <Clapperboard size={12} className="adm-thumb-mark" aria-hidden="true" />}
              </span>
              <span className="adm-row-text">
                <span className="adm-row-name">{t.name}</span>
                <span className="adm-row-meta">
                  {categoryLabel(t.category_id)} · {PLACEMENTS.find((p) => p.id === placementOf(t.editorial_score))?.label}
                </span>
              </span>
              <span className={`adm-status adm-status--${t.status}`}>{STATUS_LABEL[t.status]}</span>
              {(t.status === 'published' || t.status === 'retired') && (
                <button type="button" className="adm-icon-btn" onClick={() => toggle(t)} disabled={busyId === t.id} aria-label={t.status === 'published' ? `Hide ${t.name}` : `Show ${t.name}`}>
                  {t.status === 'published' ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              )}
              <button type="button" className="adm-icon-btn adm-delete" onClick={() => setConfirmId(t.id)} disabled={busyId === t.id} aria-label={`Delete ${t.name}`}>
                <Trash2 size={16} />
              </button>
              {confirmId === t.id && (
                <div className="adm-confirm" role="group" aria-label={`Delete ${t.name}?`}>
                  <p className="adm-confirm-text">
                    Delete “{t.name}” for good? Its {t.kind === 'video' ? 'clip' : 'picture'} goes too, and this can't be undone. To take it out for now, use Hide.
                  </p>
                  <div className="adm-confirm-actions">
                    <button type="button" className="adm-btn-quiet" onClick={() => setConfirmId('')} disabled={busyId === t.id}>Cancel</button>
                    <button type="button" className="adm-btn-danger" onClick={() => remove(t)} disabled={busyId === t.id}>
                      {busyId === t.id ? 'Deleting…' : 'Delete for good'}
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AdminPage({ onBack, onSignIn }: AdminPageProps) {
  const [access, setAccess] = useState<AdminAccess | null>(null);
  const [refresh, setRefresh] = useState(0);
  // Asked again when someone signs in or out (the account sheet over this page), without a reload.
  const profile = useLocalProfile();
  const account = profile?.account ? profile.email : '';

  useEffect(() => {
    let live = true;
    setAccess(null);
    adminAccess().then((a) => { if (live) setAccess(a); });
    return () => { live = false; };
  }, [account]);

  return (
    <div className="adm">
      <header className="adm-top">
        <button type="button" className="adm-icon-btn adm-back" onClick={onBack} aria-label="Back"><ChevronLeft size={20} /></button>
        <h1 className="adm-title">Templates admin</h1>
      </header>
      <main className="adm-body">
        {access === 'admin' ? (
          <>
            <AddTemplate onAdded={() => setRefresh((n) => n + 1)} />
            <TemplateList refresh={refresh} />
          </>
        ) : (
          <Door access={access} onSignIn={onSignIn} />
        )}
      </main>
    </div>
  );
}
