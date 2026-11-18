import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { PLATFORMS, STATUSES, type Business, type Post } from '../types';
import { Card, Empty, fmtDate, inputCls, PageTitle, Spinner, StatusBadge } from '../ui';
import PostModal from './PostModal';

export default function Posts() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [biz, setBiz] = useState<Business[]>([]);
  const [f, setF] = useState({ q: '', status: '', platform: '', sort: 'date' });
  const [edit, setEdit] = useState<Post | null>(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
    api<Post[]>(`/posts?${qs}`).then(setPosts);
  }, [f]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  useEffect(() => { api<Business[]>('/businesses').then(setBiz); }, []);

  return (
    <>
      <PageTitle title="All posts" sub="Search, filter and sort everything you have planned." />
      <Card className="mb-4 grid gap-3 sm:grid-cols-4">
        <input aria-label="Search" className={`${inputCls} sm:col-span-1`} placeholder="Search title or caption" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select aria-label="Status" className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select aria-label="Platform" className={inputCls} value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}><option value="">All platforms</option>{PLATFORMS.map((p) => <option key={p}>{p}</option>)}</select>
        <select aria-label="Sort" className={inputCls} value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value })}>
          <option value="date">Sort: post date</option><option value="newest">Newest created</option><option value="oldest">Oldest created</option><option value="engagement">Best engagement</option></select>
      </Card>
      {!posts ? <Spinner /> : posts.length === 0 ? <Empty>No posts match. Generate a plan from the Calendar page.</Empty> : (
        <div className="grid gap-2">
          {posts.map((p) => (
            <button key={p.id} onClick={() => setEdit(p)} className="text-left rounded-xl border border-line bg-white p-4 hover:bg-brand-soft">
              <div className="flex items-center justify-between gap-2"><b>{p.title}</b><StatusBadge status={p.status} /></div>
              <div className="text-xs text-mute mt-0.5">{fmtDate(p.date)} · {p.platform} · {p.businessName}{p.status === 'published' && p.engagement > 0 ? ` · ${p.engagement} engagements` : ''}</div>
              <p className="text-sm text-mute line-clamp-2 mt-1">{p.caption}</p>
            </button>
          ))}
        </div>
      )}
      {edit && <PostModal post={edit} businesses={biz} onClose={() => setEdit(null)} onChanged={load} />}
    </>
  );
}
