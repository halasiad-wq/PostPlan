import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../App';
import { DAYS, PLATFORMS, STATUSES, type Business, type Post, type Status } from '../types';
import { Btn, Confirm, Field, inputCls, Modal, useToast } from '../ui';

interface Props {
  post: Post | null; businesses: Business[];
  defaults?: { weekStart: string; dayOfWeek: number; businessId?: string };
  onClose: () => void; onChanged: () => void;
}

export default function PostModal({ post, businesses, defaults, onClose, onChanged }: Props) {
  const { user } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({
    businessId: post?.businessId ?? defaults?.businessId ?? businesses[0]?.id ?? '',
    title: post?.title ?? '', caption: post?.caption ?? '', platform: post?.platform ?? businesses[0]?.platform ?? 'Instagram',
    dayOfWeek: post?.dayOfWeek ?? defaults?.dayOfWeek ?? 0, status: (post?.status ?? 'draft') as Status, promotion: post?.promotion ?? '',
  });
  const [m, setM] = useState({ likes: post?.likes ?? 0, comments: post?.comments ?? 0, reach: post?.reach ?? 0 });
  const [err, setErr] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const weekStart = post?.weekStart ?? defaults?.weekStart ?? '';

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true); setErr(null);
    try { await fn(); toast('ok', ok); onChanged(); onClose(); }
    catch (x) { const e = x as ApiError; setErr(e); if (!e.fields) toast('err', e.message); } finally { setBusy(false); }
  };
  const save = (e: React.FormEvent) => { e.preventDefault(); return run(async () => {
    if (post) {
      await api(`/posts/${post.id}`, { method: 'PATCH', body: { title: f.title, caption: f.caption, platform: f.platform, dayOfWeek: f.dayOfWeek, status: f.status, promotion: f.promotion } });
      if (f.status === 'published' && user.plan === 'pro') await api(`/posts/${post.id}/metrics`, { method: 'PUT', body: m });
    } else await api('/posts', { method: 'POST', body: { ...f, weekStart } });
  }, post ? 'Post saved' : 'Post created'); };

  const num = (k: 'likes' | 'comments' | 'reach') => (
    <Field label={k[0].toUpperCase() + k.slice(1)} error={err?.fieldError(k)}>
      <input type="number" min={0} className={inputCls} value={m[k]} onChange={(e) => setM({ ...m, [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
    </Field>
  );

  return (
    <Modal title={post ? 'Edit post' : 'New post'} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-3">
        {!post && <Field label="Business"><select className={inputCls} value={f.businessId} onChange={(e) => setF({ ...f, businessId: e.target.value })}>{businesses.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>}
        <Field label="Title" error={err?.fieldError('title')}><input className={inputCls} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required maxLength={120} /></Field>
        <Field label="Caption" error={err?.fieldError('caption')}><textarea className={inputCls} rows={5} value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} required maxLength={2200} /></Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Day"><select className={inputCls} value={f.dayOfWeek} onChange={(e) => setF({ ...f, dayOfWeek: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></Field>
          <Field label="Platform"><select className={inputCls} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <Field label="Status"><select className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Status })}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></Field>
        </div>
        {post && f.status === 'published' && (user.plan === 'pro' ? (
          <div className="rounded-lg bg-brand-soft p-3"><div className="text-sm font-semibold mb-2">Performance (enter from your {f.platform} insights)</div>
            <div className="grid grid-cols-3 gap-3">{num('likes')}{num('comments')}{num('reach')}</div></div>
        ) : (
          <p className="text-sm rounded-lg bg-amber-50 p-3">Want to track likes and reach? <Link to="/plan" className="underline font-semibold" onClick={onClose}>Upgrade to Pro</Link></p>
        ))}
        {err && !err.fields && <p className="text-sm text-red-600" role="alert">{err.message}</p>}
        <div className="flex justify-between gap-2 pt-2">
          {post ? <Btn type="button" variant="ghost" className="text-red-600" onClick={() => setConfirmDel(true)}>Delete</Btn> : <span />}
          <div className="flex gap-2"><Btn type="button" variant="ghost" onClick={onClose}>Cancel</Btn><Btn disabled={busy}>{busy ? 'Saving...' : 'Save'}</Btn></div>
        </div>
      </form>
      {confirmDel && post && <Confirm title="Delete this post?" text="This cannot be undone." confirmLabel="Delete post" onClose={() => setConfirmDel(false)}
        onConfirm={() => run(() => api(`/posts/${post.id}`, { method: 'DELETE' }), 'Post deleted')} />}
    </Modal>
  );
}
